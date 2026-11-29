/**
 * KhaanaHub — Menu Item API Routes
 */

const express = require('express');
const router = express.Router();
const MenuItem = require('../models/MenuItem');

/**
 * GET /api/menu-items
 * Query params: restaurantId, category, vegOnly, search
 */
router.get('/', async (req, res) => {
  try {
    const { restaurantId, category, vegOnly, search } = req.query;
    const filter = { inStock: true };

    if (restaurantId) filter.restaurantId = restaurantId;
    if (category) filter.category = category;
    if (vegOnly === 'true') filter.isVeg = true;
    if (search) {
      filter.name = { $regex: search, $options: 'i' };
    }

    const items = await MenuItem.find(filter)
      .sort({ isBestseller: -1, displayOrder: 1 })
      .lean();

    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/menu-items/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const item = await MenuItem.findById(req.params.id)
      .populate('restaurant')
      .lean();

    if (!item) {
      return res.status(404).json({ success: false, error: 'Menu item not found' });
    }

    res.json({ success: true, data: item });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
