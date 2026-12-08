/**
 * KhaanaHub — Authentication Routes
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const User = require('../models/User');
const { sanitizeCart } = require('./cart');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return hash === key;
}

function makeToken(user) {
  const payload = { id: user._id, email: user.email, role: user.role, name: user.name };
  return Buffer.from(JSON.stringify(payload)).toString('base64');
}

const GMAIL_REGEX = /^[a-z0-9._%+-]+@gmail\.com$/i;
const PHONE_10_REGEX = /^\d{10}$/;
const PIN_6_REGEX = /^\d{6}$/;

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    accountStatus: user.accountStatus || 'approved',
    avatar: user.avatar || '',
    addresses: Array.isArray(user.addresses)
      ? user.addresses.map((a) => ({
          id: a._id,
          _id: a._id,
          label: a.label || 'Home',
          street: a.street || '',
          landmark: a.landmark || '',
          city: a.city || '',
          state: a.state || '',
          postalCode: a.postalCode || '',
          isDefault: Boolean(a.isDefault),
        }))
      : [],
    createdAt: user.createdAt || null,
    lastLoginAt: user.lastLoginAt || null,
    isGoldVip: Boolean(user.isGoldVip),
    goldVipExpiresAt: user.goldVipExpiresAt || null,
    goldVipPayment: user.goldVipPayment || null,
    deliveryProfile: user.deliveryProfile
      ? {
          ...(typeof user.deliveryProfile.toObject === 'function' ? user.deliveryProfile.toObject() : user.deliveryProfile),
          isOnline: Boolean(user.deliveryProfile.isOnline === true),
          isOnDuty: Boolean(user.deliveryProfile.isOnline === true),
        }
      : null,
    cart: sanitizeCart(user.cart),
    usedPromoCodes: Array.isArray(user.usedPromoCodes)
      ? [...new Set(user.usedPromoCodes.map((c) => String(c || '').trim().toUpperCase()).filter(Boolean))]
      : [],
  };
}

async function authenticateUser(req, res) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Not authenticated' });
    return null;
  }
  try {
    const token = authHeader.split(' ')[1];
    const payload = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    const user = await User.findById(payload.id);
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return null;
    }
    if (user.accountStatus === 'pending') {
      res.status(403).json({ success: false, error: 'Your account is pending approval from a Platform Admin' });
      return null;
    }
    if (user.accountStatus === 'rejected') {
      res.status(403).json({ success: false, error: 'Your account registration request was rejected by a Platform Admin' });
      return null;
    }
    return user;
  } catch (_) {
    res.status(401).json({ success: false, error: 'Invalid or expired token' });
    return null;
  }
}

/**
 * POST /api/auth/register
 */
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ success: false, error: 'Name, email, 10-digit phone number, and password are required' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    if (!GMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Email address must end with @gmail.com' });
    }

    const cleanPhone = String(phone).trim();
    if (!PHONE_10_REGEX.test(cleanPhone)) {
      return res.status(400).json({ success: false, error: 'Mobile number must be exactly 10 digits' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, error: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ success: false, error: 'An account with this email already exists' });
    }

    const reqRole = String(req.body.role || '').toLowerCase();
    const assignedRole =
      (reqRole === 'admin' || cleanEmail.includes('admin')) ? 'admin' :
      (reqRole === 'delivery' || reqRole === 'delivery_partner') ? 'delivery' :
      'customer';
    const requiresApproval = assignedRole === 'delivery' || assignedRole === 'admin';
    const accountStatus = requiresApproval ? 'pending' : 'approved';
    const passwordHash = hashPassword(password);
    const vehicleType = String(req.body.vehicleType || '').trim() || 'Electric Scooter';
    const vehicleNumber = String(req.body.vehicleNumber || '').trim() || 'DL-01-EV-4821';
    const assignedCity = String(req.body.assignedCity || '').trim();
    const assignedZone = String(req.body.assignedZone || '').trim() || (assignedCity ? `${assignedCity} Central` : 'Delhi NCR (Central Zone)');

    if (assignedRole === 'delivery' && !assignedCity) {
      return res.status(400).json({ success: false, error: 'Please select your Assigned City for deliveries' });
    }

    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash,
      role: assignedRole,
      accountStatus,
      addresses: [],
      ...(assignedRole === 'delivery' ? {
        deliveryProfile: {
          partnerId: `KH-${Math.floor(1000 + Math.random() * 9000)}`,
          isOnline: false,
          isOnDuty: false,
          vehicleType,
          vehicleNumber,
          assignedCity,
          assignedZone,
          rating: 4.9,
        },
      } : {}),
    });

    if (requiresApproval) {
      const roleLabel = assignedRole === 'admin' ? 'Platform Admin' : 'Delivery Partner';
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: `Your request for a ${roleLabel} account has been sent to an existing Platform Admin for approval. You can sign in once approved.`,
        token: null,
        user: serializeUser(user),
      });
    }

    const token = makeToken(user);

    res.status(201).json({
      success: true,
      pendingApproval: false,
      message: 'Account created successfully',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email / Partner ID and password are required' });
    }

    const rawInput = String(email).trim();
    const cleanEmail = rawInput.toLowerCase();
    const PARTNER_ID_REGEX = /^KH-\d+$/i;
    const isPartnerId = PARTNER_ID_REGEX.test(rawInput);

    if (!isPartnerId && !GMAIL_REGEX.test(cleanEmail) && !['user@khaanahub.com', 'admin@khaanahub.com', 'delivery@khaanahub.com'].includes(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Enter a valid @gmail.com email or Partner ID (e.g. KH-9843)' });
    }

    let user = isPartnerId
      ? await User.findOne({ 'deliveryProfile.partnerId': rawInput.toUpperCase() }).select('+passwordHash')
      : await User.findOne({ email: cleanEmail }).select('+passwordHash');

    // Auto-seed admin user if missing
    if (!user && cleanEmail === 'admin@khaanahub.com' && password === 'admin123') {
      user = await User.create({
        name: 'Admin User',
        email: 'admin@khaanahub.com',
        phone: '9876500000',
        passwordHash: hashPassword('admin123'),
        role: 'admin',
        addresses: [],
      });
      // reload with select('+passwordHash')
      user = await User.findOne({ email: cleanEmail }).select('+passwordHash');
    }

    // Auto-seed delivery user if missing (supports email or Partner ID KH-9843)
    if (!user && (cleanEmail === 'delivery@khaanahub.com' || rawInput.toUpperCase() === 'KH-9843') && password === 'delivery123') {
      user = await User.findOne({ email: 'delivery@khaanahub.com' }).select('+passwordHash');
      if (!user) {
        user = await User.create({
          name: 'Rohan Sharma',
          email: 'delivery@khaanahub.com',
          phone: '9876511111',
          passwordHash: hashPassword('delivery123'),
          role: 'delivery',
          addresses: [],
          deliveryProfile: {
            partnerId: 'KH-9843',
            isOnline: false,
            isOnDuty: false,
            vehicleType: 'Honda Activa EV',
            vehicleNumber: 'DL-01-EV-4821',
            assignedCity: 'Delhi NCR',
            assignedZone: 'Delhi NCR (Connaught Place & Central)',
            rating: 4.9,
            walletBalance: 1480,
            codCashOnHand: 450,
            kyc: { aadhaar: 'verified', drivingLicense: 'verified', rc: 'verified' },
          },
        });
        user = await User.findOne({ email: 'delivery@khaanahub.com' }).select('+passwordHash');
      }
    }

    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const isMatch = verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    if (user.accountStatus === 'pending') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_PENDING',
        error: 'Your account is pending approval from a Platform Admin. You can sign in once an existing admin approves your request.',
      });
    }
    if (user.accountStatus === 'rejected') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_REJECTED',
        error: 'Your account registration request was rejected by a Platform Admin.',
      });
    }

    user.lastLoginAt = new Date();
    if (['delivery', 'delivery_partner'].includes(String(user.role || '').toLowerCase())) {
      if (!user.deliveryProfile) user.deliveryProfile = {};
      user.deliveryProfile.isOnline = false;
      user.deliveryProfile.isOnDuty = false;
      user.markModified('deliveryProfile');
    }
    await user.save();

    const token = makeToken(user);

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', async (req, res) => {
  const user = await authenticateUser(req, res);
  if (!user) return;
  res.json({
    success: true,
    user: serializeUser(user),
  });
});

/**
 * PATCH /api/auth/profile
 * Update customer's personal information (name & 10-digit phone)
 */
router.patch('/profile', async (req, res) => {
  const user = await authenticateUser(req, res);
  if (!user) return;

  try {
    const rawName = req.body.name !== undefined ? String(req.body.name).trim() : user.name;
    const rawPhone = req.body.phone !== undefined ? String(req.body.phone).replace(/\D/g, '').trim() : user.phone;

    if (!rawName || rawName.length < 2 || rawName.length > 100) {
      return res.status(400).json({ success: false, error: 'Name must be between 2 and 100 characters' });
    }
    if (!PHONE_10_REGEX.test(rawPhone)) {
      return res.status(400).json({ success: false, error: 'Mobile number must be exactly 10 digits' });
    }

    user.name = rawName;
    user.phone = rawPhone;
    await user.save();

    const token = makeToken(user);
    res.json({
      success: true,
      message: 'Profile updated successfully',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/addresses
 * Add a saved delivery address to customer profile
 */
router.post('/addresses', async (req, res) => {
  const user = await authenticateUser(req, res);
  if (!user) return;

  try {
    const label = ['Home', 'Work', 'Other'].includes(req.body.label) ? req.body.label : 'Home';
    const street = String(req.body.street || '').trim();
    const landmark = String(req.body.landmark || '').trim();
    const city = String(req.body.city || '').trim();
    const state = String(req.body.state || '').trim();
    const postalCode = String(req.body.postalCode || '').replace(/\D/g, '').trim();
    const isDefault = Boolean(req.body.isDefault);

    if (!street || !city || !state) {
      return res.status(400).json({ success: false, error: 'Street address, city, and state are required' });
    }
    if (!PIN_6_REGEX.test(postalCode)) {
      return res.status(400).json({ success: false, error: 'Delivery PIN code must be exactly 6 digits' });
    }
    if ((user.addresses || []).length >= 10) {
      return res.status(400).json({ success: false, error: 'Maximum 10 saved addresses allowed' });
    }

    if (isDefault && Array.isArray(user.addresses)) {
      user.addresses.forEach((a) => { a.isDefault = false; });
    }

    user.addresses.push({
      label,
      street,
      landmark,
      city,
      state,
      postalCode,
      location: { type: 'Point', coordinates: [77.209, 28.6139] },
      isDefault: isDefault || user.addresses.length === 0,
    });
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Address saved to profile',
      user: serializeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/auth/addresses/:addressId/default
 */
router.patch('/addresses/:addressId/default', async (req, res) => {
  const user = await authenticateUser(req, res);
  if (!user) return;

  try {
    const target = user.addresses.id(req.params.addressId);
    if (!target) {
      return res.status(404).json({ success: false, error: 'Saved address not found' });
    }
    user.addresses.forEach((a) => {
      a.isDefault = String(a._id) === String(req.params.addressId);
    });
    await user.save();

    res.json({
      success: true,
      message: 'Default delivery address updated',
      user: serializeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/auth/addresses/:addressId
 */
router.delete('/addresses/:addressId', async (req, res) => {
  const user = await authenticateUser(req, res);
  if (!user) return;

  try {
    const target = user.addresses.id(req.params.addressId);
    if (!target) {
      return res.status(404).json({ success: false, error: 'Saved address not found' });
    }
    target.deleteOne();
    await user.save();

    res.json({
      success: true,
      message: 'Saved address deleted',
      user: serializeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/gold-vip
 * Activate 6-month Gold VIP membership upon payment of ₹199
 */
router.post('/gold-vip', async (req, res) => {
  const user = await authenticateUser(req, res);
  if (!user) return;

  const { amount, paymentMethod, transactionId } = req.body || {};
  if (Number(amount) !== 199) {
    return res.status(400).json({
      success: false,
      error: 'Payment of ₹199 is required to activate 6-Month KhaanaGold VIP membership.',
    });
  }

  const validMethods = ['UPI', 'CARD', 'NETBANKING', 'WALLET'];
  const method = validMethods.includes(paymentMethod) ? paymentMethod : 'UPI';
  const txnId = transactionId || `KH-GOLD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  try {
    user.isGoldVip = true;
    const now = new Date();
    const expires = new Date(now);
    expires.setMonth(expires.getMonth() + 6);
    user.goldVipExpiresAt = expires;
    user.goldVipPayment = {
      amount: 199,
      paymentMethod: method,
      transactionId: txnId,
      paidAt: now,
    };
    await user.save();

    res.json({
      success: true,
      message: 'Payment of ₹199 confirmed! KhaanaGold VIP 6-month membership is now active.',
      transactionId: txnId,
      user: serializeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

module.exports = router;
