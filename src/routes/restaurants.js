/**
 * KhaanaHub — Restaurant API Routes
 */

const express = require('express');
const router = express.Router();
const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');

/**
 * GET /api/restaurants
 * Query params: city, cuisine, vegOnly, sort, page, limit, search
 */
router.get('/', async (req, res) => {
  try {
    const {
      city,
      state,
      cuisine,
      vegOnly,
      sort = 'rating',
      page = 1,
      limit = 20,
      search,
      minRating,
      minCost,
      maxCost,
    } = req.query;

    const filter = { isAcceptingOrders: true };

    if (city && city !== 'All India' && city !== 'all') filter.city = city;
    if (state && state !== 'All India' && state !== 'all') filter.state = state;
    if (cuisine) filter.cuisineTags = { $in: cuisine.split(',') };
    if (vegOnly === 'true') filter.isVegOnly = true;
    if (minRating && !isNaN(parseFloat(minRating))) {
      filter.rating = { $gte: parseFloat(minRating) };
    }
    if (minCost || maxCost) {
      filter.costForTwo = {};
      if (minCost && !isNaN(parseInt(minCost))) filter.costForTwo.$gte = parseInt(minCost);
      if (maxCost && !isNaN(parseInt(maxCost))) filter.costForTwo.$lte = parseInt(maxCost);
    }
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      const matchingMenuRestaurantIds = await MenuItem.distinct('restaurantId', {
        inStock: true,
        $or: [{ name: searchRegex }, { tags: searchRegex }],
      });
      filter.$or = [
        { name: searchRegex },
        { cuisineTags: searchRegex },
        ...(matchingMenuRestaurantIds.length > 0 ? [{ _id: { $in: matchingMenuRestaurantIds } }] : []),
      ];
    }

    const sortOptions = {
      rating: { rating: -1 },
      costLow: { costForTwo: 1 },
      costHigh: { costForTwo: -1 },
      delivery: { deliveryTimeMinutes: 1 },
      newest: { createdAt: -1 },
    };

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortBy = sortOptions[sort] || sortOptions.rating;

    const [restaurants, total] = await Promise.all([
      Restaurant.find(filter)
        .sort(sortBy)
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Restaurant.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: restaurants,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/restaurants/featured
 */
router.get('/featured', async (req, res) => {
  try {
    const { city, state } = req.query;
    const filter = { isAcceptingOrders: true };
    if (city && city !== 'All India' && city !== 'all') filter.city = city;
    if (state && state !== 'All India' && state !== 'all') filter.state = state;

    const restaurants = await Restaurant.find(filter)
      .sort({ rating: -1, ratingCount: -1 })
      .limit(8)
      .lean();

    res.json({ success: true, data: restaurants });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/restaurants/:slug
 */
router.get('/:slug', async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug }).lean();
    if (!restaurant) {
      return res.status(404).json({ success: false, error: 'Restaurant not found' });
    }

    // Also fetch menu items
    const menuItems = await MenuItem.find({ restaurantId: restaurant._id, inStock: true })
      .sort({ category: 1, displayOrder: 1 })
      .lean();

    // Group by category
    const menuByCategory = {};
    menuItems.forEach((item) => {
      if (!menuByCategory[item.category]) menuByCategory[item.category] = [];
      menuByCategory[item.category].push(item);
    });

    res.json({
      success: true,
      data: { ...restaurant, menu: menuByCategory },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/restaurants/:slug/menu
 */
router.get('/:slug/menu', async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ slug: req.params.slug }).lean();
    if (!restaurant) {
      return res.status(404).json({ success: false, error: 'Restaurant not found' });
    }

    const { category, vegOnly } = req.query;
    const filter = { restaurantId: restaurant._id, inStock: true };
    if (category) filter.category = category;
    if (vegOnly === 'true') filter.isVeg = true;

    const items = await MenuItem.find(filter)
      .sort({ displayOrder: 1, name: 1 })
      .lean();

    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
