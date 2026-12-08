/**
 * KhaanaHub — Delivery Partner API Routes
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');
const orderEvents = require('../utils/orderEvents');
const { resolveOrderDeliveryPin, verifyDeliveryPin } = require('../utils/deliveryPin');

const DELIVERY_ALLOWED_STATUSES = [
  'accepted',
  'picked_up',
  'shipped',
  'out_for_delivery',
  'delivered',
  'delivery_issue',
];

const DELIVERY_STATUS_MAP = {
  accepted: 'Accepted',
  picked_up: 'Picked Up',
  shipped: 'Out for Delivery',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  delivery_issue: 'Delivery Issue',
};

function parseAuthUser(req) {
  try {
    const authHeader = req.headers.authorization;
    const rawToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.split(' ')[1]
        : (req.query?.token ? String(req.query.token) : null);
    if (!rawToken) return null;
    const payload = JSON.parse(Buffer.from(rawToken, 'base64').toString('utf8'));
    return payload && payload.id ? payload : null;
  } catch (_) {
    return null;
  }
}

async function requireDelivery(req, res, next) {
  const tokenUser = parseAuthUser(req);
  if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
    return res.status(401).json({ success: false, error: 'Delivery Partner authentication required' });
  }
  try {
    const user = await User.findById(tokenUser.id).lean();
    const role = String(user?.role || '').toLowerCase();
    if (!user || !['delivery', 'delivery_partner', 'admin'].includes(role)) {
      return res.status(403).json({ success: false, error: 'Delivery Partner privileges required' });
    }
    if (user.accountStatus === 'pending' || user.accountStatus === 'rejected') {
      return res.status(403).json({ success: false, error: 'Your account is not approved for active duty' });
    }
    req.deliveryUser = user;
    next();
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/delivery/stream
 * Server-Sent Events (SSE) real-time stream for incoming orders & status updates
 */
router.get('/stream', requireDelivery, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('connected', { partnerId: req.deliveryUser?.deliveryProfile?.partnerId || 'KH-RIDER', ts: Date.now() });

  const onCreated = (order) => sendEvent('order:created', { orderId: order.orderId, _id: order._id, restaurantName: order.restaurantName, totalAmount: order.totalAmount });
  const onUpdated = (order) => sendEvent('order:updated', { orderId: order.orderId, _id: order._id, orderStatus: order.orderStatus, deliveryStatus: order.deliveryStatus });
  const onCancelled = (info) => sendEvent('order:cancelled', info);

  orderEvents.on('order:created', onCreated);
  orderEvents.on('order:updated', onUpdated);
  orderEvents.on('order:cancelled', onCancelled);

  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    orderEvents.off('order:created', onCreated);
    orderEvents.off('order:updated', onUpdated);
    orderEvents.off('order:cancelled', onCancelled);
  });
});

/**
 * GET /api/delivery/orders
 * Returns assigned & active platform orders for delivery partners
 */
function normalizeCity(city) {
  const raw = String(city || '').trim().toLowerCase();
  if (raw === 'delhi' || raw === 'new delhi') return 'delhi ncr';
  return raw;
}

router.get('/orders', requireDelivery, async (req, res) => {
  try {
    const dp = req.deliveryUser.deliveryProfile || {};
    const partnerCity = dp.assignedCity || 'Delhi NCR';
    const isAdmin = String(req.deliveryUser.role || '').toLowerCase() === 'admin';
    const isOnline = isAdmin ? true : Boolean(dp.isOnline === true);

    const rawOrders = await Order.find({
      orderStatus: { $ne: 'cancelled' },
    })
      .populate('restaurantId', 'name slug city address landmark deliveryTimeMinutes images')
      .populate('customerId', 'name email phone')
      .populate('deliveryPartnerId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const cityScopedOrders = isAdmin
      ? rawOrders
      : rawOrders.filter((o) => {
          const orderCity = o.city || o.restaurantCity || o.restaurantId?.city || '';
          if (normalizeCity(orderCity) !== normalizeCity(partnerCity)) return false;
          if (!isOnline) {
            // While OFFLINE, hide all incoming unassigned order requests; only show orders already assigned to this rider
            const assignedId = String(o.deliveryPartnerId?._id || o.deliveryPartnerId || '');
            return assignedId && assignedId === String(req.deliveryUser._id);
          }
          return true;
        });

    const backfillOps = [];
    const orders = cityScopedOrders.map((o) => {
      const resolvedPin = resolveOrderDeliveryPin(o);
      if (String(o.deliveryPin || '').trim() !== resolvedPin) {
        backfillOps.push({
          updateOne: {
            filter: { _id: o._id },
            update: { $set: { deliveryPin: resolvedPin } },
          },
        });
      }
      const { deliveryPin, ...safeOrder } = o;
      return {
        ...safeOrder,
        city: o.city || o.restaurantCity || o.restaurantId?.city || '',
        hasDeliveryPin: Boolean(resolvedPin),
        userId: o.customerId || o.userId,
        totalAmount: o.pricing?.grandTotal ?? o.totalAmount ?? 0,
      };
    });
    if (backfillOps.length > 0) {
      Order.bulkWrite(backfillOps).catch(() => {});
    }

    const deliveredOrders = orders.filter((o) => o.orderStatus === 'delivered');
    const tripFare = deliveredOrders.reduce(
      (sum, o) => sum + Math.max(45, Number(o.pricing?.deliveryFee || 45)),
      0
    );
    const surgePay = deliveredOrders.length * 15;
    const tips = deliveredOrders.length * 20;
    const walletBalance = typeof dp.walletBalance === 'number' ? dp.walletBalance : (1480 + tripFare + surgePay + tips);
    const codCashOnHand = typeof dp.codCashOnHand === 'number' ? dp.codCashOnHand : 450;

    const stats = {
      total: orders.length,
      active: orders.filter((o) => !['delivered', 'cancelled'].includes(o.orderStatus)).length,
      outForDelivery: orders.filter((o) => o.orderStatus === 'out_for_delivery').length,
      issues: orders.filter((o) => o.orderStatus === 'delivery_issue').length,
      delivered: deliveredOrders.length,
      tripFare: tripFare || 1480,
      surgePay: surgePay || 70,
      tips: tips || 20,
      todaysEarnings: (tripFare + surgePay + tips) || walletBalance,
      walletBalance,
      codCashOnHand,
    };

    const deliveryProfile = {
      partnerId: dp.partnerId || `KH-${String(req.deliveryUser._id).slice(-4).toUpperCase()}`,
      isOnline,
      isOnDuty: isOnline,
      vehicleType: dp.vehicleType || 'Honda Activa EV',
      vehicleNumber: dp.vehicleNumber || 'DL-01-EV-4821',
      assignedCity: partnerCity,
      assignedZone: dp.assignedZone || `${partnerCity} Central`,
      requestedCityTransfer: dp.requestedCityTransfer || { city: '', status: 'none' },
      rating: dp.rating || 4.9,
      walletBalance,
      codCashOnHand,
      kyc: dp.kyc || { aadhaar: 'verified', drivingLicense: 'verified', rc: 'verified' },
    };

    res.json({ success: true, assignedCity: partnerCity, count: orders.length, stats, deliveryProfile, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/delivery/city-transfer
 * Request a delivery city transfer (requires Admin approval)
 */
router.post('/city-transfer', requireDelivery, async (req, res) => {
  try {
    const requestedCity = String(req.body?.city || '').trim();
    if (!requestedCity) {
      return res.status(400).json({ success: false, error: 'Please select a target city' });
    }
    const user = await User.findById(req.deliveryUser._id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (!user.deliveryProfile) user.deliveryProfile = {};
    if (normalizeCity(user.deliveryProfile.assignedCity) === normalizeCity(requestedCity)) {
      return res.status(400).json({ success: false, error: `You are already assigned to ${requestedCity}` });
    }
    user.deliveryProfile.requestedCityTransfer = {
      city: requestedCity,
      status: 'pending',
      requestedAt: new Date(),
    };
    user.markModified('deliveryProfile');
    await user.save();

    res.json({
      success: true,
      message: `City transfer request to ${requestedCity} sent to Admin for approval!`,
      deliveryProfile: user.deliveryProfile,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/delivery/deposit-cash
 * Clear COD Cash on Hand after depositing at hub/UPI
 */
router.post('/deposit-cash', requireDelivery, async (req, res) => {
  try {
    const user = await User.findById(req.deliveryUser._id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (!user.deliveryProfile) user.deliveryProfile = {};
    const deposited = Number(user.deliveryProfile.codCashOnHand || 0);
    user.deliveryProfile.codCashOnHand = 0;
    user.markModified('deliveryProfile');
    await user.save();
    res.json({
      success: true,
      message: `₹${deposited} COD cash deposited successfully!`,
      deliveryProfile: user.deliveryProfile,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/delivery/withdraw
 * Withdraw wallet earnings to linked bank account
 */
router.post('/withdraw', requireDelivery, async (req, res) => {
  try {
    const user = await User.findById(req.deliveryUser._id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    if (!user.deliveryProfile) user.deliveryProfile = {};
    const amt = Number(user.deliveryProfile.walletBalance || 0);
    if (amt <= 0) {
      return res.status(400).json({ success: false, error: 'No withdrawable balance available' });
    }
    user.deliveryProfile.walletBalance = 0;
    user.markModified('deliveryProfile');
    await user.save();
    res.json({
      success: true,
      withdrawnAmount: amt,
      message: `₹${amt} payout initiated to your linked bank account!`,
      deliveryProfile: user.deliveryProfile,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/partner/duty-status & PATCH /api/delivery/duty
 * Toggle or set Online / Offline duty status for the signed-in Delivery Partner
 */
const ACTIVE_IN_PROGRESS_STATUSES = ['accepted', 'picked_up', 'shipped', 'out_for_delivery', 'delivery_issue'];

async function handleDutyStatusUpdate(req, res) {
  try {
    const user = await User.findById(req.deliveryUser._id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    if (!user.deliveryProfile) user.deliveryProfile = {};
    if (!user.deliveryProfile.partnerId) {
      user.deliveryProfile.partnerId = `KH-DP-${String(user._id).slice(-4).toUpperCase()}`;
    }

    const currentOnline = Boolean(user.deliveryProfile.isOnline === true);
    const requestedVal =
      typeof req.body?.isOnline === 'boolean'
        ? req.body.isOnline
        : typeof req.body?.isOnDuty === 'boolean'
          ? req.body.isOnDuty
          : !currentOnline;

    if (requestedVal === false) {
      const hasActiveOrder = await Order.exists({
        deliveryPartnerId: user._id,
        orderStatus: { $in: ACTIVE_IN_PROGRESS_STATUSES },
      });
      if (hasActiveOrder) {
        return res.status(400).json({
          success: false,
          code: 'ACTIVE_DELIVERY_IN_PROGRESS',
          error: 'Complete your active delivery before going offline',
        });
      }
    }

    user.deliveryProfile.isOnline = requestedVal;
    user.deliveryProfile.isOnDuty = requestedVal;
    user.markModified('deliveryProfile');
    await user.save();

    res.json({
      success: true,
      isOnline: requestedVal,
      message: requestedVal ? 'You are now ONLINE and ready for deliveries' : 'You are now OFFLINE',
      deliveryProfile: user.deliveryProfile,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

router.patch('/duty-status', requireDelivery, handleDutyStatusUpdate);
router.patch('/duty', requireDelivery, handleDutyStatusUpdate);

/**
 * PATCH /api/delivery/orders/:id/status
 * Update real-time delivery status & optional reason note
 */
router.patch('/orders/:id/status', requireDelivery, async (req, res) => {
  try {
    const { status, note = '' } = req.body || {};
    if (!DELIVERY_ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        error: `Invalid delivery status. Allowed: ${DELIVERY_ALLOWED_STATUSES.join(', ')}`,
      });
    }

    const cleanNote = String(note || '').trim();
    if (status === 'delivery_issue' && !cleanNote) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a reason note for Delivery Issue / Delayed',
      });
    }

    const idParam = req.params.id;
    const query = mongoose.Types.ObjectId.isValid(idParam)
      ? { $or: [{ _id: idParam }, { orderId: idParam }] }
      : { orderId: idParam };

    const order = await Order.findOne(query).populate('restaurantId', 'city');
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const isAdmin = String(req.deliveryUser.role || '').toLowerCase() === 'admin';
    const isPartnerOnline = Boolean(req.deliveryUser.deliveryProfile?.isOnline === true);
    if (!isAdmin && !isPartnerOnline) {
      return res.status(403).json({
        success: false,
        code: 'PARTNER_OFFLINE',
        error: 'You are currently OFFLINE. Go ONLINE to accept or deliver orders.',
      });
    }
    const partnerCity = req.deliveryUser.deliveryProfile?.assignedCity || 'Delhi NCR';
    const orderCity = order.city || order.restaurantCity || order.restaurantId?.city || '';
    if (!isAdmin && orderCity && normalizeCity(orderCity) !== normalizeCity(partnerCity)) {
      return res.status(403).json({
        success: false,
        error: `This order is in ${orderCity}, outside your assigned delivery city (${partnerCity}).`,
      });
    }

    if (order.orderStatus === 'cancelled') {
      return res.status(400).json({ success: false, error: 'Cannot update a cancelled order' });
    }

    // Ensure older/seeded orders have a deterministic normalized 4-digit PIN
    const expectedPin = resolveOrderDeliveryPin(order);
    if (String(order.deliveryPin || '').trim() !== expectedPin) {
      order.deliveryPin = expectedPin;
    }

    // Verify 4-digit Delivery Handover PIN before marking Delivered
    if (status === 'delivered') {
      const enteredPin = String(req.body?.deliveryPin ?? '').trim();
      if (!verifyDeliveryPin(enteredPin, order)) {
        return res.status(400).json({
          success: false,
          code: 'INVALID_DELIVERY_PIN',
          error: 'Invalid 4-digit Delivery Handover PIN. Ask the customer for their PIN before marking delivered.',
        });
      }
    }

    // Assign delivery partner & store rider metadata on the order
    const dp = req.deliveryUser.deliveryProfile || {};
    order.deliveryPartnerId = req.deliveryUser._id;
    order.assignedRiderName = req.deliveryUser.name || 'Delivery Partner';
    order.assignedRiderPhone = req.deliveryUser.phone || '';
    order.assignedRiderRating = Number(dp.rating || 4.9);
    order.assignedRiderVehicle = [dp.vehicleType, dp.vehicleNumber].filter(Boolean).join(' • ') || 'Honda Activa EV • DL-01-EV-4821';

    order.orderStatus = status;
    order.deliveryStatus = DELIVERY_STATUS_MAP[status] || order.deliveryStatus || 'Pending Rider';
    order.deliveryNote = cleanNote;

    if (!order.statusTimestamps) order.statusTimestamps = {};
    if (!order.statusTimestamps.placedAt) order.statusTimestamps.placedAt = order.createdAt || new Date();
    const tsKey = `${status.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}At`;
    if (['acceptedAt', 'pickedUpAt', 'shippedAt', 'outForDeliveryAt', 'deliveryIssueAt', 'deliveredAt'].includes(tsKey)) {
      order.statusTimestamps[tsKey] = new Date();
    }
    order.markModified('statusTimestamps');

    if (!Array.isArray(order.deliveryHistory)) order.deliveryHistory = [];
    order.deliveryHistory.push({
      status,
      note: cleanNote,
      updatedBy: req.deliveryUser.name || 'Delivery Partner',
      updatedAt: new Date(),
    });

    await order.save();

    // Update rider wallet & COD cash when an order is marked delivered
    if (status === 'delivered') {
      const rider = await User.findById(req.deliveryUser._id);
      if (rider) {
        if (!rider.deliveryProfile) rider.deliveryProfile = {};
        const fareEarned = Math.max(45, Number(order.pricing?.deliveryFee || 45)) + 35;
        rider.deliveryProfile.walletBalance = Number(rider.deliveryProfile.walletBalance || 0) + fareEarned;
        if (order.paymentDetails?.method === 'COD') {
          rider.deliveryProfile.codCashOnHand = Number(rider.deliveryProfile.codCashOnHand || 0) + Number(order.pricing?.grandTotal || 0);
        }
        rider.markModified('deliveryProfile');
        await rider.save();
      }
    }

    await order.populate('restaurantId', 'name slug city address landmark deliveryTimeMinutes images');
    await order.populate('customerId', 'name email phone');
    await order.populate('deliveryPartnerId', 'name phone');

    orderEvents.emit('order:updated', order.toObject ? order.toObject() : order);

    const safeData = order.toObject ? order.toObject() : { ...order };
    delete safeData.deliveryPin;

    res.json({
      success: true,
      message: `Order #${order.orderId} updated to ${status.replace(/_/g, ' ').toUpperCase()}`,
      data: safeData,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
