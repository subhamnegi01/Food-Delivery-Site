/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Expanded Pan-India Dataset (Top 8 Premier Cities + All 53 Cities)
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const { getDishImage } = require('./dishImages');

const RESTAURANT_COVERS = [
  '/images/restaurants/01-garden-bistro.jpg',
  '/images/restaurants/02-rooftop-dining.jpg',
  '/images/restaurants/03-modern-family-dining.jpg',
  '/images/restaurants/04-urban-terrace.jpg',
  '/images/restaurants/05-asian-lantern-restaurant.jpg',
  '/images/restaurants/06-sunset-rooftop.jpg',
  '/images/restaurants/07-green-botanical-cafe.jpg',
  '/images/restaurants/08-modern-cafe.jpg',
  '/images/restaurants/09-woodland-dining.jpg',
  '/images/restaurants/10-contemporary-bistro.jpg',
  '/images/restaurants/11-hotel-fine-dining.jpg',
  '/images/restaurants/12-royal-mughlai-dining.jpg',
  '/images/restaurants/13-italian-brick-bistro.jpg',
  '/images/restaurants/14-cozy-cafe.jpg',
  '/images/restaurants/15-elegant-dining.jpg',
  '/images/restaurants/16-indian-boho-restaurant.jpg',
  '/images/restaurants/17-pizza-house-interior.jpg',
  '/images/restaurants/18-sushi-restaurant.jpg',
  '/images/restaurants/19-skyline-lounge.jpg',
  '/images/restaurants/20-garden-restaurant.jpg',
];

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ─── Top 8 Famous Cities — 6 Additional Diverse Restaurants Each (Total 9/city) ───
const TOP_8_EXPANSION = {
  'Delhi NCR': [
    { name: 'Karim\'s Mughlai Heritage', cuisines: ['Mughlai', 'Biryani', 'North Indian'], cost: 650, rating: 4.6, time: '25-35', veg: false, promo: true, area: 'Jama Masjid, Old Delhi' },
    { name: 'Haldiram\'s Chaat & Thali', cuisines: ['North Indian', 'Street Food', 'Desserts'], cost: 350, rating: 4.4, time: '20-30', veg: true, promo: true, area: 'Chandni Chowk, Delhi' },
    { name: 'Saravana Bhavan CP', cuisines: ['South Indian', 'Beverages'], cost: 400, rating: 4.5, time: '20-30', veg: true, promo: false, area: 'Connaught Place, New Delhi' },
    { name: 'Big Chill Creamery & Bistro', cuisines: ['Italian', 'Pizza', 'Desserts'], cost: 900, rating: 4.7, time: '30-40', veg: false, promo: false, area: 'Khan Market, New Delhi' },
    { name: 'Sagar Ratna Express', cuisines: ['South Indian', 'North Indian'], cost: 380, rating: 4.2, time: '25-35', veg: true, promo: true, area: 'Defence Colony, Delhi' },
    { name: 'Wok in the Clouds', cuisines: ['Chinese', 'Fast Food', 'Momos'], cost: 550, rating: 4.3, time: '25-35', veg: false, promo: false, area: 'Rajouri Garden, New Delhi' },
  ],
  'Mumbai': [
    { name: 'Britannia & Co. Parsi Kitchen', cuisines: ['Mughlai', 'Biryani', 'North Indian'], cost: 750, rating: 4.7, time: '30-40', veg: false, promo: false, area: 'Ballard Estate, Fort' },
    { name: 'Ashok Vada Pav & Chaat', cuisines: ['Street Food', 'Fast Food', 'Snacks'], cost: 180, rating: 4.6, time: '15-25', veg: true, promo: true, area: 'Dadar West, Mumbai' },
    { name: 'Gajalee Coastal Kitchen', cuisines: ['Seafood', 'South Indian', 'Coastal'], cost: 850, rating: 4.5, time: '30-40', veg: false, promo: false, area: 'Vile Parle East, Mumbai' },
    { name: 'Bademiya Kebab Corner', cuisines: ['Mughlai', 'Rolls', 'North Indian'], cost: 500, rating: 4.3, time: '20-30', veg: false, promo: true, area: 'Colaba Causeway, Mumbai' },
    { name: 'Leopold Cafe & Bistro', cuisines: ['Italian', 'Burgers', 'Beverages'], cost: 700, rating: 4.4, time: '25-35', veg: false, promo: false, area: 'Colaba, Mumbai' },
    { name: 'Kailash Parbat Pure Veg', cuisines: ['North Indian', 'Chaat', 'Desserts'], cost: 420, rating: 4.3, time: '20-30', veg: true, promo: true, area: 'Andheri West, Mumbai' },
  ],
  'Bengaluru': [
    { name: 'MTR Heritage Tiffins', cuisines: ['South Indian', 'Beverages', 'Desserts'], cost: 300, rating: 4.8, time: '20-30', veg: true, promo: false, area: 'Lalbagh Road, Bengaluru' },
    { name: 'Truffles Craft Burgers', cuisines: ['Burgers', 'Fast Food', 'Desserts'], cost: 550, rating: 4.7, time: '25-35', veg: false, promo: true, area: 'Koramangala 4th Block' },
    { name: 'Vidyarthi Bhavan Classics', cuisines: ['South Indian', 'Beverages'], cost: 220, rating: 4.8, time: '15-25', veg: true, promo: false, area: 'Basavanagudi, Bengaluru' },
    { name: 'Meghana Foods Biryani', cuisines: ['Biryani', 'Andhra', 'South Indian'], cost: 550, rating: 4.6, time: '25-35', veg: false, promo: true, area: 'Indiranagar 100ft Road' },
    { name: 'Chianti Wood-Fired Pizza', cuisines: ['Pizza', 'Italian', 'Desserts'], cost: 850, rating: 4.5, time: '30-40', veg: false, promo: false, area: 'MG Road, Bengaluru' },
    { name: 'Nagarjuna Spice House', cuisines: ['South Indian', 'Biryani'], cost: 600, rating: 4.5, time: '25-35', veg: false, promo: true, area: 'Residency Road, Bengaluru' },
  ],
  'Hyderabad': [
    { name: 'Paradise Royal Biryani', cuisines: ['Biryani', 'Mughlai', 'North Indian'], cost: 600, rating: 4.5, time: '25-35', veg: false, promo: true, area: 'Secunderabad, Hyderabad' },
    { name: 'Bawarchi Nizami Kitchen', cuisines: ['Biryani', 'Mughlai', 'Kebabs'], cost: 500, rating: 4.6, time: '25-35', veg: false, promo: true, area: 'RTC Cross Roads, Hyderabad' },
    { name: 'Chutneys Pure Veg', cuisines: ['South Indian', 'Beverages'], cost: 380, rating: 4.5, time: '20-30', veg: true, promo: false, area: 'Banjara Hills, Hyderabad' },
    { name: 'Nimrah Irani Chai & Bakery', cuisines: ['Beverages', 'Desserts', 'Snacks'], cost: 160, rating: 4.7, time: '15-25', veg: true, promo: true, area: 'Charminar, Hyderabad' },
    { name: 'Pista House Haleem & Grill', cuisines: ['Mughlai', 'Biryani', 'Desserts'], cost: 480, rating: 4.4, time: '25-35', veg: false, promo: false, area: 'Tolichowki, Hyderabad' },
    { name: 'Over The Moon Wok & Grill', cuisines: ['Chinese', 'Italian', 'Pizza'], cost: 750, rating: 4.3, time: '30-40', veg: false, promo: false, area: 'Jubilee Hills, Hyderabad' },
  ],
  'Kolkata': [
    { name: 'Arsalan Royal Biryani', cuisines: ['Biryani', 'Mughlai', 'Rolls'], cost: 550, rating: 4.7, time: '25-35', veg: false, promo: true, area: 'Park Circus, Kolkata' },
    { name: 'Kusum Kathi Rolls', cuisines: ['Rolls', 'Fast Food', 'Street Food'], cost: 220, rating: 4.6, time: '15-25', veg: false, promo: true, area: 'Park Street, Kolkata' },
    { name: 'Flurys Heritage Bakery', cuisines: ['Desserts', 'Beverages', 'Fast Food'], cost: 650, rating: 4.6, time: '25-35', veg: true, promo: false, area: 'Park Street, Kolkata' },
    { name: '6 Ballygunge Place', cuisines: ['Bengali', 'Seafood', 'Biryani'], cost: 800, rating: 4.5, time: '30-40', veg: false, promo: false, area: 'Ballygunge, Kolkata' },
    { name: 'Balaram Mullick Mishti', cuisines: ['Desserts', 'Sweets'], cost: 200, rating: 4.7, time: '15-25', veg: true, promo: true, area: 'Bhawanipur, Kolkata' },
    { name: 'Tung Fong Tangra Wok', cuisines: ['Chinese', 'Momos'], cost: 500, rating: 4.4, time: '25-35', veg: false, promo: false, area: 'Tangra Chinatown, Kolkata' },
  ],
  'Chennai': [
    { name: 'Dindigul Thalappakatti', cuisines: ['Biryani', 'South Indian'], cost: 550, rating: 4.6, time: '25-35', veg: false, promo: true, area: 'T. Nagar, Chennai' },
    { name: 'Sangeetha Veg Restaurant', cuisines: ['South Indian', 'Beverages'], cost: 320, rating: 4.5, time: '20-30', veg: true, promo: true, area: 'Adyar, Chennai' },
    { name: 'Anjappar Chettinad Mess', cuisines: ['South Indian', 'Biryani', 'Seafood'], cost: 520, rating: 4.4, time: '25-35', veg: false, promo: false, area: 'Anna Nagar, Chennai' },
    { name: 'Ratna Cafe Heritage', cuisines: ['South Indian', 'Beverages'], cost: 260, rating: 4.6, time: '15-25', veg: true, promo: false, area: 'Triplicane, Chennai' },
    { name: 'Amadora Gourmet Creamery', cuisines: ['Desserts', 'Beverages'], cost: 450, rating: 4.7, time: '20-30', veg: true, promo: false, area: 'Nungambakkam, Chennai' },
    { name: 'Kaidi Kitchen Veg Bistro', cuisines: ['North Indian', 'Italian', 'Pizza'], cost: 650, rating: 4.3, time: '30-40', veg: true, promo: true, area: 'Mylapore, Chennai' },
  ],
  'Pune': [
    { name: 'Vaishali Heritage South', cuisines: ['South Indian', 'Beverages', 'Snacks'], cost: 300, rating: 4.7, time: '20-30', veg: true, promo: false, area: 'FC Road, Pune' },
    { name: 'Goodluck Irani Cafe', cuisines: ['Rolls', 'Beverages', 'Fast Food'], cost: 350, rating: 4.5, time: '20-30', veg: false, promo: true, area: 'Deccan Gymkhana, Pune' },
    { name: 'Bedekar Misal House', cuisines: ['Street Food', 'Maharashtrian'], cost: 180, rating: 4.6, time: '15-25', veg: true, promo: true, area: 'Narayan Peth, Pune' },
    { name: 'Kayani Bakery & Treats', cuisines: ['Desserts', 'Bakery'], cost: 240, rating: 4.8, time: '20-30', veg: true, promo: false, area: 'Camp MG Road, Pune' },
    { name: 'Burger Barn Koregaon', cuisines: ['Burgers', 'Fast Food', 'Beverages'], cost: 450, rating: 4.3, time: '20-30', veg: false, promo: true, area: 'Koregaon Park, Pune' },
    { name: 'SP\'s Biryani House', cuisines: ['Biryani', 'North Indian'], cost: 500, rating: 4.4, time: '25-35', veg: false, promo: false, area: 'Sadashiv Peth, Pune' },
  ],
  'Jaipur': [
    { name: 'Laxmi Mishthan Bhandar', cuisines: ['Rajasthani', 'North Indian', 'Desserts'], cost: 500, rating: 4.6, time: '25-35', veg: true, promo: true, area: 'Johari Bazar, Jaipur' },
    { name: 'Rawat Mishthan Kachori', cuisines: ['Street Food', 'Desserts', 'Snacks'], cost: 220, rating: 4.7, time: '15-25', veg: true, promo: true, area: 'Station Road, Jaipur' },
    { name: 'Handi Mughlai Courtyard', cuisines: ['North Indian', 'Mughlai', 'Biryani'], cost: 700, rating: 4.5, time: '30-40', veg: false, promo: false, area: 'MI Road, Jaipur' },
    { name: 'Tapri Central Rooftop', cuisines: ['Beverages', 'Fast Food', 'Snacks'], cost: 420, rating: 4.7, time: '20-30', veg: true, promo: false, area: 'C-Scheme, Jaipur' },
    { name: 'Spice Court Haveli', cuisines: ['Rajasthani', 'Mughlai', 'North Indian'], cost: 750, rating: 4.4, time: '30-40', veg: false, promo: false, area: 'Civil Lines, Jaipur' },
    { name: 'Napoli Wood-Fired Jaipur', cuisines: ['Pizza', 'Italian', 'Desserts'], cost: 600, rating: 4.3, time: '25-35', veg: true, promo: true, area: 'Vaishali Nagar, Jaipur' },
  ],
};

// ─── Reusable Authentic Dish Templates by Cuisine ───────────────────────────────
const DISH_TEMPLATES = {
  Biryani: [
    { name: 'Hyderabadi Chicken Dum Biryani', description: 'Slow-cooked basmati rice layered with spiced chicken, saffron, and caramelized onions', price: 279, category: 'Rice & Biryani', isVeg: false, isBestseller: true },
    { name: 'Paneer Tikka Biryani', description: 'Smoky tandoori paneer cubes tossed in fragrant saffron biryani rice with raita', price: 249, category: 'Rice & Biryani', isVeg: true, isBestseller: true },
    { name: 'Mutton Biryani', description: 'Tender slow-braised mutton cooked on dum with long-grain basmati and whole spices', price: 349, category: 'Rice & Biryani', isVeg: false },
    { name: 'Veg Biryani', description: 'Garden vegetables and paneer simmered in aromatic potli masala and aged basmati', price: 199, category: 'Rice & Biryani', isVeg: true },
    { name: 'Mutton Seekh Kebab', description: 'Charcoal-grilled minced lamb skewers served with mint-coriander chutney', price: 249, category: 'Starters', isVeg: false },
    { name: 'Masala Chaas', description: 'Chilled spiced buttermilk tempered with roasted cumin and fresh curry leaves', price: 59, category: 'Beverages', isVeg: true },
    { name: 'Gulab Jamun (2 pcs)', description: 'Warm khoya dumplings soaked in rose and green cardamom syrup', price: 89, category: 'Desserts', isVeg: true },
  ],
  'North Indian': [
    { name: 'Butter Chicken', description: 'Char-grilled chicken tikka simmered in rich velvety tomato-butter makhani gravy', price: 329, category: 'Main Course', isVeg: false, isBestseller: true },
    { name: 'Dal Makhani', description: '24-hour slow-simmered black urad lentils finished with white butter and cream', price: 239, category: 'Main Course', isVeg: true, isBestseller: true },
    { name: 'Paneer Butter Masala', description: 'Soft cottage cheese cubes in mildly spiced cashew-tomato gravy', price: 269, category: 'Main Course', isVeg: true },
    { name: 'Paneer Tikka', description: 'Tandoor-roasted marinated paneer with bell peppers and pickled onions', price: 229, category: 'Starters', isVeg: true },
    { name: 'Garlic Naan', description: 'Crisp clay-oven flatbread brushed with roasted garlic and melted butter', price: 69, category: 'Breads', isVeg: true },
    { name: 'Chole Bhature', description: 'Punjabi spiced chickpea curry served with two fluffy golden bhaturas', price: 169, category: 'Main Course', isVeg: true },
    { name: 'Ras Malai', description: 'Soft cottage cheese patties soaked in chilled saffron-pistachio milk', price: 109, category: 'Desserts', isVeg: true },
  ],
  'South Indian': [
    { name: 'Special Masala Dosa', description: 'Crisp golden fermented crepe stuffed with spiced potato-onion masala and chutneys', price: 139, category: 'Main Course', isVeg: true, isBestseller: true },
    { name: 'Malli Poo Idli', description: 'Steamed pillowy jasmine-soft idlis served with sambar and trio of chutneys', price: 99, category: 'Starters', isVeg: true, isBestseller: true },
    { name: 'Medhu Vada', description: 'Crispy golden lentil doughnuts with peppercorn crunch and coconut chutney', price: 89, category: 'Starters', isVeg: true },
    { name: 'Chicken Chettinad Roast', description: 'Fiery Tamil Nadu style roasted chicken tossed in freshly ground pepper and fennel', price: 289, category: 'Main Course', isVeg: false },
    { name: 'Kerala Fish Curry', description: 'Tangy coconut milk fish curry tempered with kudampuli and curry leaves', price: 319, category: 'Main Course', isVeg: false },
    { name: 'Filter Coffee', description: 'Authentic South Indian brass-davara frothy filter kaapi', price: 69, category: 'Beverages', isVeg: true },
  ],
  Pizza: [
    { name: 'Wood-Fired Margherita Pizza', description: 'San Marzano tomato sauce, fresh buffalo mozzarella, and sweet basil leaves', price: 279, category: 'Main Course', isVeg: true, isBestseller: true },
    { name: 'Farmhouse Pizza (Medium)', description: 'Loaded with crisp capsicum, red paprika, sweet corn, mushrooms, and mozzarella', price: 329, category: 'Main Course', isVeg: true, isBestseller: true },
    { name: 'Chicken BBQ Pizza', description: 'Smoky barbecue chicken chunks, red onions, jalapeños, and aged cheddar', price: 369, category: 'Main Course', isVeg: false },
    { name: 'Mediterranean Roast Veg Pasta', description: 'Penne tossed in creamy herb-garlic marinara with olives and roasted veggies', price: 249, category: 'Main Course', isVeg: true },
    { name: 'Loaded Fries', description: 'Crispy skin-on fries drizzled with molten cheese sauce andperi-peri dust', price: 149, category: 'Starters', isVeg: true },
    { name: 'Virgin Mojito', description: 'Refreshing mint, zesty lime, and sparkling soda cooler', price: 119, category: 'Beverages', isVeg: true },
  ],
  Burgers: [
    { name: 'Classic Smash Burger', description: 'Juicy double seared patty with melted cheddar, caramelized onions, and house sauce', price: 219, category: 'Main Course', isVeg: false, isBestseller: true },
    { name: 'Paneer Crunch Burger', description: 'Crispy spiced paneer fillet with chipotle mayo and crunchy iceberg lettuce', price: 179, category: 'Main Course', isVeg: true, isBestseller: true },
    { name: 'Loaded Fries', description: 'Golden fries topped with tangy cheese drizzle, herbs, and jalapeños', price: 139, category: 'Starters', isVeg: true },
    { name: 'Oreo Shake', description: 'Thick Belgian vanilla ice cream blended with crushed Oreo cookies', price: 149, category: 'Beverages', isVeg: true },
    { name: 'Belgian Chocolate Brownie', description: 'Warm fudgy dark chocolate brownie with walnut crunch', price: 129, category: 'Desserts', isVeg: true },
    { name: 'Cold Coffee', description: 'Creamy café-style iced coffee blended with chocolate drizzle', price: 119, category: 'Beverages', isVeg: true },
  ],
  Rolls: [
    { name: 'Chicken Tikka Roll', description: 'Smoky tandoori chicken tikka wrapped in flaky laccha paratha with mint chutney', price: 169, category: 'Main Course', isVeg: false, isBestseller: true },
    { name: 'Paneer Tikka Roll', description: 'Char-grilled paneer tikka with crunchy onions and tangy mayo in a warm wrap', price: 149, category: 'Main Course', isVeg: true, isBestseller: true },
    { name: 'Egg Double Roll', description: 'Street-style double egg flaky paratha roll with green chillies and chaat masala', price: 119, category: 'Main Course', isVeg: false },
    { name: 'Aloo Tikki Roll', description: 'Crisp spiced potato patty wrapped with tamarind chutney and fresh slaw', price: 99, category: 'Main Course', isVeg: true },
    { name: 'Fresh Lime Soda', description: 'Zesty sweet & salted sparkling lime refresher', price: 69, category: 'Beverages', isVeg: true },
    { name: 'Chocolate Lava Cake', description: 'Warm sponge cake with a gooey molten dark chocolate center', price: 119, category: 'Desserts', isVeg: true },
  ],
  Chinese: [
    { name: 'Veg Hakka Noodles', description: 'Wok-tossed noodles with crisp bell peppers, cabbage, spring onions, and soy', price: 179, category: 'Main Course', isVeg: true, isBestseller: true },
    { name: 'Chilli Paneer', description: 'Crispy cottage cheese tossed in fiery Indo-Chinese garlic-chilli glaze', price: 219, category: 'Starters', isVeg: true, isBestseller: true },
    { name: 'Chicken Manchurian', description: 'Tender chicken dumplings simmered in savory ginger-garlic soy sauce', price: 249, category: 'Main Course', isVeg: false },
    { name: 'Chicken Fried Rice', description: 'Fragrant wok-fried rice with scrambled egg, chicken, and scallions', price: 219, category: 'Rice & Biryani', isVeg: false },
    { name: 'Dim Sum Basket', description: 'Steamed delicate dumplings served with fiery red chilli oil', price: 169, category: 'Starters', isVeg: true },
    { name: 'Veg Manchow Soup', description: 'Hot and spicy dark soy soup topped with crispy fried noodles', price: 119, category: 'Starters', isVeg: true },
  ],
  Desserts: [
    { name: 'Belgian Chocolate Brownie', description: 'Rich dark cocoa brownie served warm with chocolate ganache', price: 139, category: 'Desserts', isVeg: true, isBestseller: true },
    { name: 'Classic Tiramisu', description: 'Espresso-soaked ladyfingers layered with velvety mascarpone cream', price: 219, category: 'Desserts', isVeg: true, isBestseller: true },
    { name: 'Cheesecake Slice Blueberry', description: 'Creamy New York baked cheesecake topped with wild blueberry compote', price: 229, category: 'Desserts', isVeg: true },
    { name: 'Gulab Jamun (2 pcs)', description: 'Golden fried milk-solid dumplings in fragrant cardamom syrup', price: 89, category: 'Desserts', isVeg: true },
    { name: 'Ras Malai', description: 'Chilled saffron-infused milk with delicate chenna discs', price: 119, category: 'Desserts', isVeg: true },
    { name: 'Cold Coffee', description: 'Chilled blended espresso with vanilla cream', price: 109, category: 'Beverages', isVeg: true },
  ],
  'Street Food': [
    { name: 'Papdi Chaat Delux', description: 'Crisp wafers topped with spiced potatoes, curd, tamarind, and mint chutney', price: 119, category: 'Starters', isVeg: true, isBestseller: true },
    { name: 'Chole Bhature', description: 'Fluffy golden bhaturas paired with tangy Amritsari pindi chole', price: 159, category: 'Main Course', isVeg: true, isBestseller: true },
    { name: 'Special Pyaz Kachori', description: 'Flaky deep-fried Rajasthani kachori stuffed with caramelized spiced onions', price: 69, category: 'Snacks', isVeg: true },
    { name: 'Aloo Tikki Roll', description: 'Crispy potato tikki with tangy chutneys wrapped in warm rumali roti', price: 99, category: 'Main Course', isVeg: true },
    { name: 'Mango Lassi', description: 'Thick churned yogurt smoothie blended with sweet Alphonso mango pulp', price: 99, category: 'Beverages', isVeg: true },
    { name: 'Gulab Jamun (2 pcs)', description: 'Melt-in-mouth warm gulab jamuns in saffron sugar syrup', price: 79, category: 'Desserts', isVeg: true },
  ],
};

function buildMenuForRestaurant(cuisines, isVegOnly, seedIdx) {
  const primary = cuisines[0] || 'North Indian';
  const poolKey = DISH_TEMPLATES[primary] ? primary : (
    /biryani|mughlai|kebab/i.test(primary) ? 'Biryani' :
    /south|coastal|idli|dosa|andhra/i.test(primary) ? 'South Indian' :
    /pizza|italian/i.test(primary) ? 'Pizza' :
    /burger|american/i.test(primary) ? 'Burgers' :
    /roll/i.test(primary) ? 'Rolls' :
    /chinese|momo|tibetan/i.test(primary) ? 'Chinese' :
    /dessert|sweet|bakery/i.test(primary) ? 'Desserts' :
    /street|chaat|snack|maharashtrian|gujarati/i.test(primary) ? 'Street Food' :
    'North Indian'
  );

  let items = [...DISH_TEMPLATES[poolKey]];
  if (isVegOnly) {
    items = items.filter((it) => it.isVeg);
    // Ensure at least 5 veg items
    const extraVeg = DISH_TEMPLATES['Street Food'].filter((it) => it.isVeg);
    for (const ev of extraVeg) {
      if (items.length >= 6) break;
      if (!items.some((x) => x.name === ev.name)) items.push(ev);
    }
  }

  return items.slice(0, 6).map((item, idx) => {
    const priceJitter = ((seedIdx + idx) % 3) * 10;
    return {
      ...item,
      price: item.price + priceJitter,
      preparationTimeMinutes: 12 + ((seedIdx + idx) % 4) * 5,
      image: getDishImage(item.name, item.category),
    };
  });
}

// ─── Regional Restaurant Archetypes for All 53 Cities ───────────────────────────
const REGIONAL_ARCHETYPES = [
  { suffix: 'Heritage Kitchen', cuisines: ['North Indian', 'Biryani'], cost: 480, rating: 4.5, time: '25-35', veg: false, promo: true },
  { suffix: 'Zaika & Kebabs', cuisines: ['Biryani', 'Mughlai', 'Rolls'], cost: 420, rating: 4.4, time: '20-30', veg: false, promo: true },
  { suffix: 'Pure Veg Rasoi', cuisines: ['Street Food', 'North Indian', 'Desserts'], cost: 280, rating: 4.6, time: '15-25', veg: true, promo: false },
  { suffix: 'Urban Bistro & Pizza', cuisines: ['Pizza', 'Burgers', 'Chinese'], cost: 520, rating: 4.2, time: '25-35', veg: false, promo: true },
];

function buildExpandedDataset({ existingRestaurants = [], ALL_INDIA_STATES = [], CITY_METADATA = {} }) {
  const existingSlugs = new Set(existingRestaurants.map((r) => r.slug));
  const cityCounts = {};
  existingRestaurants.forEach((r) => {
    cityCounts[r.city] = (cityCounts[r.city] || 0) + 1;
  });

  const extraRestaurants = [];
  const extraMenus = {};
  let globalSeed = 100;

  function uniqueSlug(base) {
    let s = slugify(base);
    let counter = 2;
    while (existingSlugs.has(s)) {
      s = `${slugify(base)}-${counter++}`;
    }
    existingSlugs.add(s);
    return s;
  }

  // 1. Expand Top 8 Famous Cities (each gets 6 more -> 9 total)
  for (const [cityName, list] of Object.entries(TOP_8_EXPANSION)) {
    const meta = CITY_METADATA[cityName] || { lat: 28.6139, lng: 77.2090, state: cityName };
    list.forEach((spec, idx) => {
      globalSeed++;
      const slug = uniqueSlug(`${spec.name}-${cityName}`);
      const jitterLng = ((idx % 3) - 1) * 0.018;
      const jitterLat = (Math.floor(idx / 3) - 0.5) * 0.015;
      extraRestaurants.push({
        name: spec.name,
        slug,
        city: cityName,
        state: meta.state || '',
        address: `${10 + idx * 7}, ${spec.area}`,
        landmark: `Heart of ${cityName}`,
        location: { type: 'Point', coordinates: [Number((meta.lng + jitterLng).toFixed(4)), Number((meta.lat + jitterLat).toFixed(4))] },
        rating: spec.rating,
        ratingCount: 650 + ((globalSeed * 137) % 3400),
        deliveryTimeMinutes: spec.time,
        costForTwo: spec.cost,
        cuisineTags: spec.cuisines,
        isVegOnly: spec.veg,
        hasPromotions: spec.promo,
        isFeatured: spec.rating >= 4.5,
        isAcceptingOrders: true,
        images: { cover: RESTAURANT_COVERS[globalSeed % RESTAURANT_COVERS.length], logo: '' },
      });
      extraMenus[slug] = buildMenuForRestaurant(spec.cuisines, spec.veg, globalSeed);
      cityCounts[cityName] = (cityCounts[cityName] || 0) + 1;
    });
  }

  // 2. Ensure EVERY city across ALL_INDIA_STATES (all 53 cities) has at least 4 restaurants
  ALL_INDIA_STATES.forEach((stateObj) => {
    stateObj.cities.forEach((cityObj) => {
      const cityName = cityObj.name;
      const current = cityCounts[cityName] || 0;
      const needed = Math.max(0, 4 - current);
      if (needed === 0) return;

      for (let i = 0; i < needed; i++) {
        globalSeed++;
        const arch = REGIONAL_ARCHETYPES[(current + i) % REGIONAL_ARCHETYPES.length];
        // Tailor South Indian cities
        let cuisines = [...arch.cuisines];
        if (stateObj.region === 'South' && i === 0) {
          cuisines = ['South Indian', 'Biryani'];
        } else if (stateObj.region === 'East' && i === 1) {
          cuisines = ['Rolls', 'Chinese', 'Desserts'];
        }

        const restName = `${cityName} ${arch.suffix}`;
        const slug = uniqueSlug(restName);
        const jitterLng = ((i % 2) === 0 ? 1 : -1) * 0.012 * (i + 1);
        const jitterLat = ((i % 2) === 0 ? -1 : 1) * 0.010 * (i + 1);

        extraRestaurants.push({
          name: restName,
          slug,
          city: cityName,
          state: stateObj.state,
          address: `Shop ${12 + i * 9}, Central Market, ${cityName}`,
          landmark: `Famous for ${cityObj.famousFor.split(',')[0]}`,
          location: { type: 'Point', coordinates: [Number((cityObj.lng + jitterLng).toFixed(4)), Number((cityObj.lat + jitterLat).toFixed(4))] },
          rating: arch.rating,
          ratingCount: 320 + ((globalSeed * 97) % 1900),
          deliveryTimeMinutes: arch.time,
          costForTwo: arch.cost,
          cuisineTags: cuisines,
          isVegOnly: arch.veg,
          hasPromotions: arch.promo,
          isFeatured: i === 0,
          isAcceptingOrders: true,
          images: { cover: RESTAURANT_COVERS[globalSeed % RESTAURANT_COVERS.length], logo: '' },
        });

        // Build menu & customize the #1 signature local dish title using cityObj.famousFor!
        const menu = buildMenuForRestaurant(cuisines, arch.veg, globalSeed);
        if (i === 0 && cityObj.famousFor) {
          const sigName = cityObj.famousFor.split(',')[0].trim();
          if (sigName && !menu.some((m) => m.name.toLowerCase() === sigName.toLowerCase())) {
            menu[0] = {
              ...menu[0],
              name: `${cityName} Special ${sigName}`,
              description: `Authentic local delicacy of ${cityName} — ${cityObj.famousFor}`,
              isBestseller: true,
              image: getDishImage(sigName, menu[0].category),
            };
          }
        }
        extraMenus[slug] = menu;
        cityCounts[cityName] = (cityCounts[cityName] || 0) + 1;
      }
    });
  });

  return { extraRestaurants, extraMenus };
}

module.exports = {
  buildExpandedDataset,
};
