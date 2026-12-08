/**
 * KhaanaHub — Order API Routes
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const orderEvents = require('../utils/orderEvents');
const { normalizeDeliveryPin, resolveOrderDeliveryPin } = require('../utils/deliveryPin');
const { validateCityPinServiceability } = require('../../public/js/city-pin-map');

const inFlightOrderLocks = new Set();

function parseAuthUser(req) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    const payload = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    return payload && payload.id ? payload : null;
  } catch (_) {
    return null;
  }
}

function parseDeliveryMinutes(str) {
  if (!str) return 35;
  const nums = String(str).match(/\d+/g);
  if (!nums || nums.length === 0) return 35;
  if (nums.length >= 2) {
    return Math.round((parseInt(nums[0], 10) + parseInt(nums[1], 10)) / 2);
  }
  return parseInt(nums[0], 10) || 35;
}

const PROMO_CATALOG = {
  KHAANA50: { discount: 50, minOrder: 299, freeDelivery: false, label: 'KHAANA50 applied! You saved ₹50 on this order' },
  WELCOME100: { discount: 100, minOrder: 499, freeDelivery: false, label: 'WELCOME100 applied! You saved ₹100 on this order' },
  WELCOME50: { discount: 50, minOrder: 199, freeDelivery: false, label: 'WELCOME50 applied! You saved ₹50 on this order' },
  KHANA100: { discount: 100, minOrder: 499, freeDelivery: false, label: 'KHANA100 applied! You saved ₹100 on this order' },
  FREEDEL: { discount: 0, minOrder: 0, freeDelivery: true, label: 'FREEDEL applied! Delivery fee waived' },
};

function normalizePromoCode(code) {
  return String(code || '').trim().toUpperCase();
}

async function getCustomerUsedPromos(customerId) {
  if (!customerId || !mongoose.Types.ObjectId.isValid(customerId)) return [];
  const [userDoc, activePromoOrders] = await Promise.all([
    User.findById(customerId).select('usedPromoCodes').lean(),
    Order.find({
      customerId,
      promoCode: { $nin: ['', null] },
      orderStatus: { $ne: 'cancelled' },
    })
      .select('promoCode')
      .lean(),
  ]);
  const set = new Set();
  (userDoc?.usedPromoCodes || []).forEach((c) => {
    const norm = normalizePromoCode(c);
    if (norm) set.add(norm);
  });
  (activePromoOrders || []).forEach((o) => {
    const norm = normalizePromoCode(o.promoCode);
    if (norm) set.add(norm);
  });
  return Array.from(set);
}

async function hasCustomerUsedPromo(customerId, code) {
  const norm = normalizePromoCode(code);
  if (!norm || !customerId || !mongoose.Types.ObjectId.isValid(customerId)) return false;
  const usedList = await getCustomerUsedPromos(customerId);
  return usedList.includes(norm);
}

/**
 * GET /api/orders/used-promos
 * Returns the authenticated customer's already-redeemed promo codes
 */
router.get('/used-promos', async (req, res) => {
  try {
    const tokenUser = parseAuthUser(req);
    if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
      return res.status(401).json({ success: false, error: 'Please sign in to check promo eligibility' });
    }
    const usedPromoCodes = await getCustomerUsedPromos(tokenUser.id);
    res.json({ success: true, usedPromoCodes });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/orders/validate-promo
 * Validates a promo code against catalog rules & one-time-per-user usage
 */
router.post('/validate-promo', async (req, res) => {
  try {
    const tokenUser = parseAuthUser(req);
    if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
      return res.status(401).json({ success: false, error: 'Please sign in to apply promo codes' });
    }
    const code = normalizePromoCode(req.body?.promoCode || req.body?.code);
    const itemTotal = Number(req.body?.itemTotal || 0);

    if (!code) {
      return res.status(400).json({ success: false, code: 'EMPTY_PROMO', error: 'Please enter a promo code.' });
    }

    const promoDef = PROMO_CATALOG[code];
    if (!promoDef) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PROMO',
        error: 'Invalid promo code. Try KHAANA50, WELCOME100, or FREEDEL',
      });
    }

    const alreadyUsed = await hasCustomerUsedPromo(tokenUser.id, code);
    if (alreadyUsed) {
      return res.status(400).json({
        success: false,
        code: 'PROMO_ALREADY_USED',
        error: 'You have already used this promo code on a previous order.',
      });
    }

    if (itemTotal < promoDef.minOrder) {
      return res.status(400).json({
        success: false,
        code: 'PROMO_MIN_ORDER',
        error: `Add items worth ₹${promoDef.minOrder} or more to use ${code}`,
      });
    }

    res.json({
      success: true,
      promoCode: code,
      discount: promoDef.discount,
      freeDelivery: promoDef.freeDelivery,
      message: `✓ ${promoDef.label}`,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/orders
 */
router.post('/', async (req, res) => {
  let lockKey = '';
  let acquiredLock = false;
  try {
    const tokenUser = parseAuthUser(req);
    if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
      return res.status(401).json({ success: false, error: 'Please sign in to place an order' });
    }

    const payload = { ...req.body, customerId: tokenUser.id };
    const cleanIdempotencyKey = String(req.body.idempotencyKey || '').trim();
    const candidateLockKey = `${tokenUser.id}:${cleanIdempotencyKey || String(payload.restaurantId || payload.restaurantSlug || 'order')}`;

    if (inFlightOrderLocks.has(candidateLockKey)) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_ORDER_IN_FLIGHT',
        error: 'Your order is already being processed. Please wait.',
      });
    }
    lockKey = candidateLockKey;
    inFlightOrderLocks.add(lockKey);
    acquiredLock = true;

    if (cleanIdempotencyKey) {
      const existingByKey = await Order.findOne({
        customerId: tokenUser.id,
        idempotencyKey: cleanIdempotencyKey,
      })
        .populate('restaurantId', 'name slug images city deliveryTimeMinutes address')
        .populate('customerId', 'name email phone');
      if (existingByKey) {
        return res.status(200).json({ success: true, deduplicated: true, data: existingByKey });
      }
      payload.idempotencyKey = cleanIdempotencyKey;
    }

    const customerDoc = await User.findById(tokenUser.id).select('name phone email').lean();

    // Resolve restaurant doc to guarantee valid ObjectId and delivery ETA
    let rest = null;
    if (payload.restaurantId && mongoose.Types.ObjectId.isValid(payload.restaurantId)) {
      rest = await Restaurant.findById(payload.restaurantId).lean();
    }
    if (!rest) {
      rest = payload.restaurantSlug
        ? await Restaurant.findOne({ slug: payload.restaurantSlug }).lean()
        : await Restaurant.findOne().lean();
      if (rest) payload.restaurantId = rest._id;
    }

    if (!payload.estimatedDeliveryTime && rest) {
      payload.estimatedDeliveryTime = parseDeliveryMinutes(rest.deliveryTimeMinutes);
    }

    // Populate denormalized customer, restaurant, payment & deliveryStatus fields
    payload.customerName = payload.customerName || customerDoc?.name || 'Customer';
    payload.customerPhone = payload.customerPhone || customerDoc?.phone || '';
    payload.restaurantName = payload.restaurantName || rest?.name || 'KhaanaHub Kitchen';
    const resolvedCity = String(rest?.city || payload.city || payload.restaurantCity || 'Delhi NCR').trim();
    payload.city = resolvedCity;
    payload.restaurantCity = resolvedCity;

    // Enforce Same-City PIN Code Serviceability on POST /api/orders
    const submittedPin = String(
      req.body.pinCode || req.body.pincode || req.body.deliveryLocation?.pincode || ''
    ).replace(/\D/g, '').trim();
    if (submittedPin) {
      const pinCheck = validateCityPinServiceability(resolvedCity, submittedPin);
      if (!pinCheck.valid) {
        return res.status(400).json({
          success: false,
          code: 'PIN_CITY_MISMATCH',
          error: pinCheck.message,
        });
      }
      if (payload.deliveryLocation && !payload.deliveryLocation.pincode) {
        payload.deliveryLocation.pincode = submittedPin;
      }
    }
    payload.deliveryAddress = payload.deliveryAddress || payload.deliveryLocation?.addressText || '';
    payload.totalAmount = Number(payload.totalAmount || payload.pricing?.grandTotal || 0);

    // Enforce strict One-Time-Per-User Promo Code Usage
    const submittedPromo = normalizePromoCode(req.body.promoCode || req.body.pricing?.promoCode || '');
    if (submittedPromo) {
      const alreadyUsed = await hasCustomerUsedPromo(tokenUser.id, submittedPromo);
      if (alreadyUsed) {
        return res.status(400).json({
          success: false,
          code: 'PROMO_ALREADY_USED',
          error: 'You have already used this promo code on a previous order.',
        });
      }
      payload.promoCode = submittedPromo;
    } else {
      payload.promoCode = '';
    }
    const rawPayMethod = String(payload.paymentMethod || payload.paymentDetails?.method || 'UPI').toUpperCase();
    payload.paymentMethod = rawPayMethod === 'COD' ? 'COD' : 'Prepaid';
    payload.deliveryStatus = 'Pending Rider';
    payload.orderStatus = 'placed';
    payload.deliveryPin = normalizeDeliveryPin(payload.deliveryPin) || String(Math.floor(1000 + Math.random() * 9000));

    // Ensure each item has a valid ObjectId for menuItemId
    if (Array.isArray(payload.items)) {
      const fallbackItem = await MenuItem.findOne().lean();
      payload.items = payload.items.map((item) => ({
        ...item,
        menuItemId: mongoose.Types.ObjectId.isValid(item.menuItemId)
          ? item.menuItemId
          : (fallbackItem?._id || new mongoose.Types.ObjectId()),
      }));
    }

    // Reject identical duplicate order payloads from the same customerId within 10 seconds
    const tenSecondsAgo = new Date(Date.now() - 10000);
    const computedTotal = Number(payload.totalAmount || payload.pricing?.grandTotal || 0);
    const recentDup = await Order.findOne({
      customerId: tokenUser.id,
      restaurantId: payload.restaurantId,
      totalAmount: computedTotal,
      createdAt: { $gte: tenSecondsAgo },
    }).lean();
    if (recentDup) {
      const sameItems =
        Array.isArray(recentDup.items) &&
        Array.isArray(payload.items) &&
        recentDup.items.length === payload.items.length &&
        recentDup.items.every((ri, idx) => ri.name === payload.items[idx]?.name && ri.quantity === payload.items[idx]?.quantity);
      if (sameItems) {
        return res.status(409).json({
          success: false,
          code: 'DUPLICATE_ORDER',
          error: 'Duplicate order detected within 10 seconds. Your order has already been placed.',
          data: recentDup,
        });
      }
    }

    const order = new Order(payload);
    await order.save();
    await order.populate('restaurantId', 'name slug images city deliveryTimeMinutes address');
    await order.populate('customerId', 'name email phone');

    // Broadcast live incoming order to online delivery partners via SSE
    orderEvents.emit('order:created', order.toObject ? order.toObject() : order);

    // Clear the user's personal server-side cart and record redeemed promoCode atomically
    const userUpdate = {
      $set: { cart: { restaurantId: '', restaurantName: '', restaurantSlug: '', items: [] } },
    };
    if (order.promoCode) {
      userUpdate.$addToSet = { usedPromoCodes: normalizePromoCode(order.promoCode) };
    }
    await User.findByIdAndUpdate(tokenUser.id, userUpdate).catch(() => {});

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ success: false, errors: messages });
    }
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (acquiredLock && lockKey) inFlightOrderLocks.delete(lockKey);
  }
});

/**
 * GET /api/orders
 * List personal orders strictly for the signed-in user
 */
router.get('/', async (req, res) => {
  try {
    const tokenUser = parseAuthUser(req);
    if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
      return res.status(401).json({ success: false, error: 'Please sign in to view your orders' });
    }

    const orders = await Order.find({ customerId: tokenUser.id })
      .populate('restaurantId', 'name slug images city deliveryTimeMinutes address')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const backfillOps = [];
    const normalizedOrders = orders.map((o) => {
      const resolvedPin = resolveOrderDeliveryPin(o);
      if (String(o.deliveryPin || '').trim() !== resolvedPin) {
        backfillOps.push({
          updateOne: {
            filter: { _id: o._id },
            update: { $set: { deliveryPin: resolvedPin } },
          },
        });
      }
      return { ...o, deliveryPin: resolvedPin };
    });
    if (backfillOps.length > 0) {
      Order.bulkWrite(backfillOps).catch(() => {});
    }

    res.json({ success: true, count: normalizedOrders.length, data: normalizedOrders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/orders/:orderId
 */
router.get('/:orderId', async (req, res) => {
  try {
    const tokenUser = parseAuthUser(req);
    if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
      return res.status(401).json({ success: false, error: 'Please sign in to view order details' });
    }

    const idParam = req.params.orderId;
    const query = mongoose.Types.ObjectId.isValid(idParam)
      ? { $or: [{ orderId: idParam }, { _id: idParam }] }
      : { orderId: idParam };

    const order = await Order.findOne(query)
      .populate('restaurantId', 'name slug images city deliveryTimeMinutes address')
      .lean();

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const isOwner = String(order.customerId) === String(tokenUser.id);
    const isAdmin = String(tokenUser.role || '').toLowerCase() === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(404).json({ success: false, error: 'Order not found in your account' });
    }

    const resolvedPin = resolveOrderDeliveryPin(order);
    if (String(order.deliveryPin || '').trim() !== resolvedPin) {
      Order.updateOne({ _id: order._id }, { $set: { deliveryPin: resolvedPin } }).catch(() => {});
      order.deliveryPin = resolvedPin;
    }

    res.json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/orders/:id/cancel
 * Customer cancels an eligible active order before pickup
 */
const CANCELLABLE_ORDER_STATUSES = ['placed', 'confirmed', 'preparing', 'ready_for_pickup', 'accepted'];

router.patch('/:id/cancel', async (req, res) => {
  try {
    const tokenUser = parseAuthUser(req);
    if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
      return res.status(401).json({ success: false, error: 'Please sign in to cancel an order' });
    }

    const idParam = req.params.id;
    const query = mongoose.Types.ObjectId.isValid(idParam)
      ? { $or: [{ orderId: idParam }, { _id: idParam }] }
      : { orderId: idParam };

    const order = await Order.findOne(query);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    if (String(order.customerId) !== String(tokenUser.id)) {
      return res.status(403).json({ success: false, error: 'You can only cancel your own orders' });
    }

    if (order.orderStatus === 'cancelled') {
      return res.status(400).json({ success: false, error: 'This order is already cancelled' });
    }

    if (!CANCELLABLE_ORDER_STATUSES.includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        code: 'CANNOT_CANCEL_AFTER_PICKUP',
        error: 'Order cannot be cancelled after it has been picked up or out for delivery.',
      });
    }

    const cleanReason = String(req.body?.reason || req.body?.cancellationReason || 'Cancelled by customer').trim().slice(0, 300);
    const isCod = order.paymentMethod === 'COD' || order.paymentDetails?.method === 'COD';
    const refundStatus = isCod ? 'No Charge' : 'Refund Initiated';
    const hadRider = Boolean(order.deliveryPartnerId || order.assignedRiderName);

    order.orderStatus = 'cancelled';
    order.deliveryStatus = 'Cancelled';
    order.cancellationReason = cleanReason;
    order.cancelledBy = 'customer';
    order.refundStatus = refundStatus;
    if (!isCod && order.paymentDetails) {
      order.paymentDetails.status = 'refunded';
      order.markModified('paymentDetails');
    }
    if (!order.statusTimestamps) order.statusTimestamps = {};
    order.statusTimestamps.cancelledAt = new Date();
    order.markModified('statusTimestamps');

    await order.save();
    await order.populate('restaurantId', 'name slug images city deliveryTimeMinutes address');

    // Restore promo code for reuse if cancelled before pickup and no other non-cancelled order uses it
    let promoRestored = false;
    const cancelledPromo = normalizePromoCode(order.promoCode);
    if (cancelledPromo) {
      const otherOrderUsingPromo = await Order.exists({
        customerId: order.customerId,
        promoCode: cancelledPromo,
        orderStatus: { $ne: 'cancelled' },
        _id: { $ne: order._id },
      });
      if (!otherOrderUsingPromo) {
        await User.findByIdAndUpdate(order.customerId, {
          $pull: { usedPromoCodes: cancelledPromo },
        }).catch(() => {});
        promoRestored = true;
      }
    }

    const orderObj = order.toObject ? order.toObject() : order;
    orderEvents.emit('order:cancelled', {
      _id: orderObj._id,
      orderId: orderObj.orderId,
      restaurantName: orderObj.restaurantName,
      deliveryPartnerId: orderObj.deliveryPartnerId,
      hadRider,
      reason: cleanReason,
    });
    orderEvents.emit('order:updated', orderObj);

    res.json({
      success: true,
      promoRestored,
      restoredPromoCode: promoRestored ? cancelledPromo : '',
      message: isCod
        ? `Order #${order.orderId} cancelled (No Charge — COD)`
        : `Order #${order.orderId} cancelled (${refundStatus})`,
      data: order,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/orders/:orderId/status
 */
router.patch('/:orderId/status', async (req, res) => {
  try {
    const tokenUser = parseAuthUser(req);
    if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    const idParam = req.params.orderId;
    const query = mongoose.Types.ObjectId.isValid(idParam)
      ? { $or: [{ orderId: idParam }, { _id: idParam }] }
      : { orderId: idParam };

    const order = await Order.findOne(query);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const isOwner = String(order.customerId) === String(tokenUser.id);
    const isAdmin = String(tokenUser.role || '').toLowerCase() === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, error: 'Not authorized to modify this order' });
    }

    const { status } = req.body;
    if (status) {
      order.orderStatus = status;
      if (!order.statusTimestamps) order.statusTimestamps = {};
      if (!order.statusTimestamps.placedAt) order.statusTimestamps.placedAt = order.createdAt || new Date();
      const tsKey = `${status.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}At`;
      order.statusTimestamps[tsKey] = new Date();
      order.markModified('statusTimestamps');
    } else {
      const next = order.advanceStatus();
      if (!next) {
        return res.status(400).json({
          success: false,
          error: `Cannot advance from "${order.orderStatus}"`,
        });
      }
      order.markModified('statusTimestamps');
    }

    await order.save();
    res.json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
