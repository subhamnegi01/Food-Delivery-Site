/**
 * KhaanaHub — Delivery Partner API Routes
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');

const DELIVERY_ALLOWED_STATUSES = [
  'picked_up',
  'shipped',
  'out_for_delivery',
  'delivered',
  'delivery_issue',
];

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
    req.deliveryUser = user;
    next();
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/delivery/orders
 * Returns assigned & active platform orders for delivery partners
 */
router.get('/orders', requireDelivery, async (req, res) => {
  try {
    const rawOrders = await Order.find({
      orderStatus: { $ne: 'cancelled' },
    })
      .populate('restaurantId', 'name slug city address landmark deliveryTimeMinutes images')
      .populate('customerId', 'name email phone')
      .populate('deliveryPartnerId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    const orders = rawOrders.map((o) => ({
      ...o,
      userId: o.customerId || o.userId,
      totalAmount: o.pricing?.grandTotal ?? o.totalAmount ?? 0,
    }));

    const stats = {
      total: orders.length,
      active: orders.filter((o) => !['delivered', 'cancelled'].includes(o.orderStatus)).length,
      outForDelivery: orders.filter((o) => o.orderStatus === 'out_for_delivery').length,
      issues: orders.filter((o) => o.orderStatus === 'delivery_issue').length,
      delivered: orders.filter((o) => o.orderStatus === 'delivered').length,
    };

    res.json({ success: true, count: orders.length, stats, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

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

    const order = await Order.findOne(query);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    if (order.orderStatus === 'cancelled') {
      return res.status(400).json({ success: false, error: 'Cannot update a cancelled order' });
    }

    // Assign delivery partner if not already assigned
    if (!order.deliveryPartnerId) {
      order.deliveryPartnerId = req.deliveryUser._id;
    }

    order.orderStatus = status;
    order.deliveryNote = cleanNote;

    if (!order.statusTimestamps) order.statusTimestamps = {};
    if (!order.statusTimestamps.placedAt) order.statusTimestamps.placedAt = order.createdAt || new Date();
    const tsKey = `${status.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}At`;
    if (['pickedUpAt', 'shippedAt', 'outForDeliveryAt', 'deliveryIssueAt', 'deliveredAt'].includes(tsKey)) {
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
    await order.populate('restaurantId', 'name slug city address landmark deliveryTimeMinutes images');
    await order.populate('customerId', 'name email phone');
    await order.populate('deliveryPartnerId', 'name phone');

    res.json({
      success: true,
      message: `Order #${order.orderId} updated to ${status.replace(/_/g, ' ').toUpperCase()}`,
      data: order,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
