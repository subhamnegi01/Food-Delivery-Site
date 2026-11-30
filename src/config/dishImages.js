/**
 * KhaanaHub — Dish Image Resolver
 * Matches dish names directly to local culinary photographs in /public/images/dishes/
 */

const fs = require('fs');
const path = require('path');

const DISHES_DIR = path.join(__dirname, '..', '..', 'public', 'images', 'dishes');

function slugifyDishName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

let availableSlugs = new Set();
try {
  availableSlugs = new Set(
    fs.readdirSync(DISHES_DIR)
      .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
      .map((f) => f.replace(/\.(jpe?g|png|webp)$/i, ''))
  );
} catch (_) {
  availableSlugs = new Set();
}

const KEYWORD_FALLBACKS = [
  [/mutton.*biryani|biryani.*mutton/i, 'mutton-biryani'],
  [/paneer.*biryani|veg.*biryani/i, 'paneer-tikka-biryani'],
  [/biryani/i, 'hyderabadi-chicken-dum-biryani'],
  [/chicken.*tikka.*roll|bhuna.*roll|rumali.*roll/i, 'chicken-tikka-roll'],
  [/paneer.*roll/i, 'paneer-tikka-roll'],
  [/egg.*roll/i, 'egg-double-roll'],
  [/aloo.*roll|veg.*roll|roll/i, 'aloo-tikki-roll'],
  [/bbq.*pizza|chicken.*pizza/i, 'chicken-bbq-pizza'],
  [/margherita/i, 'wood-fired-margherita-pizza'],
  [/pizza/i, 'farmhouse-pizza'],
  [/paneer.*burger|veg.*burger/i, 'paneer-crunch-burger'],
  [/burger/i, 'classic-smash-burger'],
  [/butter chicken/i, 'butter-chicken'],
  [/dal makhani/i, 'dal-makhani'],
  [/paneer butter|kadai paneer/i, 'paneer-butter-masala'],
  [/paneer tikka/i, 'paneer-tikka'],
  [/chilli paneer/i, 'chilli-paneer'],
  [/chole|kulcha/i, 'chole-bhature'],
  [/dosa/i, 'special-masala-dosa'],
  [/idli/i, 'malli-poo-idli'],
  [/vada/i, 'medhu-vada'],
  [/naan/i, 'garlic-naan'],
  [/paratha/i, 'ulte-tawe-ka-paratha'],
  [/seekh|kebab|galouti|galawati/i, 'mutton-seekh-kebab'],
  [/thukpa/i, 'spicy-tibetan-thukpa'],
  [/noodles|chow/i, 'veg-hakka-noodles'],
  [/schezwan.*rice/i, 'schezwan-fried-rice'],
  [/fried rice/i, 'chicken-fried-rice'],
  [/veg.*manchurian/i, 'veg-manchurian'],
  [/manchurian/i, 'chicken-manchurian'],
  [/spring roll/i, 'veg-spring-rolls'],
  [/tandoori.*momo/i, 'tandoori-momos'],
  [/fried.*momo/i, 'crispy-fried-momos'],
  [/chicken.*momo/i, 'steamed-chicken-momos'],
  [/veg.*momo|steamed.*momo/i, 'steamed-veg-momos'],
  [/dim sum|momo/i, 'dim-sum-basket'],
  [/soup/i, 'veg-manchow-soup'],
  [/gulab jamun/i, 'gulab-jamun'],
  [/ras malai|rasmalai/i, 'ras-malai'],
  [/tiramisu/i, 'classic-tiramisu'],
  [/brownie/i, 'belgian-chocolate-brownie'],
  [/lava cake|fudge cake|mousse cake|jar cake|cake/i, 'chocolate-lava-cake'],
  [/cheesecake/i, 'cheesecake-slice-blueberry'],
  [/cold coffee/i, 'cold-coffee'],
  [/chaas|buttermilk/i, 'masala-chaas'],
  [/mango lassi/i, 'mango-lassi'],
  [/lassi/i, 'lassi-patiala'],
  [/chai|tea/i, 'irani-chai'],
  [/coffee|latte|frappe/i, 'cold-coffee'],
  [/oreo/i, 'oreo-shake'],
  [/shake/i, 'nutella-shake'],
  [/mojito/i, 'virgin-mojito'],
  [/lime soda/i, 'fresh-lime-soda'],
  [/prawn/i, 'prawns-roast'],
  [/fish/i, 'kerala-fish-curry'],
  [/thali/i, 'royal-rajasthani-thali'],
  [/pasta/i, 'mediterranean-roast-veg-pasta'],
  [/sandwich/i, 'infantaria-club-sandwich'],
  [/fries/i, 'loaded-fries'],
  [/chaat/i, 'papdi-chaat-delux'],
];

function getDishImage(name, category = '') {
  const slug = slugifyDishName(name);
  if (slug && availableSlugs.has(slug)) {
    return `/images/dishes/${slug}.jpg`;
  }
  const text = `${name || ''} ${category || ''}`;
  for (const [regex, targetSlug] of KEYWORD_FALLBACKS) {
    if (regex.test(text) && availableSlugs.has(targetSlug)) {
      return `/images/dishes/${targetSlug}.jpg`;
    }
  }
  if (/Dessert/i.test(category)) return '/images/dishes/gulab-jamun.jpg';
  if (/Beverage/i.test(category)) return '/images/dishes/cold-coffee.jpg';
  if (/Bread/i.test(category)) return '/images/dishes/garlic-naan.jpg';
  if (/Starter/i.test(category)) return '/images/dishes/paneer-tikka.jpg';
  return '/images/dishes/hyderabadi-chicken-dum-biryani.jpg';
}

module.exports = {
  slugifyDishName,
  availableSlugs,
  getDishImage,
};

