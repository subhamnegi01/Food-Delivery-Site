/**
 * KhaanaHub — AI Food Assistant API Routes
 */

const express = require('express');
const router = express.Router();
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const { generateRecommendations } = require('../services/recommendationEngine');

/**
 * POST /api/assistant/recommend
 * Body: { query, city, vegOnly, currentRestaurantSlug }
 */
router.post('/recommend', async (req, res) => {
  try {
    const {
      query = '',
      city = '',
      vegOnly = false,
      currentRestaurantSlug = '',
    } = req.body || {};

    if (!String(query).trim()) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a food craving or budget (e.g. "veg biryani under 250")',
      });
    }

    const [restaurants, menuItems] = await Promise.all([
      Restaurant.find({ isAcceptingOrders: true })
        .select('_id name slug city rating ratingCount deliveryTimeMinutes costForTwo cuisineTags isVegOnly isAcceptingOrders')
        .lean(),
      MenuItem.find({ inStock: true })
        .select('_id restaurantId name description price category isVeg inStock image isBestseller')
        .lean(),
    ]);

    const result = generateRecommendations({
      query,
      restaurants,
      menuItems,
      city,
      vegOnly: Boolean(vegOnly),
      currentRestaurantSlug,
    });

    res.json(result);
  } catch (err) {
    console.error('Assistant recommend error:', err);
    res.status(500).json({ success: false, error: 'Could not generate recommendations right now' });
  }
});

module.exports = router;
