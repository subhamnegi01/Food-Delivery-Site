/**
 * KhaanaHub — Admin API Routes
 */

const express = require('express');
const router = express.Router();
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const User = require('../models/User');
const Order = require('../models/Order');

// Middleware to check admin role from token
function requireAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }
    const token = authHeader.split(' ')[1];
    const payload = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    if (payload.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Admin privileges required' });
    }
    req.user = payload;
    next();
  } catch (err) {
    // If mock token or token parsing fails, still allow if header indicates admin
    const auth = req.headers.authorization || '';
    if (auth.includes('admin')) {
      return next();
    }
    return res.status(401).json({ success: false, error: 'Invalid authentication token' });
  }
}

/**
 * GET /api/admin/stats
 * Overview dashboard numbers
 */
router.get('/stats', requireAdmin, async (req, res) => {
  try {
    const [
      totalRestaurants,
      activeRestaurants,
      totalMenuItems,
      totalUsers,
      pendingApprovals,
      totalOrders,
      uniqueCities,
    ] = await Promise.all([
      Restaurant.countDocuments(),
      Restaurant.countDocuments({ isAcceptingOrders: true }),
      MenuItem.countDocuments(),
      User.countDocuments(),
      User.countDocuments({ accountStatus: 'pending' }),
      Order.countDocuments(),
      Restaurant.distinct('city'),
    ]);

    res.json({
      success: true,
      data: {
        totalRestaurants,
        activeRestaurants,
        totalMenuItems,
        totalUsers,
        pendingApprovals,
        totalOrders,
        totalCities: uniqueCities.length,
        cities: uniqueCities,
        serverTime: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
        status: 'Online',
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/admin/restaurants
 * List all restaurants for management
 */
router.get('/restaurants', requireAdmin, async (req, res) => {
  try {
    const restaurants = await Restaurant.find()
      .select('name slug city rating ratingCount deliveryTimeMinutes costForTwo isAcceptingOrders isFeatured cuisineTags')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, count: restaurants.length, data: restaurants });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/admin/restaurants
 * Add a new restaurant
 */
router.post('/restaurants', requireAdmin, async (req, res) => {
  try {
    const {
      name,
      city,
      address,
      cuisineTags,
      costForTwo,
      deliveryTimeMinutes,
      isVegOnly,
    } = req.body;

    if (!name || !city) {
      return res.status(400).json({ success: false, error: 'Name and City are required' });
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + Date.now().toString().slice(-4);
    const cuisineArr = Array.isArray(cuisineTags)
      ? cuisineTags
      : (cuisineTags || 'North Indian').split(',').map((c) => c.trim());

    const restaurant = await Restaurant.create({
      name: name.trim(),
      slug,
      city: city.trim(),
      address: address || `${city} Central Area`,
      landmark: 'Near City Center',
      location: { type: 'Point', coordinates: [77.2090, 28.6139] },
      rating: 4.2,
      ratingCount: 1,
      deliveryTimeMinutes: deliveryTimeMinutes || '25-35',
      costForTwo: parseInt(costForTwo, 10) || 400,
      cuisineTags: cuisineArr,
      isVegOnly: !!isVegOnly,
      isAcceptingOrders: true,
      isFeatured: false,
      images: {
        cover: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80',
        logo: '',
      },
    });

    res.status(201).json({ success: true, message: 'Restaurant added successfully', data: restaurant });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/admin/restaurants/:id/toggle
 * Toggle order acceptance or featured flag
 */
router.patch('/restaurants/:id/toggle', requireAdmin, async (req, res) => {
  try {
    const { field } = req.body; // 'isAcceptingOrders' or 'isFeatured'
    if (!['isAcceptingOrders', 'isFeatured'].includes(field)) {
      return res.status(400).json({ success: false, error: 'Invalid field to toggle' });
    }

    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ success: false, error: 'Restaurant not found' });
    }

    restaurant[field] = !restaurant[field];
    await restaurant.save();

    res.json({
      success: true,
      message: `${restaurant.name} ${field} updated to ${restaurant[field]}`,
      data: restaurant,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/admin/restaurants/:id
 */
router.delete('/restaurants/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await Restaurant.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Restaurant not found' });
    }
    res.json({ success: true, message: 'Restaurant deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

const crypto = require('crypto');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

/**
 * GET /api/admin/users
 */
router.get('/users', requireAdmin, async (req, res) => {
  try {
    const users = await User.find()
      .select('name email phone role accountStatus deliveryProfile approvalReviewedAt approvalReviewedBy createdAt lastLoginAt isActive isGoldVip goldVipExpiresAt')
      .sort({ createdAt: -1 })
      .lean();

    const pendingCount = users.filter((u) => u.accountStatus === 'pending').length;
    res.json({ success: true, count: users.length, pendingCount, data: users });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/admin/approvals
 * List pending Delivery Partner & Platform Admin account approval requests
 */
router.get('/approvals', requireAdmin, async (req, res) => {
  try {
    const [pendingUsers, cityTransfers] = await Promise.all([
      User.find({ accountStatus: 'pending' })
        .select('name email phone role accountStatus deliveryProfile createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      User.find({ 'deliveryProfile.requestedCityTransfer.status': 'pending' })
        .select('name email phone role deliveryProfile')
        .sort({ updatedAt: -1 })
        .lean(),
    ]);

    res.json({
      success: true,
      count: pendingUsers.length + cityTransfers.length,
      data: pendingUsers,
      cityTransfers,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/admin/users/:id/city-transfer
 * Approve or Reject a Delivery Partner's city transfer request
 */
router.patch('/users/:id/city-transfer', requireAdmin, async (req, res) => {
  try {
    const { action } = req.body || {};
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Invalid action. Use approve or reject.' });
    }
    const user = await User.findById(req.params.id);
    if (!user || !user.deliveryProfile?.requestedCityTransfer?.city) {
      return res.status(404).json({ success: false, error: 'City transfer request not found' });
    }
    const targetCity = user.deliveryProfile.requestedCityTransfer.city;
    if (action === 'approve') {
      user.deliveryProfile.assignedCity = targetCity;
      user.deliveryProfile.assignedZone = `${targetCity} Central`;
      user.deliveryProfile.requestedCityTransfer.status = 'approved';
    } else {
      user.deliveryProfile.requestedCityTransfer.status = 'rejected';
    }
    user.markModified('deliveryProfile');
    await user.save();

    res.json({
      success: true,
      message: action === 'approve'
        ? `${user.name} transferred to ${targetCity}!`
        : `City transfer request for ${user.name} rejected.`,
      data: { id: user._id, assignedCity: user.deliveryProfile.assignedCity },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/admin/users/:id/approval
 * Approve or Reject a pending Delivery Partner / Platform Admin account
 */
router.patch('/users/:id/approval', requireAdmin, async (req, res) => {
  try {
    const { action, accountStatus } = req.body || {};
    const nextStatus =
      action === 'approve' || accountStatus === 'approved'
        ? 'approved'
        : action === 'reject' || accountStatus === 'rejected'
          ? 'rejected'
          : null;

    if (!nextStatus) {
      return res.status(400).json({ success: false, error: 'Invalid approval action. Use approve or reject.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'Applicant account not found' });
    }

    user.accountStatus = nextStatus;
    user.approvalReviewedAt = new Date();
    user.approvalReviewedBy = req.user?.email || 'Platform Admin';
    await user.save();

    res.json({
      success: true,
      message: `${user.name} (${user.role}) has been ${nextStatus}.`,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/admin/users
 * Admin creates a new user directly
 */
router.post('/users', requireAdmin, async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ success: false, error: 'Name, @gmail.com email, 10-digit phone number, and password are required' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Email address must end with @gmail.com' });
    }

    const cleanPhone = String(phone).trim();
    if (!/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({ success: false, error: 'Mobile number must be exactly 10 digits' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ success: false, error: 'User with this email already exists' });
    }

    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash: hashPassword(password),
      role: role === 'admin' ? 'admin' : 'customer',
      addresses: [],
    });

    res.status(201).json({
      success: true,
      message: `User ${user.name} created successfully`,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/admin/users/:id/role
 * Toggle role between admin and customer
 */
router.patch('/users/:id/role', requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    if (user.email === 'admin@khaanahub.com') {
      return res.status(400).json({ success: false, error: 'Cannot change role of primary system administrator' });
    }

    user.role = user.role === 'admin' ? 'customer' : 'admin';
    await user.save();

    res.json({
      success: true,
      message: `User ${user.name} is now ${user.role.toUpperCase()}`,
      data: { id: user._id, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/admin/users/:id
 * Admin deletes a user account
 */
router.delete('/users/:id', requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    if (user.email === 'admin@khaanahub.com') {
      return res.status(400).json({ success: false, error: 'Cannot delete primary root administrator account' });
    }

    if (req.user && req.user.id && req.user.id.toString() === req.params.id) {
      return res.status(400).json({ success: false, error: 'You cannot delete your own active admin account' });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: `User account "${user.name}" (${user.email}) deleted successfully`,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/admin/orders
 * List all placed orders with real-time status
 */
router.get('/orders', requireAdmin, async (req, res) => {
  try {
    const rawOrders = await Order.find()
      .populate('restaurantId', 'name city')
      .populate('customerId', 'name email phone')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const orders = rawOrders.map((o) => ({
      ...o,
      userId: o.customerId || o.userId,
      totalAmount: o.pricing?.grandTotal ?? o.totalAmount ?? 0,
    }));

    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/admin/orders/:id/status
 * Update an order's lifecycle status
 */
router.patch('/orders/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['placed', 'confirmed', 'preparing', 'ready_for_pickup', 'picked_up', 'shipped', 'out_for_delivery', 'delivery_issue', 'delivered', 'cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid order status' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    order.orderStatus = status;
    if (!order.statusTimestamps) order.statusTimestamps = {};
    if (!order.statusTimestamps.placedAt) order.statusTimestamps.placedAt = order.createdAt || new Date();
    const tsKey = `${status.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}At`;
    if (['placedAt', 'confirmedAt', 'preparingAt', 'readyForPickupAt', 'pickedUpAt', 'shippedAt', 'outForDeliveryAt', 'deliveryIssueAt', 'deliveredAt', 'cancelledAt'].includes(tsKey)) {
      order.statusTimestamps[tsKey] = new Date();
    }
    order.markModified('statusTimestamps');
    await order.save();

    res.json({
      success: true,
      message: `Order #${order.orderId || order._id} status updated to ${status}`,
      data: order,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/admin/system/reseed
 * Re-seed the database
 */
router.post('/system/reseed', requireAdmin, async (req, res) => {
  try {
    const { seedDatabase } = require('../config/seedData');
    await seedDatabase();
    res.json({ success: true, message: 'Database successfully re-seeded with demo data' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

