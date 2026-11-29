/**
 * KhaanaHub — Per-User Cart API Routes
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const User = require('../models/User');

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

function emptyCart() {
  return { restaurantId: '', restaurantName: '', restaurantSlug: '', items: [] };
}

function sanitizeCart(raw) {
  if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) {
    return emptyCart();
  }
  const cleanItems = raw.items
    .filter((i) => i && i.name && Number(i.quantity) > 0)
    .map((i, idx) => ({
      _id: String(i._id || i.menuItemId || `item_${idx}`),
      name: String(i.name).trim(),
      price: Math.max(0, Number(i.price) || 0),
      isVeg: i.isVeg !== false,
      quantity: Math.max(1, Math.min(50, parseInt(i.quantity, 10) || 1)),
    }));

  if (cleanItems.length === 0) return emptyCart();

  return {
    restaurantId: String(raw.restaurantId || ''),
    restaurantName: String(raw.restaurantName || ''),
    restaurantSlug: String(raw.restaurantSlug || ''),
    items: cleanItems,
  };
}

function requireAuth(req, res, next) {
  const tokenUser = parseAuthUser(req);
  if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
    return res.status(401).json({ success: false, error: 'Please sign in to access your cart' });
  }
  req.user = tokenUser;
  next();
}

/**
 * GET /api/cart
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('cart').lean();
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.json({ success: true, data: sanitizeCart(user.cart) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PUT /api/cart
 */
router.put('/', requireAuth, async (req, res) => {
  try {
    const cleanCart = sanitizeCart(req.body);
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { cart: cleanCart } },
      { new: true, runValidators: true }
    ).select('cart').lean();

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.json({ success: true, data: sanitizeCart(user.cart) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/cart
 */
router.delete('/', requireAuth, async (req, res) => {
  try {
    const cleared = emptyCart();
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { cart: cleared } },
      { new: true }
    ).select('cart').lean();

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.json({ success: true, data: cleared });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
module.exports.sanitizeCart = sanitizeCart;

