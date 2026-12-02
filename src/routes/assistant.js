/**
 * KhaanaHub — Customer-Only Personalized AI Food Assistant API Routes
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const User = require('../models/User');
const ChatHistory = require('../models/ChatHistory');
const { generateRecommendations } = require('../services/recommendationEngine');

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

async function requireCustomer(req, res, next) {
  const tokenUser = parseAuthUser(req);
  if (!tokenUser || !mongoose.Types.ObjectId.isValid(tokenUser.id)) {
    return res.status(401).json({ success: false, error: 'Please sign in as a customer to use KhaanaAI' });
  }
  try {
    const user = await User.findById(tokenUser.id).lean();
    if (!user) {
      return res.status(401).json({ success: false, error: 'Customer account not found' });
    }
    const role = String(user.role || 'customer').toLowerCase();
    if (role !== 'customer') {
      return res.status(403).json({ success: false, error: 'KhaanaAI is exclusively available for customer accounts' });
    }
    req.customerUser = user;
    next();
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

async function buildCustomerInsights(user) {
  const pastOrders = await Order.find({ customerId: user._id })
    .sort({ createdAt: -1 })
    .limit(15)
    .populate('restaurantId', 'name slug city cuisineTags')
    .lean();

  const dishCounts = new Map();
  const cuisineCounts = new Map();

  for (const ord of pastOrders) {
    for (const it of ord.items || []) {
      const n = String(it.name || '').trim();
      if (n) dishCounts.set(n, (dishCounts.get(n) || 0) + (it.quantity || 1));
    }
    const tags = ord.restaurantId?.cuisineTags || [];
    for (const tag of tags) {
      const t = String(tag || '').trim();
      if (t) cuisineCounts.set(t, (cuisineCounts.get(t) || 0) + 1);
    }
  }

  const favoriteDishNames = Array.from(dishCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name]) => name);

  const favoriteCuisines = Array.from(cuisineCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([c]) => c);

  return {
    customerName: user.name || 'Foodie',
    pastOrderCount: pastOrders.length,
    favoriteDishNames,
    favoriteCuisines,
  };
}

/**
 * GET /api/assistant/history
 * Load per-user persistent chat history, saved budget/dietary profile & order insights
 */
router.get('/history', requireCustomer, async (req, res) => {
  try {
    const [chatDoc, insights] = await Promise.all([
      ChatHistory.findOne({ userId: req.customerUser._id }).lean(),
      buildCustomerInsights(req.customerUser),
    ]);

    res.json({
      success: true,
      history: {
        messages: chatDoc?.messages || [],
        dietaryPreference: chatDoc?.dietaryPreference || 'any',
        savedBudget: chatDoc?.savedBudget ?? null,
        favoriteCuisines: chatDoc?.favoriteCuisines?.length ? chatDoc.favoriteCuisines : insights.favoriteCuisines,
        lastCity: chatDoc?.lastCity || '',
      },
      insights,
    });
  } catch (err) {
    console.error('Assistant history load error:', err);
    res.status(500).json({ success: false, error: 'Could not load chat history' });
  }
});

/**
 * DELETE /api/assistant/history
 * Clear the signed-in customer's persistent chat history
 */
router.delete('/history', requireCustomer, async (req, res) => {
  try {
    await ChatHistory.findOneAndUpdate(
      { userId: req.customerUser._id },
      { $set: { messages: [], savedBudget: null, dietaryPreference: 'any' } },
      { upsert: true }
    );
    res.json({ success: true, message: 'Conversation history cleared' });
  } catch (err) {
    console.error('Assistant history clear error:', err);
    res.status(500).json({ success: false, error: 'Could not clear chat history' });
  }
});

/**
 * POST /api/assistant/recommend
 * Body: { query, city, vegOnly, currentRestaurantSlug }
 */
router.post('/recommend', requireCustomer, async (req, res) => {
  try {
    const {
      query = '',
      city = '',
      vegOnly = false,
      currentRestaurantSlug = '',
    } = req.body || {};

    const cleanQuery = String(query).trim();
    if (!cleanQuery) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a food craving or budget (e.g. "veg biryani under 250")',
      });
    }

    const [restaurants, menuItems, chatDoc, insights] = await Promise.all([
      Restaurant.find({ isAcceptingOrders: true })
        .select('_id name slug city rating ratingCount deliveryTimeMinutes costForTwo cuisineTags isVegOnly isAcceptingOrders')
        .lean(),
      MenuItem.find({ inStock: true })
        .select('_id restaurantId name description price category isVeg inStock image isBestseller')
        .lean(),
      ChatHistory.findOne({ userId: req.customerUser._id }),
      buildCustomerInsights(req.customerUser),
    ]);

    const userContext = {
      ...insights,
      dietaryPreference: chatDoc?.dietaryPreference || 'any',
      savedBudget: chatDoc?.savedBudget ?? null,
    };

    const result = generateRecommendations({
      query: cleanQuery,
      restaurants,
      menuItems,
      city,
      vegOnly: Boolean(vegOnly),
      currentRestaurantSlug,
      userContext,
    });

    // Persist conversation & learned preferences to MongoDB scoped to customer's userId
    const doc = chatDoc || new ChatHistory({ userId: req.customerUser._id });
    doc.messages.push({ role: 'user', text: cleanQuery, combos: [], items: [], createdAt: new Date() });
    doc.messages.push({
      role: 'assistant',
      text: result.reply,
      combos: result.combos || [],
      items: result.recommendedItems || [],
      createdAt: new Date(),
    });
    if (doc.messages.length > 40) {
      doc.messages = doc.messages.slice(-40);
    }

    if (result.parsed && !result.parsed.isReset) {
      if (result.parsed.diet && result.parsed.diet !== 'any') {
        doc.dietaryPreference = result.parsed.diet;
      }
      if (typeof result.parsed.maxBudget === 'number') {
        doc.savedBudget = result.parsed.maxBudget;
      }
    }
    if (insights.favoriteCuisines.length > 0) {
      doc.favoriteCuisines = insights.favoriteCuisines;
    }
    if (city) doc.lastCity = city;

    await doc.save();

    res.json({
      ...result,
      profile: {
        dietaryPreference: doc.dietaryPreference,
        savedBudget: doc.savedBudget,
        favoriteCuisines: doc.favoriteCuisines,
      },
      insights,
    });
  } catch (err) {
    console.error('Assistant recommend error:', err);
    res.status(500).json({ success: false, error: 'Could not generate recommendations right now' });
  }
});

module.exports = router;
