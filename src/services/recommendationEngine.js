/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — AI Food Recommendation & Budget Optimization Engine
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const STOP_WORDS = new Set([
  'i', 'me', 'my', 'want', 'need', 'looking', 'for', 'find', 'show', 'give', 'suggest',
  'recommend', 'some', 'something', 'good', 'best', 'top', 'nice', 'tasty', 'delicious',
  'food', 'dish', 'dishes', 'item', 'items', 'eat', 'order', 'have', 'get', 'under',
  'below', 'within', 'upto', 'up', 'to', 'less', 'than', 'max', 'budget', 'rs', 'inr',
  'rupees', 'rupee', 'price', 'around', 'about', 'only', 'pure', 'please', 'can', 'you',
  'in', 'at', 'on', 'with', 'and', 'or', 'a', 'an', 'the', 'of', 'from', 'between',
  'combo', 'combos', 'meal', 'meals', 'cheap', 'affordable', 'economical', 'pocket',
  'friendly', 'veg', 'vegetarian', 'non', 'nonveg', 'non-veg', 'reset', 'clear', 'all'
]);

const COMBO_TRIGGER_WORDS = [
  'combo', 'combos', 'meal', 'meals', 'thali', 'dinner', 'lunch', 'feast',
  'for 2', 'for two', 'couple', 'party', 'with drink', 'with dessert', 'full meal'
];

/**
 * Parse natural-language user query into structured constraints.
 */
function parseUserQuery(rawQuery = '', uiContext = {}) {
  const text = String(rawQuery || '').trim();
  const lower = text.toLowerCase();

  // Check reset intent
  const isReset = /^(reset|clear|show all|all items|remove filter|reset filter)$/i.test(lower);
  if (isReset) {
    return {
      raw: text,
      isReset: true,
      maxBudget: null,
      minBudget: 0,
      diet: uiContext.vegOnly ? 'veg' : 'any',
      keywords: [],
      wantsCombo: false,
    };
  }

  let minBudget = 0;
  let maxBudget = null;

  // 1. Range pattern: "200 to 400", "200-400", "between 150 and 350"
  const rangeMatch = lower.match(/(?:between\s+)?(?:₹|rs\.?|inr)?\s*(\d{2,4})\s*(?:-|to|and)\s*(?:₹|rs\.?|inr)?\s*(\d{2,4})/i);
  if (rangeMatch) {
    const a = parseInt(rangeMatch[1], 10);
    const b = parseInt(rangeMatch[2], 10);
    minBudget = Math.min(a, b);
    maxBudget = Math.max(a, b);
  } else {
    // 2. Explicit upper bound: "under 300", "below 250", "budget 400", "₹300", "300 rs"
    const upperMatch =
      lower.match(/(?:under|below|within|upto|up\s+to|less\s+than|max|budget|<=|<)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})/i) ||
      lower.match(/(?:₹|rs\.?|inr)\s*(\d{2,5})/i) ||
      lower.match(/(\d{2,5})\s*(?:₹|rs\.?|inr|rupees?)/i);

    if (upperMatch) {
      maxBudget = parseInt(upperMatch[1], 10);
    } else {
      // 3. Standalone number (e.g. "biryani 250" or "300")
      const numMatch = lower.match(/\b(\d{2,4})\b/);
      if (numMatch) {
        const val = parseInt(numMatch[1], 10);
        // Avoid treating "for 2" or "2 people" as ₹2 budget
        const isPortionCount = new RegExp(`(?:for|people|persons|pax)\\s+${val}|${val}\\s+(?:people|persons|pax|items)`).test(lower);
        if (!isPortionCount && val >= 40) {
          maxBudget = val;
        }
      }
    }
  }

  // Qualitative budget cue if no numeric budget was given
  if (maxBudget === null && /\b(cheap|budget|affordable|economical|pocket\s*friendly|value)\b/i.test(lower)) {
    maxBudget = 200;
  }

  // Dietary preference
  let diet = uiContext.vegOnly ? 'veg' : 'any';
  if (/\b(non[\s-]?veg|chicken|mutton|fish|prawn|prawns|egg|keema|lamb|meat)\b/i.test(lower)) {
    diet = 'nonveg';
  } else if (/\b(veg|pure\s+veg|vegetarian)\b/i.test(lower)) {
    diet = 'veg';
  }

  // Combo intent
  const wantsCombo = COMBO_TRIGGER_WORDS.some((w) => lower.includes(w)) || (maxBudget !== null && maxBudget >= 220);

  // Extract meaningful food keywords
  const cleanedForTokens = lower
    .replace(/(?:₹|rs\.?|inr)\s*\d+/g, ' ')
    .replace(/\b\d+\b/g, ' ')
    .replace(/[^a-z\s]/g, ' ');

  const keywords = cleanedForTokens
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  return {
    raw: text,
    isReset: false,
    minBudget,
    maxBudget,
    diet,
    keywords: Array.from(new Set(keywords)),
    wantsCombo,
  };
}

/**
 * Score an individual menu item against parsed constraints.
 */
function scoreMenuItem(item, restaurant, parsed) {
  if (!item || item.inStock === false) return { match: false, score: 0 };
  if (parsed.diet === 'veg' && !item.isVeg) return { match: false, score: 0 };
  if (parsed.diet === 'nonveg' && item.isVeg) return { match: false, score: 0 };

  const price = Number(item.price || 0);
  if (parsed.maxBudget !== null && price > parsed.maxBudget) {
    return { match: false, score: 0 };
  }
  if (parsed.minBudget > 0 && price < parsed.minBudget) {
    return { match: false, score: 0 };
  }

  const hayName = (item.name || '').toLowerCase();
  const hayDesc = (item.description || '').toLowerCase();
  const hayCat = (item.category || '').toLowerCase();
  const hayRest = (restaurant?.name || '').toLowerCase();
  const hayCuisines = (restaurant?.cuisineTags || []).join(' ').toLowerCase();

  let keywordScore = 0;
  if (parsed.keywords.length > 0) {
    let matchedCount = 0;
    for (const kw of parsed.keywords) {
      if (hayName.includes(kw)) {
        keywordScore += 45;
        matchedCount++;
      } else if (hayCat.includes(kw) || hayCuisines.includes(kw)) {
        keywordScore += 25;
        matchedCount++;
      } else if (hayDesc.includes(kw) || hayRest.includes(kw)) {
        keywordScore += 15;
        matchedCount++;
      }
    }
    if (matchedCount === 0) {
      return { match: false, score: 0 };
    }
  } else {
    keywordScore = 20;
  }

  // Quality & budget efficiency bonuses
  let score = keywordScore;
  if (item.isBestseller) score += 18;
  score += Math.round((restaurant?.rating || 4.0) * 6);

  if (parsed.maxBudget !== null && parsed.maxBudget > 0) {
    // Reward items that use 45%–95% of budget nicely (good meal value rather than just a ₹30 soda)
    const ratio = price / parsed.maxBudget;
    if (ratio >= 0.45 && ratio <= 0.95) score += 15;
    else if (ratio < 0.45 && !['beverages', 'desserts', 'sides'].includes(hayCat)) score += 8;
  }

  // Fit label
  let fitLabel = 'Budget Fit';
  if (item.isBestseller && keywordScore >= 40) fitLabel = 'Top AI Pick';
  else if (parsed.maxBudget !== null) fitLabel = `Fits ₹${parsed.maxBudget}`;
  else if (item.isBestseller) fitLabel = 'Bestseller Match';

  return { match: true, score, fitLabel };
}

/**
 * Build optimal 2-item or 3-item combos per restaurant within maxBudget.
 */
function buildOptimalCombos(restaurantsMap, itemsByRestaurant, parsed) {
  const maxB = parsed.maxBudget;
  if (maxB !== null && maxB < 100) return [];

  const effectiveMax = maxB !== null ? maxB : 500;
  const combos = [];

  for (const [restId, items] of Object.entries(itemsByRestaurant)) {
    const rest = restaurantsMap.get(restId);
    if (!rest) continue;

    // Filter items by diet first
    const eligible = items.filter((it) => {
      if (it.inStock === false) return false;
      if (parsed.diet === 'veg' && !it.isVeg) return false;
      if (parsed.diet === 'nonveg' && it.isVeg) return false;
      return it.price <= effectiveMax;
    });
    if (eligible.length < 2) continue;

    // Group into mains/starters vs drinks/desserts/sides
    const mains = eligible.filter((i) =>
      ['Main Course', 'Rice & Biryani', 'Recommended', 'Combos', 'Starters'].includes(i.category)
    );
    const extras = eligible.filter((i) =>
      ['Beverages', 'Desserts', 'Sides', 'Breads', 'Snacks'].includes(i.category)
    );

    const primaryPool = mains.length > 0 ? mains : eligible;
    const secondaryPool = extras.length > 0 ? extras : eligible;

    let bestCombo = null;
    let bestComboScore = -1;

    for (const main of primaryPool.slice(0, 12)) {
      for (const extra of secondaryPool.slice(0, 12)) {
        if (String(main._id) === String(extra._id)) continue;
        const total = main.price + extra.price;
        if (total > effectiveMax || total < parsed.minBudget) continue;

        // Check keyword match if keywords were provided
        const combinedText = `${main.name} ${main.category} ${extra.name} ${extra.category} ${(rest.cuisineTags || []).join(' ')}`.toLowerCase();
        if (parsed.keywords.length > 0) {
          const hits = parsed.keywords.filter((kw) => combinedText.includes(kw)).length;
          if (hits === 0) continue;
        }

        // Prefer combos that get close to budget without going over, plus bestseller & rating bonus
        const utilization = total / effectiveMax;
        const comboScore =
          utilization * 50 +
          (main.isBestseller ? 15 : 0) +
          (extra.isBestseller ? 10 : 0) +
          (rest.rating || 4.0) * 6 +
          (main.category !== extra.category ? 15 : 0);

        if (comboScore > bestComboScore) {
          bestComboScore = comboScore;
          bestCombo = {
            title: `${rest.name} Value Combo`,
            restaurantId: String(rest._id),
            restaurantName: rest.name,
            restaurantSlug: rest.slug,
            restaurantRating: rest.rating,
            deliveryTimeMinutes: rest.deliveryTimeMinutes,
            totalPrice: total,
            budgetRemaining: maxB !== null ? Math.max(0, maxB - total) : null,
            score: Math.round(comboScore),
            items: [main, extra].map((it) => ({
              _id: String(it._id),
              name: it.name,
              price: it.price,
              isVeg: it.isVeg,
              category: it.category,
              image: it.image || '',
            })),
          };
        }
      }
    }

    if (bestCombo) combos.push(bestCombo);
  }

  combos.sort((a, b) => b.score - a.score);
  return combos.slice(0, 4);
}

/**
 * Main recommendation runner.
 */
function generateRecommendations({ query, restaurants = [], menuItems = [], city = '', vegOnly = false, currentRestaurantSlug = '', userContext = null }) {
  const lowerQuery = String(query || '').toLowerCase();
  const wantsFavorites = /\b(reorder|favorite|favorites|favourite|favourites|past\s+order|usual|ordered\s+before)\b/i.test(lowerQuery);
  const wantsProtein = /\b(high[\s-]?protein|protein|gym|fit|healthy)\b/i.test(lowerQuery);

  const parsed = parseUserQuery(query, { vegOnly });
  if (wantsProtein) {
    const proteinTerms = ['paneer', 'tikka', 'chicken', 'dal', 'kebab', 'tandoori', 'egg', 'grilled', 'protein'];
    parsed.keywords = Array.from(new Set([...parsed.keywords.filter((k) => !['high', 'protein', 'meals', 'meal'].includes(k)), ...proteinTerms]));
  }
  if (wantsFavorites) {
    parsed.keywords = [];
  }
  if (!parsed.isReset && parsed.diet === 'any' && userContext?.dietaryPreference && userContext.dietaryPreference !== 'any') {
    parsed.diet = userContext.dietaryPreference;
  }

  if (parsed.isReset) {
    return {
      success: true,
      reply: 'All AI budget and food filters have been reset. Showing the full KhaanaHub menu!',
      parsed,
      combos: [],
      recommendedItems: [],
      matchingRestaurantSlugs: [],
      restaurantScores: {},
      matchingItemIds: [],
    };
  }

  // Filter restaurants by city if specified
  const cityFiltered = restaurants.filter((r) => {
    if (!r.isAcceptingOrders && r.isAcceptingOrders !== undefined) return false;
    if (city && city !== 'All India' && city !== 'all') {
      return (r.city || '').toLowerCase() === city.toLowerCase();
    }
    return true;
  });

  const activeRestaurants = cityFiltered.length > 0 ? cityFiltered : restaurants;
  const restaurantsMap = new Map(activeRestaurants.map((r) => [String(r._id), r]));

  const itemsByRestaurant = {};
  const matchedItems = [];
  const restaurantAgg = {};

  const favDishSet = new Set((userContext?.favoriteDishNames || []).map((n) => String(n).toLowerCase()));
  const favCuisineSet = new Set((userContext?.favoriteCuisines || []).map((c) => String(c).toLowerCase()));

  for (const item of menuItems) {
    const restId = String(item.restaurantId);
    const rest = restaurantsMap.get(restId);
    if (!rest) continue;

    if (!itemsByRestaurant[restId]) itemsByRestaurant[restId] = [];
    itemsByRestaurant[restId].push(item);

    const { match, score, fitLabel } = scoreMenuItem(item, rest, parsed);
    const itemNameLower = String(item.name || '').toLowerCase();
    const isFavDish = favDishSet.has(itemNameLower);
    const isFavCuisine = (rest.cuisineTags || []).some((t) => favCuisineSet.has(String(t).toLowerCase()));

    if (wantsFavorites && favDishSet.size > 0 && !isFavDish) continue;

    if (match) {
      // Boost items from currently viewed restaurant & personalized order history
      const isCurrentRest = currentRestaurantSlug && rest.slug === currentRestaurantSlug;
      const personalBoost = (isFavDish ? 28 : 0) + (isFavCuisine ? 10 : 0);
      const finalScore = score + (isCurrentRest ? 12 : 0) + personalBoost;
      const finalFitLabel = isFavDish ? '⭐ Past Favorite' : (isFavCuisine ? `❤️ Your Taste • ${fitLabel}` : fitLabel);

      matchedItems.push({
        _id: String(item._id),
        name: item.name,
        description: item.description || '',
        price: item.price,
        category: item.category,
        isVeg: item.isVeg,
        isBestseller: Boolean(item.isBestseller),
        image: item.image || '',
        restaurantId: restId,
        restaurantName: rest.name,
        restaurantSlug: rest.slug,
        restaurantRating: rest.rating,
        score: finalScore,
        fitLabel: finalFitLabel,
      });

      if (!restaurantAgg[rest.slug]) {
        restaurantAgg[rest.slug] = {
          slug: rest.slug,
          name: rest.name,
          score: 0,
          matchCount: 0,
          minPrice: item.price,
          bestDish: item.name,
          bestDishPrice: item.price,
          bestDishScore: -1,
        };
      }
      const agg = restaurantAgg[rest.slug];
      agg.matchCount += 1;
      agg.minPrice = Math.min(agg.minPrice, item.price);
      agg.score = Math.max(agg.score, score) + 4;
      if (score > agg.bestDishScore) {
        agg.bestDishScore = score;
        agg.bestDish = item.name;
        agg.bestDishPrice = item.price;
      }
    }
  }

  matchedItems.sort((a, b) => b.score - a.score || a.price - b.price);

  const combos = parsed.wantsCombo
    ? buildOptimalCombos(restaurantsMap, itemsByRestaurant, parsed)
    : [];

  const rankedRestaurants = Object.values(restaurantAgg).sort((a, b) => b.score - a.score || b.matchCount - a.matchCount);
  const matchingRestaurantSlugs = rankedRestaurants.map((r) => r.slug);
  const matchingItemIds = matchedItems.map((i) => i._id);

  // Build friendly conversational reply
  let reply = '';
  const scope = city && city !== 'All India' ? `in ${city}` : 'across KhaanaHub';
  const greetingPrefix = userContext?.customerName ? `${userContext.customerName.split(' ')[0]}, ` : '';
  if (wantsFavorites && favDishSet.size === 0) {
    reply = `${greetingPrefix}you haven't placed any orders yet, so here are top-rated picks ${scope} to start your favorites list!`;
  } else if (matchedItems.length === 0 && combos.length === 0) {
    reply = `${greetingPrefix}I couldn't find exact matches ${scope}${parsed.maxBudget ? ` under ₹${parsed.maxBudget}` : ''}. Try increasing your budget slightly or searching another dish!`;
  } else {
    const parts = [];
    if (parsed.diet === 'veg') parts.push('Pure Veg');
    else if (parsed.diet === 'nonveg') parts.push('Non-Veg');
    if (wantsFavorites) parts.push('your past favorites');
    else if (wantsProtein) parts.push('high-protein options');
    else if (parsed.keywords.length > 0) parts.push(parsed.keywords.join(' '));
    const label = parts.length > 0 ? parts.join(' ') : 'dishes';
    const budgetText = parsed.maxBudget ? ` under ₹${parsed.maxBudget}` : '';

    reply = `${greetingPrefix}found **${matchedItems.length} ${label}**${budgetText} across **${matchingRestaurantSlugs.length} restaurants** ${scope}!`;
    if (combos.length > 0) {
      reply += ` I also built **${combos.length} value meal combo${combos.length > 1 ? 's' : ''}** you can add in one click, and highlighted matching items on the page.`;
    } else {
      reply += ` The main page has been synced and highlighted with your best budget fits.`;
    }
  }

  return {
    success: true,
    reply,
    parsed,
    combos,
    recommendedItems: matchedItems.slice(0, 8),
    matchingRestaurantSlugs,
    restaurantScores: restaurantAgg,
    matchingItemIds,
  };
}

module.exports = {
  parseUserQuery,
  generateRecommendations,
};
