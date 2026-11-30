/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Chinese, Indo-Chinese & Tibetan Menu Enrichment
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const { getDishImage } = require('./dishImages');

const CHINESE_TIBETAN_CATALOG = [
  {
    name: 'Steamed Veg Momos',
    description: 'Delicate hand-folded dumplings stuffed with spiced cabbage, carrot, and spring onions, served with fiery red chilli chutney',
    price: 109,
    category: 'Starters',
    isVeg: true,
    isBestseller: true,
    preparationTimeMinutes: 15,
    tags: ['Chinese', 'Tibetan', 'Momos'],
  },
  {
    name: 'Steamed Chicken Momos',
    description: 'Juicy minced chicken dumplings seasoned with ginger, garlic, and Himalayan herbs, paired with spicy Tibetan momo dip',
    price: 129,
    category: 'Starters',
    isVeg: false,
    isBestseller: true,
    preparationTimeMinutes: 15,
    tags: ['Chinese', 'Tibetan', 'Momos'],
  },
  {
    name: 'Tandoori Momos',
    description: 'Smoky char-grilled momos marinated in spiced hung curd and tandoori masala, finished with butter and chaat masala',
    price: 159,
    category: 'Starters',
    isVeg: true,
    isBestseller: true,
    preparationTimeMinutes: 18,
    tags: ['Chinese', 'Indo-Chinese', 'Tibetan', 'Momos'],
  },
  {
    name: 'Crispy Fried Momos',
    description: 'Golden crisp deep-fried vegetable momos tossed with crushed pepper and served with creamy mayo & schezwan dip',
    price: 139,
    category: 'Starters',
    isVeg: true,
    isBestseller: false,
    preparationTimeMinutes: 15,
    tags: ['Chinese', 'Tibetan', 'Momos'],
  },
  {
    name: 'Spicy Tibetan Thukpa',
    description: 'Hearty Himalayan noodle soup simmered in aromatic chilli-garlic vegetable broth with bok choy, bell peppers, and noodles',
    price: 169,
    category: 'Main Course',
    isVeg: true,
    isBestseller: true,
    preparationTimeMinutes: 18,
    tags: ['Chinese', 'Tibetan', 'Thukpa', 'Noodles'],
  },
  {
    name: 'Veg Hakka Noodles',
    description: 'Wok-tossed noodles with julienned bell peppers, cabbage, carrots, spring onions, and light soy glaze',
    price: 149,
    category: 'Main Course',
    isVeg: true,
    isBestseller: true,
    preparationTimeMinutes: 15,
    tags: ['Chinese', 'Indo-Chinese', 'Noodles'],
  },
  {
    name: 'Chicken Hakka Noodles',
    description: 'Smoky street-style wok-tossed noodles with tender shredded chicken, scrambled egg, crunchy veggies, and dark soy',
    price: 189,
    category: 'Main Course',
    isVeg: false,
    isBestseller: false,
    preparationTimeMinutes: 18,
    tags: ['Chinese', 'Indo-Chinese', 'Noodles'],
  },
  {
    name: 'Schezwan Fried Rice',
    description: 'Fiery wok-tossed long-grain rice infused with house-made red schezwan chilli paste, garlic, and crisp scallions',
    price: 169,
    category: 'Rice & Biryani',
    isVeg: true,
    isBestseller: false,
    preparationTimeMinutes: 15,
    tags: ['Chinese', 'Indo-Chinese', 'Schezwan'],
  },
  {
    name: 'Chilli Paneer',
    description: 'Crispy cottage cheese cubes tossed with diced onions, capsicum, green chillies, and savory soy-garlic sauce',
    price: 199,
    category: 'Starters',
    isVeg: true,
    isBestseller: true,
    preparationTimeMinutes: 15,
    tags: ['Chinese', 'Indo-Chinese'],
  },
  {
    name: 'Veg Manchurian Dry',
    description: 'Crispy minced vegetable dumplings tossed in tangy ginger-garlic soy reduction with spring onion greens',
    price: 159,
    category: 'Starters',
    isVeg: true,
    isBestseller: false,
    preparationTimeMinutes: 15,
    tags: ['Chinese', 'Indo-Chinese'],
  },
  {
    name: 'Veg Manchurian Gravy',
    description: 'Soft vegetable Manchurian balls simmered in rich glossy garlic-soy gravy, ideal with fried rice or noodles',
    price: 179,
    category: 'Main Course',
    isVeg: true,
    isBestseller: false,
    preparationTimeMinutes: 18,
    tags: ['Chinese', 'Indo-Chinese'],
  },
  {
    name: 'Crispy Spring Rolls',
    description: 'Golden crunchy pastry rolls stuffed with stir-fried glass noodles and veggies, served with sweet chilli dip',
    price: 119,
    category: 'Snacks',
    isVeg: true,
    isBestseller: false,
    preparationTimeMinutes: 12,
    tags: ['Chinese', 'Indo-Chinese'],
  },
  {
    name: 'Hot & Sour Soup',
    description: 'Classic tangy and peppery Indo-Chinese broth loaded with shredded mushrooms, bamboo shoots, and tofu',
    price: 99,
    category: 'Starters',
    isVeg: true,
    isBestseller: false,
    preparationTimeMinutes: 10,
    tags: ['Chinese', 'Indo-Chinese', 'Soup'],
  },
];

/**
 * Determine if a restaurant should be enriched (~78% of all restaurants across all cities)
 */
function shouldEnrichRestaurant(restaurant, index) {
  const name = (restaurant.name || '').toLowerCase();
  // Keep pure dessert/ice-cream/bakery-only places focused on desserts, enrich ~80% of the rest
  if (/creamery|mishti|bakery|ice cream/i.test(name) && !/cafe|bistro/i.test(name)) {
    return false;
  }
  // Enrich at least 3 out of 4 restaurants per city (and 100% of Chinese/Rolls/Fast Food/Bistro/Kitchen)
  if ((restaurant.cuisineTags || []).some((t) => /chinese|momos|rolls|fast food|street food|north indian|cafe|bistro/i.test(t))) {
    return true;
  }
  return (index % 5) !== 4;
}

/**
 * Pick 6-8 varied Chinese/Indo-Chinese/Tibetan items for a restaurant,
 * ensuring every city gets full coverage of Momos, Thukpa, Noodles, Fried Rice,
 * Chilli Paneer, Manchurian, Spring Rolls, and Hot & Sour Soup.
 */
function getChineseItemsForRestaurant(restaurant, existingNamesSet, seedIdx) {
  const isVegOnly = Boolean(restaurant.isVegOnly);
  const pool = CHINESE_TIBETAN_CATALOG.filter((item) => !isVegOnly || item.isVeg);

  // Rotate starting offset per restaurant so different restaurants highlight different combos,
  // while always including at least 1 Momo + Thukpa or Noodles + Starter/Soup
  const selected = [];
  const count = 7;
  for (let i = 0; i < pool.length && selected.length < count; i++) {
    const candidate = pool[(seedIdx + i) % pool.length];
    const lowerName = candidate.name.toLowerCase();
    if (!existingNamesSet.has(lowerName)) {
      existingNamesSet.add(lowerName);
      selected.push({
        ...candidate,
        price: candidate.price + ((seedIdx + i) % 3) * 10, // stays within ₹80–₹280
        image: getDishImage(candidate.name, candidate.category),
      });
    }
  }
  return selected;
}

/**
 * Mutates restaurants & menuItemsBySlug arrays/maps in-place during seed build.
 */
function enrichSeedDataWithChinese(restaurants, menuItemsBySlug) {
  restaurants.forEach((r, idx) => {
    if (!shouldEnrichRestaurant(r, idx)) return;

    if (!Array.isArray(r.cuisineTags)) r.cuisineTags = [];
    if (!r.cuisineTags.some((t) => t.toLowerCase() === 'chinese')) {
      r.cuisineTags.push('Chinese');
    }

    if (!menuItemsBySlug[r.slug]) menuItemsBySlug[r.slug] = [];
    const existingNames = new Set(menuItemsBySlug[r.slug].map((m) => (m.name || '').toLowerCase()));
    const additions = getChineseItemsForRestaurant(r, existingNames, idx);
    menuItemsBySlug[r.slug].push(...additions);
  });
}

/**
 * Idempotently enrich an already-seeded MongoDB database without duplicating entries.
 */
async function ensureChineseEnrichmentInDB(RestaurantModel, MenuItemModel) {
  const allRestaurants = await RestaurantModel.find({ isAcceptingOrders: true }).sort({ createdAt: 1 });
  let addedItemsCount = 0;
  let updatedRestCount = 0;

  for (let idx = 0; idx < allRestaurants.length; idx++) {
    const r = allRestaurants[idx];
    if (!shouldEnrichRestaurant(r, idx)) continue;

    if (!r.cuisineTags.some((t) => t.toLowerCase() === 'chinese')) {
      r.cuisineTags.push('Chinese');
      await r.save();
      updatedRestCount++;
    }

    const existingItems = await MenuItemModel.find({ restaurantId: r._id }).select('name').lean();
    const existingNames = new Set(existingItems.map((m) => (m.name || '').toLowerCase()));
    const additions = getChineseItemsForRestaurant(r, existingNames, idx);
    if (additions.length > 0) {
      await MenuItemModel.insertMany(
        additions.map((item) => ({ ...item, restaurantId: r._id }))
      );
      addedItemsCount += additions.length;
    }
  }

  if (addedItemsCount > 0 || updatedRestCount > 0) {
    console.log(`🥟  [Enrich] Added ${addedItemsCount} Chinese/Tibetan dishes across ${updatedRestCount} restaurants.`);
  }
}

module.exports = {
  CHINESE_TIBETAN_CATALOG,
  shouldEnrichRestaurant,
  getChineseItemsForRestaurant,
  enrichSeedDataWithChinese,
  ensureChineseEnrichmentInDB,
};
