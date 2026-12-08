/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — In-Memory Mock API Routes (Fallback when no DB available)
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * This file provides identical API responses using hardcoded seed data,
 * so the frontend works perfectly without any MongoDB connection.
 * Once you connect a real DB, the real routes take over automatically.
 */

const express = require('express');
const router = express.Router();
const { getDishImage } = require('../config/dishImages');

// ─── SEED DATA (identical to scripts/seed.js) ────────────────────────────────

const SUPPORTED_CITIES = [
  'Delhi NCR', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Kolkata', 'Chennai', 'Pune',
  'Jaipur', 'Ahmedabad', 'Chandigarh', 'Lucknow', 'Kochi', 'Goa'
];

let idCounter = 1;
const makeId = () => `mock_${String(idCounter++).padStart(4, '0')}`;

const restaurants = [
  {
    _id: makeId(), name: 'Biryani Blues', slug: 'biryani-blues-delhi', city: 'Delhi NCR',
    address: 'A-12, Connaught Place, New Delhi', landmark: 'Near Rajiv Chowk Metro',
    location: { type: 'Point', coordinates: [77.2195, 28.6328] },
    rating: 4.3, ratingCount: 2450, deliveryTimeMinutes: '30-40', costForTwo: 450,
    cuisineTags: ['Biryani', 'North Indian', 'Mughlai'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/12-royal-mughlai-dining.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Pizza Planet', slug: 'pizza-planet-delhi', city: 'Delhi NCR',
    address: 'B-22, Sector 18, Noida', landmark: 'Opposite Atta Market',
    location: { type: 'Point', coordinates: [77.3266, 28.5706] },
    rating: 4.1, ratingCount: 1800, deliveryTimeMinutes: '20-30', costForTwo: 550,
    cuisineTags: ['Pizza', 'Fast Food', 'Italian'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/17-pizza-house-interior.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Delhi Rolls Company', slug: 'delhi-rolls-company', city: 'Delhi NCR',
    address: 'Shop 5, Amar Colony Market, Lajpat Nagar', landmark: 'Near Central Market',
    location: { type: 'Point', coordinates: [77.2373, 28.5700] },
    rating: 4.0, ratingCount: 980, deliveryTimeMinutes: '15-25', costForTwo: 300,
    cuisineTags: ['Rolls', 'Fast Food', 'North Indian'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/10-contemporary-bistro.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Bombay Burger Co.', slug: 'bombay-burger-co-mumbai', city: 'Mumbai',
    address: 'Shop 14, Linking Road, Bandra West', landmark: 'Near Bandra Station',
    location: { type: 'Point', coordinates: [72.8361, 19.0596] },
    rating: 4.2, ratingCount: 3100, deliveryTimeMinutes: '25-35', costForTwo: 500,
    cuisineTags: ['Burgers', 'Fast Food', 'American'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/08-modern-cafe.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Saffron Spice Kitchen', slug: 'saffron-spice-mumbai', city: 'Mumbai',
    address: '3rd Floor, Phoenix Palladium, Lower Parel', landmark: 'Inside Phoenix Mall',
    location: { type: 'Point', coordinates: [72.8263, 18.9945] },
    rating: 4.5, ratingCount: 4200, deliveryTimeMinutes: '35-45', costForTwo: 800,
    cuisineTags: ['North Indian', 'Mughlai', 'Biryani'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/16-indian-boho-restaurant.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Chinese Wok Express', slug: 'chinese-wok-mumbai', city: 'Mumbai',
    address: 'Shop 8, Hill Road, Bandra', landmark: 'Near Mount Mary Church',
    location: { type: 'Point', coordinates: [72.8383, 19.0540] },
    rating: 3.9, ratingCount: 1200, deliveryTimeMinutes: '20-30', costForTwo: 400,
    cuisineTags: ['Chinese', 'Asian', 'Fast Food'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/05-asian-lantern-restaurant.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Meghana Foods', slug: 'meghana-foods-bengaluru', city: 'Bengaluru',
    address: '62, Residency Road, Ashok Nagar', landmark: 'Near Garuda Mall',
    location: { type: 'Point', coordinates: [77.6062, 12.9715] },
    rating: 4.6, ratingCount: 8500, deliveryTimeMinutes: '25-35', costForTwo: 500,
    cuisineTags: ['Biryani', 'North Indian', 'Chinese'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/03-modern-family-dining.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Green Leaf Pure Veg', slug: 'green-leaf-bengaluru', city: 'Bengaluru',
    address: '15, 100 Feet Road, Indiranagar', landmark: 'Near Indiranagar Metro',
    location: { type: 'Point', coordinates: [77.6409, 12.9784] },
    rating: 4.3, ratingCount: 2100, deliveryTimeMinutes: '20-30', costForTwo: 350,
    cuisineTags: ['North Indian', 'Desserts', 'Beverages'], isVegOnly: true,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/07-green-botanical-cafe.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Dessertz Factory', slug: 'dessertz-factory-bengaluru', city: 'Bengaluru',
    address: '4th Block, Koramangala', landmark: 'Near Forum Mall',
    location: { type: 'Point', coordinates: [77.6245, 12.9352] },
    rating: 4.4, ratingCount: 3600, deliveryTimeMinutes: '15-25', costForTwo: 400,
    cuisineTags: ['Desserts', 'Beverages', 'Fast Food'], isVegOnly: true,
    isAcceptingOrders: true, hasPromotions: true, isFeatured: false,
    images: { cover: '/images/restaurants/14-cozy-cafe.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Paradise Biryani', slug: 'paradise-biryani-hyderabad', city: 'Hyderabad',
    address: 'MG Road, Secunderabad', landmark: 'Near Secunderabad Station',
    location: { type: 'Point', coordinates: [78.5014, 17.4399] },
    rating: 4.7, ratingCount: 12000, deliveryTimeMinutes: '30-40', costForTwo: 600,
    cuisineTags: ['Biryani', 'North Indian', 'Mughlai'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: true,
    images: { cover: '/images/restaurants/11-hotel-fine-dining.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Shah Ghouse Café', slug: 'shah-ghouse-hyderabad', city: 'Hyderabad',
    address: 'Tolichowki, Hyderabad', landmark: 'Near Shaikpet Nala',
    location: { type: 'Point', coordinates: [78.4147, 17.3984] },
    rating: 4.4, ratingCount: 7800, deliveryTimeMinutes: '25-35', costForTwo: 500,
    cuisineTags: ['Biryani', 'Rolls', 'North Indian'], isVegOnly: false,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/02-rooftop-dining.jpg', logo: '', gallery: [] },
  },
  {
    _id: makeId(), name: 'Chutneys', slug: 'chutneys-hyderabad', city: 'Hyderabad',
    address: 'Banjara Hills Road No. 1', landmark: 'Near GVK One Mall',
    location: { type: 'Point', coordinates: [78.4481, 17.4156] },
    rating: 4.2, ratingCount: 3400, deliveryTimeMinutes: '20-30', costForTwo: 350,
    cuisineTags: ['North Indian', 'Chinese', 'Desserts'], isVegOnly: true,
    isAcceptingOrders: true, hasPromotions: false, isFeatured: false,
    images: { cover: '/images/restaurants/15-elegant-dining.jpg', logo: '', gallery: [] },
  },
];

// ─── Menu Items ──────────────────────────────────────────────────────────────

const menuItemsBySlug = {
  'biryani-blues-delhi': [
    { _id: makeId(), name: 'Hyderabadi Chicken Dum Biryani', description: 'Slow-cooked aromatic biryani with tender chicken pieces, served with raita and salan', price: 299, category: 'Main Course', isVeg: false, preparationTimeMinutes: 25, isBestseller: true },
    { _id: makeId(), name: 'Paneer Tikka Biryani', description: 'Fragrant basmati rice layered with smoky paneer tikka chunks', price: 259, category: 'Main Course', isVeg: true, preparationTimeMinutes: 25, isBestseller: false },
    { _id: makeId(), name: 'Mutton Seekh Kebab', description: 'Charcoal-grilled minced mutton skewers with mint chutney', price: 349, category: 'Starters', isVeg: false, preparationTimeMinutes: 20, isBestseller: false },
    { _id: makeId(), name: 'Gulab Jamun (2 pcs)', description: 'Soft milk-solid dumplings soaked in rose-scented sugar syrup', price: 99, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
    { _id: makeId(), name: 'Masala Chaas', description: 'Spiced buttermilk churned with cumin and fresh herbs', price: 59, category: 'Beverages', isVeg: true, preparationTimeMinutes: 3, isBestseller: false },
  ],
  'pizza-planet-delhi': [
    { _id: makeId(), name: 'Farmhouse Pizza (Medium)', description: 'Loaded with capsicum, onion, tomato, mushroom, and mozzarella', price: 349, category: 'Main Course', isVeg: true, preparationTimeMinutes: 20, isBestseller: true },
    { _id: makeId(), name: 'Chicken BBQ Pizza (Large)', description: 'Smoky BBQ chicken with jalapeños and red paprika', price: 499, category: 'Main Course', isVeg: false, preparationTimeMinutes: 25, isBestseller: false },
    { _id: makeId(), name: 'Garlic Breadsticks (4 pcs)', description: 'Crispy breadsticks with garlic butter and herbs, served with marinara dip', price: 149, category: 'Starters', isVeg: true, preparationTimeMinutes: 10, isBestseller: false },
    { _id: makeId(), name: 'Chocolate Lava Cake', description: 'Warm molten chocolate cake with vanilla ice cream', price: 179, category: 'Desserts', isVeg: true, preparationTimeMinutes: 12, isBestseller: false },
  ],
  'delhi-rolls-company': [
    { _id: makeId(), name: 'Chicken Tikka Roll', description: 'Tandoori chicken tikka wrapped in flaky paratha with onion and chutney', price: 159, category: 'Main Course', isVeg: false, preparationTimeMinutes: 12, isBestseller: true },
    { _id: makeId(), name: 'Paneer Tikka Roll', description: 'Smoky paneer tikka with crunchy onions in a rumali wrap', price: 139, category: 'Main Course', isVeg: true, preparationTimeMinutes: 12, isBestseller: false },
    { _id: makeId(), name: 'Egg Double Roll', description: 'Double egg omelette roll with spicy sauces and salad', price: 119, category: 'Main Course', isVeg: false, preparationTimeMinutes: 10, isBestseller: false },
    { _id: makeId(), name: 'Aloo Tikki Roll', description: 'Crispy potato patty roll with tamarind and mint chutney', price: 99, category: 'Main Course', isVeg: true, preparationTimeMinutes: 10, isBestseller: false },
    { _id: makeId(), name: 'Cold Coffee', description: 'Blended iced coffee with cream', price: 89, category: 'Beverages', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
  ],
  'bombay-burger-co-mumbai': [
    { _id: makeId(), name: 'Classic Smash Burger', description: 'Double smashed patty with American cheese, pickles, and secret sauce', price: 249, category: 'Main Course', isVeg: false, preparationTimeMinutes: 15, isBestseller: true },
    { _id: makeId(), name: 'Paneer Crunch Burger', description: 'Crispy paneer patty with lettuce, tomato, and spicy mayo', price: 199, category: 'Main Course', isVeg: true, preparationTimeMinutes: 15, isBestseller: false },
    { _id: makeId(), name: 'Loaded Fries', description: 'Crispy fries topped with cheese sauce, jalapeños, and crispy onions', price: 179, category: 'Starters', isVeg: true, preparationTimeMinutes: 10, isBestseller: false },
    { _id: makeId(), name: 'Oreo Shake', description: 'Thick Oreo milkshake blended with vanilla ice cream', price: 149, category: 'Beverages', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
  ],
  'saffron-spice-mumbai': [
    { _id: makeId(), name: 'Dal Makhani', description: 'Creamy slow-cooked black lentils finished with butter and cream', price: 329, category: 'Main Course', isVeg: true, preparationTimeMinutes: 20, isBestseller: true },
    { _id: makeId(), name: 'Butter Chicken', description: 'Tender chicken in a rich, creamy tomato-butter gravy', price: 379, category: 'Main Course', isVeg: false, preparationTimeMinutes: 20, isBestseller: false },
    { _id: makeId(), name: 'Garlic Naan (2 pcs)', description: 'Soft clay-oven naan brushed with garlic butter', price: 99, category: 'Breads', isVeg: true, preparationTimeMinutes: 8, isBestseller: false },
    { _id: makeId(), name: 'Lucknowi Chicken Biryani', description: 'Aromatic Awadhi-style biryani with succulent chicken', price: 399, category: 'Rice & Biryani', isVeg: false, preparationTimeMinutes: 30, isBestseller: false },
    { _id: makeId(), name: 'Phirni', description: 'Chilled ground rice pudding set in earthen pots, topped with pistachios', price: 129, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
  ],
  'chinese-wok-mumbai': [
    { _id: makeId(), name: 'Chicken Manchurian (Dry)', description: 'Crispy fried chicken tossed in spicy Manchurian sauce', price: 229, category: 'Starters', isVeg: false, preparationTimeMinutes: 15, isBestseller: true },
    { _id: makeId(), name: 'Veg Hakka Noodles', description: 'Stir-fried noodles with mixed vegetables and soy sauce', price: 179, category: 'Main Course', isVeg: true, preparationTimeMinutes: 12, isBestseller: false },
    { _id: makeId(), name: 'Chilli Paneer', description: 'Crispy paneer cubes in a tangy Indo-Chinese chilli sauce', price: 219, category: 'Starters', isVeg: true, preparationTimeMinutes: 15, isBestseller: false },
    { _id: makeId(), name: 'Chicken Fried Rice', description: 'Wok-tossed rice with egg, chicken, and vegetables', price: 199, category: 'Main Course', isVeg: false, preparationTimeMinutes: 12, isBestseller: false },
  ],
  'meghana-foods-bengaluru': [
    { _id: makeId(), name: 'Andhra Chicken Biryani', description: 'Spicy Andhra-style biryani with bone-in chicken, served with raita', price: 299, category: 'Main Course', isVeg: false, preparationTimeMinutes: 25, isBestseller: true },
    { _id: makeId(), name: 'Chicken 65', description: 'Iconic deep-fried spiced chicken with curry leaves and chillies', price: 249, category: 'Starters', isVeg: false, preparationTimeMinutes: 15, isBestseller: false },
    { _id: makeId(), name: 'Veg Biryani', description: 'Fragrant basmati rice cooked with mixed vegetables and spices', price: 219, category: 'Main Course', isVeg: true, preparationTimeMinutes: 25, isBestseller: false },
    { _id: makeId(), name: 'Ras Malai (2 pcs)', description: 'Soft paneer discs immersed in saffron-flavored sweetened milk', price: 109, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
    { _id: makeId(), name: 'Fresh Lime Soda', description: 'Chilled lime soda — sweet or salted', price: 69, category: 'Beverages', isVeg: true, preparationTimeMinutes: 3, isBestseller: false },
  ],
  'green-leaf-bengaluru': [
    { _id: makeId(), name: 'Paneer Butter Masala', description: 'Soft paneer cubes in a luscious tomato-cream gravy', price: 269, category: 'Main Course', isVeg: true, preparationTimeMinutes: 18, isBestseller: true },
    { _id: makeId(), name: 'Chole Bhature', description: 'Spiced chickpea curry with fluffy deep-fried bread', price: 179, category: 'Main Course', isVeg: true, preparationTimeMinutes: 15, isBestseller: false },
    { _id: makeId(), name: 'Veg Spring Rolls (4 pcs)', description: 'Crispy rolls stuffed with shredded vegetables, sweet chilli sauce', price: 149, category: 'Starters', isVeg: true, preparationTimeMinutes: 10, isBestseller: false },
    { _id: makeId(), name: 'Mango Lassi', description: 'Thick chilled yoghurt drink blended with Alphonso mango pulp', price: 99, category: 'Beverages', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
  ],
  'dessertz-factory-bengaluru': [
    { _id: makeId(), name: 'Belgian Chocolate Brownie', description: 'Rich fudgy brownie made with premium Belgian couverture', price: 199, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: true },
    { _id: makeId(), name: 'Red Velvet Jar Cake', description: 'Layered red velvet cake with cream cheese frosting in a mason jar', price: 229, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
    { _id: makeId(), name: 'Classic Tiramisu', description: 'Italian coffee-soaked ladyfinger dessert with mascarpone cream', price: 279, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
    { _id: makeId(), name: 'Nutella Shake', description: 'Thick milkshake blended with Nutella and hazelnut crumble', price: 189, category: 'Beverages', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
    { _id: makeId(), name: 'Cheesecake Slice – Blueberry', description: 'New York-style baked cheesecake with blueberry compote', price: 259, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
  ],
  'paradise-biryani-hyderabad': [
    { _id: makeId(), name: 'Paradise Special Chicken Biryani', description: 'The legendary Hyderabadi dum biryani — slow-cooked for 4 hours', price: 349, category: 'Main Course', isVeg: false, preparationTimeMinutes: 30, isBestseller: true },
    { _id: makeId(), name: 'Mutton Biryani', description: 'Tender mutton pieces layered with fragrant basmati rice', price: 429, category: 'Main Course', isVeg: false, preparationTimeMinutes: 35, isBestseller: false },
    { _id: makeId(), name: 'Paneer 65', description: 'Crispy paneer cubes tossed in a spicy South Indian marinade', price: 219, category: 'Starters', isVeg: true, preparationTimeMinutes: 12, isBestseller: false },
    { _id: makeId(), name: 'Double Ka Meetha', description: 'Traditional Hyderabadi bread pudding with saffron, nuts, and condensed milk', price: 129, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
    { _id: makeId(), name: 'Irani Chai', description: 'Hyderabad\'s iconic thick creamy chai', price: 49, category: 'Beverages', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
  ],
  'shah-ghouse-hyderabad': [
    { _id: makeId(), name: 'Shah Ghouse Special Biryani', description: 'Charcoal-flavoured chicken dum biryani with boiled egg', price: 319, category: 'Main Course', isVeg: false, preparationTimeMinutes: 25, isBestseller: true },
    { _id: makeId(), name: 'Chicken Rumali Roll', description: 'Spiced chicken kebab wrapped in thin rumali roti with chutney', price: 169, category: 'Main Course', isVeg: false, preparationTimeMinutes: 12, isBestseller: false },
    { _id: makeId(), name: 'Haleem (seasonal)', description: 'Rich slow-cooked stew of wheat, lentils, and meat', price: 249, category: 'Main Course', isVeg: false, preparationTimeMinutes: 20, isBestseller: false },
    { _id: makeId(), name: 'Osmania Biscuit (4 pcs)', description: 'Iconic Hyderabadi sweet-salty cookie, perfect with chai', price: 69, category: 'Desserts', isVeg: true, preparationTimeMinutes: 2, isBestseller: false },
  ],
  'chutneys-hyderabad': [
    { _id: makeId(), name: 'Paneer Tikka', description: 'Tandoor-grilled paneer marinated in spiced yoghurt', price: 239, category: 'Starters', isVeg: true, preparationTimeMinutes: 15, isBestseller: true },
    { _id: makeId(), name: 'Veg Manchow Soup', description: 'Spicy Indo-Chinese vegetable soup with crispy noodles', price: 129, category: 'Starters', isVeg: true, preparationTimeMinutes: 10, isBestseller: false },
    { _id: makeId(), name: 'Kadai Paneer', description: 'Paneer cooked with capsicum and onion in a kadai-spice gravy', price: 259, category: 'Main Course', isVeg: true, preparationTimeMinutes: 18, isBestseller: false },
    { _id: makeId(), name: 'Gulab Jamun (2 pcs)', description: 'Classic deep-fried milk dumplings in saffron syrup', price: 89, category: 'Desserts', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
    { _id: makeId(), name: 'Virgin Mojito', description: 'Refreshing mint and lime mocktail with soda', price: 109, category: 'Beverages', isVeg: true, preparationTimeMinutes: 5, isBestseller: false },
  ],
};

// Link menu items to restaurants
const allMenuItems = [];
restaurants.forEach((r) => {
  const items = menuItemsBySlug[r.slug] || [];
  items.forEach((item) => {
    item.restaurantId = r._id;
    if (!item.image) item.image = getDishImage(item.name, item.category);
    allMenuItems.push(item);
  });
});

// ─── Helper ──────────────────────────────────────────────────────────────────

function filterRestaurants(query) {
  let results = [...restaurants].filter((r) => r.isAcceptingOrders);

  if (query.city && query.city !== 'All India' && query.city !== 'all') results = results.filter((r) => r.city === query.city);
  if (query.vegOnly === 'true') results = results.filter((r) => r.isVegOnly);
  if (query.cuisine) {
    const cuisines = query.cuisine.split(',');
    results = results.filter((r) => r.cuisineTags.some((t) => cuisines.includes(t)));
  }
  if (query.minRating && !isNaN(parseFloat(query.minRating))) {
    results = results.filter((r) => r.rating >= parseFloat(query.minRating));
  }
  if (query.minCost && !isNaN(parseInt(query.minCost))) {
    results = results.filter((r) => r.costForTwo >= parseInt(query.minCost));
  }
  if (query.maxCost && !isNaN(parseInt(query.maxCost))) {
    results = results.filter((r) => r.costForTwo <= parseInt(query.maxCost));
  }
  if (query.search) {
    const s = query.search.toLowerCase();
    results = results.filter((r) =>
      r.name.toLowerCase().includes(s) ||
      r.cuisineTags.some((t) => t.toLowerCase().includes(s))
    );
  }

  const sortOptions = {
    rating: (a, b) => b.rating - a.rating,
    costLow: (a, b) => a.costForTwo - b.costForTwo,
    costHigh: (a, b) => b.costForTwo - a.costForTwo,
    delivery: (a, b) => parseInt(a.deliveryTimeMinutes) - parseInt(b.deliveryTimeMinutes),
    newest: (a, b) => 0,
  };
  const sortFn = sortOptions[query.sort] || sortOptions.rating;
  results.sort(sortFn);

  return results;
}

const CITY_METADATA = {
  'Delhi NCR': { lat: 28.6139, lng: 77.2090, zoom: 12, state: 'Delhi NCR' },
  'Mumbai': { lat: 19.0760, lng: 72.8777, zoom: 12, state: 'Maharashtra' },
  'Bengaluru': { lat: 12.9716, lng: 77.5946, zoom: 12, state: 'Karnataka' },
  'Hyderabad': { lat: 17.3850, lng: 78.4867, zoom: 12, state: 'Telangana' },
  'Kolkata': { lat: 22.5726, lng: 88.3639, zoom: 12, state: 'West Bengal' },
  'Chennai': { lat: 13.0827, lng: 80.2707, zoom: 12, state: 'Tamil Nadu' },
  'Pune': { lat: 18.5204, lng: 73.8567, zoom: 12, state: 'Maharashtra' },
};

// ─── Routes ──────────────────────────────────────────────────────────────────

// GET /api/states
router.get('/states', (req, res) => {
  const { ALL_INDIA_STATES } = require('./cities');
  res.json({ success: true, totalStates: ALL_INDIA_STATES.length, data: ALL_INDIA_STATES });
});

// GET /api/cities
router.get('/cities', (req, res) => {
  const data = SUPPORTED_CITIES.map((name) => {
    const meta = CITY_METADATA[name] || { lat: 20.5937, lng: 78.9629, zoom: 11, state: 'India' };
    return {
      name,
      restaurantCount: restaurants.filter((r) => r.city === name && r.isAcceptingOrders).length,
      lat: meta.lat,
      lng: meta.lng,
      zoom: meta.zoom,
      state: meta.state,
    };
  });
  res.json({ success: true, data });
});

// GET /api/config/maps
router.get('/config/maps', (req, res) => {
  res.json({ apiKey: process.env.GOOGLE_MAPS_API_KEY || '' });
});

// GET /api/restaurants
router.get('/restaurants', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 12;
  const results = filterRestaurants(req.query);
  const total = results.length;
  const paged = results.slice((page - 1) * limit, page * limit);

  res.json({
    success: true,
    data: paged,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// GET /api/restaurants/featured
router.get('/restaurants/featured', (req, res) => {
  let results = restaurants.filter((r) => r.isAcceptingOrders);
  if (req.query.city && req.query.city !== 'All India' && req.query.city !== 'all') results = results.filter((r) => r.city === req.query.city);
  results.sort((a, b) => b.rating - a.rating);
  res.json({ success: true, data: results.slice(0, 8) });
});

// GET /api/restaurants/:slug
router.get('/restaurants/:slug', (req, res) => {
  const r = restaurants.find((r) => r.slug === req.params.slug);
  if (!r) return res.status(404).json({ success: false, error: 'Not found' });

  const items = allMenuItems.filter((i) => i.restaurantId === r._id);
  const menuByCategory = {};
  items.forEach((item) => {
    if (!menuByCategory[item.category]) menuByCategory[item.category] = [];
    menuByCategory[item.category].push(item);
  });

  res.json({ success: true, data: { ...r, menu: menuByCategory } });
});

// GET /api/restaurants/:slug/menu
router.get('/restaurants/:slug/menu', (req, res) => {
  const r = restaurants.find((r) => r.slug === req.params.slug);
  if (!r) return res.status(404).json({ success: false, error: 'Not found' });

  let items = allMenuItems.filter((i) => i.restaurantId === r._id);
  if (req.query.category) items = items.filter((i) => i.category === req.query.category);
  if (req.query.vegOnly === 'true') items = items.filter((i) => i.isVeg);

  res.json({ success: true, data: items });
});

// GET /api/menu-items
router.get('/menu-items', (req, res) => {
  let items = [...allMenuItems];
  if (req.query.restaurantId) items = items.filter((i) => i.restaurantId === req.query.restaurantId);
  if (req.query.category) items = items.filter((i) => i.category === req.query.category);
  if (req.query.vegOnly === 'true') items = items.filter((i) => i.isVeg);
  if (req.query.search) {
    const s = req.query.search.toLowerCase();
    items = items.filter((i) => i.name.toLowerCase().includes(s));
  }
  res.json({ success: true, data: items });
});

const { sanitizeCart } = require('./cart');

function parseMockAuthUser(req) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    if (token === 'mock_token_admin_123') return { id: 'mock_admin_1', email: 'admin@khaanahub.com', role: 'admin', name: 'Admin User' };
    if (token === 'mock_token_user_123') return { id: 'mock_user_1', email: 'user@khaanahub.com', role: 'customer', name: 'Demo Gourmet' };
    const payload = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    return payload && payload.id ? payload : null;
  } catch (_) {
    return null;
  }
}

function makeMockToken(user) {
  return Buffer.from(JSON.stringify({ id: user._id, email: user.email, role: user.role, name: user.name })).toString('base64');
}

const mockCartsByUserId = {};

// GET /api/cart (mock)
router.get('/cart', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Please sign in to access your cart' });
  res.json({ success: true, data: sanitizeCart(mockCartsByUserId[tokenUser.id]) });
});

// PUT /api/cart (mock)
router.put('/cart', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Please sign in to access your cart' });
  mockCartsByUserId[tokenUser.id] = sanitizeCart(req.body);
  res.json({ success: true, data: mockCartsByUserId[tokenUser.id] });
});

// DELETE /api/cart (mock)
router.delete('/cart', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Please sign in to access your cart' });
  mockCartsByUserId[tokenUser.id] = sanitizeCart(null);
  res.json({ success: true, data: mockCartsByUserId[tokenUser.id] });
});

// POST /api/orders (mock)
router.post('/orders', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) {
    return res.status(401).json({ success: false, error: 'Please sign in to place an order' });
  }
  const orderId = `KH-${Date.now().toString(36).toUpperCase()}`;
  const rest = restaurants.find((r) => r._id === req.body.restaurantId || r.slug === req.body.restaurantSlug) || restaurants[0];
  const now = new Date();
  const newOrder = {
    _id: `ord_${Date.now()}`,
    orderId,
    customerId: tokenUser.id,
    userId: { name: tokenUser.name || 'Customer', email: tokenUser.email || '' },
    restaurantId: rest ? { _id: rest._id, name: rest.name, slug: rest.slug, images: rest.images, city: rest.city, deliveryTimeMinutes: rest.deliveryTimeMinutes } : { name: 'Restaurant', city: 'Delhi NCR' },
    items: req.body.items || [],
    pricing: req.body.pricing || { itemTotal: 0, deliveryFee: 0, platformFee: 6, taxes: 0, discount: 0, grandTotal: 0 },
    totalAmount: req.body.pricing?.grandTotal ?? 0,
    paymentDetails: req.body.paymentDetails || { method: 'UPI', transactionId: '', status: 'completed' },
    deliveryLocation: req.body.deliveryLocation || { addressText: '', pincode: '', coordinates: [77.209, 28.6139] },
    specialInstructions: req.body.specialInstructions || '',
    orderStatus: 'placed',
    estimatedDeliveryTime: 35,
    statusTimestamps: { placedAt: now },
    createdAt: now,
  };
  mockOrders.unshift(newOrder);
  mockCartsByUserId[tokenUser.id] = sanitizeCart(null);
  res.status(201).json({ success: true, data: newOrder });
});

// GET /api/orders (mock)
router.get('/orders', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) {
    return res.status(401).json({ success: false, error: 'Please sign in to view your orders' });
  }
  const results = mockOrders.filter((o) => String(o.customerId) === String(tokenUser.id));
  res.json({ success: true, count: results.length, data: results });
});

// GET /api/orders/:orderId (mock)
router.get('/orders/:orderId', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) {
    return res.status(401).json({ success: false, error: 'Please sign in to view order details' });
  }
  const ord = mockOrders.find((o) => o.orderId === req.params.orderId || o._id === req.params.orderId);
  if (!ord) return res.status(404).json({ success: false, error: 'Order not found' });
  if (String(ord.customerId) !== String(tokenUser.id) && tokenUser.role !== 'admin') {
    return res.status(404).json({ success: false, error: 'Order not found in your account' });
  }
  res.json({ success: true, data: ord });
});

// PATCH /api/orders/:orderId/status (mock)
router.patch('/orders/:orderId/status', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Authentication required' });
  const ord = mockOrders.find((o) => o.orderId === req.params.orderId || o._id === req.params.orderId);
  if (!ord) return res.status(404).json({ success: false, error: 'Order not found' });
  if (String(ord.customerId) !== String(tokenUser.id) && tokenUser.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Not authorized to modify this order' });
  }
  const statuses = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];
  const next = req.body.status || statuses[Math.min(statuses.indexOf(ord.orderStatus) + 1, 4)];
  ord.orderStatus = next;
  if (!ord.statusTimestamps) ord.statusTimestamps = {};
  const tsKey = `${next.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}At`;
  ord.statusTimestamps[tsKey] = new Date();
  res.json({ success: true, data: ord });
});

// Helper to serialize mock user consistently
function serializeMockUser(u) {
  return {
    id: u._id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    avatar: u.avatar || '',
    addresses: Array.isArray(u.addresses) ? u.addresses : [],
    createdAt: u.createdAt || null,
    lastLoginAt: u.lastLoginAt || null,
    isGoldVip: Boolean(u.isGoldVip),
    goldVipExpiresAt: u.goldVipExpiresAt || null,
    goldVipPayment: u.goldVipPayment || null,
    cart: sanitizeCart(mockCartsByUserId[u._id]),
  };
}

// POST /api/auth/login (mock)
router.post('/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, error: 'Email and password required' });
  const cleanEmail = String(email).toLowerCase().trim();
  if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(cleanEmail) && cleanEmail !== 'user@khaanahub.com' && cleanEmail !== 'admin@khaanahub.com') {
    return res.status(400).json({ success: false, error: 'Email address must end with @gmail.com' });
  }
  const existing = mockUsers.find((u) => String(u.email).toLowerCase() === cleanEmail);
  let matched = existing;
  if (!matched) {
    return res.status(401).json({ success: false, error: 'Invalid email or password' });
  }
  if (matched.password && matched.password !== password) {
    return res.status(401).json({ success: false, error: 'Invalid email or password' });
  }
  matched.lastLoginAt = new Date();
  const token = makeMockToken(matched);
  res.json({
    success: true,
    message: 'Login successful',
    token,
    user: serializeMockUser(matched),
  });
});

// POST /api/auth/register (mock)
router.post('/auth/register', (req, res) => {
  const { name, email, phone, password, role } = req.body;
  if (!name || !email || !phone || !password) {
    return res.status(400).json({ success: false, error: 'Name, email, 10-digit phone number, and password are required' });
  }
  const cleanEmail = String(email).toLowerCase().trim();
  if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: 'Email address must end with @gmail.com' });
  }
  const cleanPhone = String(phone).trim();
  if (!/^\d{10}$/.test(cleanPhone)) {
    return res.status(400).json({ success: false, error: 'Mobile number must be exactly 10 digits' });
  }
  if (mockUsers.some((u) => String(u.email).toLowerCase() === cleanEmail)) {
    return res.status(409).json({ success: false, error: 'An account with this email already exists' });
  }
  const isAdmin = role === 'admin' || cleanEmail.includes('admin');
  const newUser = {
    _id: `mock_user_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: name.trim(),
    email: cleanEmail,
    phone: cleanPhone,
    password,
    role: isAdmin ? 'admin' : 'customer',
    addresses: [],
    createdAt: new Date(),
  };
  mockUsers.unshift(newUser);
  const token = makeMockToken(newUser);
  res.status(201).json({
    success: true,
    message: 'Registered successfully',
    token,
    user: serializeMockUser(newUser),
  });
});

// GET /api/auth/me (mock)
router.get('/auth/me', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Not authenticated' });
  const u = mockUsers.find((x) => x._id === tokenUser.id);
  if (!u) return res.status(404).json({ success: false, error: 'User not found' });
  res.json({
    success: true,
    user: serializeMockUser(u),
  });
});

// PATCH /api/auth/profile (mock)
router.patch('/auth/profile', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Not authenticated' });
  const u = mockUsers.find((x) => x._id === tokenUser.id);
  if (!u) return res.status(404).json({ success: false, error: 'User not found' });

  const rawName = req.body.name !== undefined ? String(req.body.name).trim() : u.name;
  const rawPhone = req.body.phone !== undefined ? String(req.body.phone).replace(/\D/g, '').trim() : u.phone;
  if (!rawName || rawName.length < 2 || rawName.length > 100) {
    return res.status(400).json({ success: false, error: 'Name must be between 2 and 100 characters' });
  }
  if (!/^\d{10}$/.test(rawPhone)) {
    return res.status(400).json({ success: false, error: 'Mobile number must be exactly 10 digits' });
  }
  u.name = rawName;
  u.phone = rawPhone;
  const token = makeMockToken(u);
  res.json({ success: true, message: 'Profile updated successfully', token, user: serializeMockUser(u) });
});

// POST /api/auth/addresses (mock)
router.post('/auth/addresses', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Not authenticated' });
  const u = mockUsers.find((x) => x._id === tokenUser.id);
  if (!u) return res.status(404).json({ success: false, error: 'User not found' });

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
  if (!/^\d{6}$/.test(postalCode)) {
    return res.status(400).json({ success: false, error: 'Delivery PIN code must be exactly 6 digits' });
  }
  if (!Array.isArray(u.addresses)) u.addresses = [];
  if (u.addresses.length >= 10) {
    return res.status(400).json({ success: false, error: 'Maximum 10 saved addresses allowed' });
  }
  if (isDefault) u.addresses.forEach((a) => { a.isDefault = false; });
  const addrId = `addr_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  u.addresses.push({ id: addrId, _id: addrId, label, street, landmark, city, state, postalCode, isDefault: isDefault || u.addresses.length === 0 });
  res.status(201).json({ success: true, message: 'Address saved to profile', user: serializeMockUser(u) });
});

// PATCH /api/auth/addresses/:addressId/default (mock)
router.patch('/auth/addresses/:addressId/default', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Not authenticated' });
  const u = mockUsers.find((x) => x._id === tokenUser.id);
  if (!u) return res.status(404).json({ success: false, error: 'User not found' });
  const addrs = u.addresses || [];
  if (!addrs.some((a) => String(a._id || a.id) === String(req.params.addressId))) {
    return res.status(404).json({ success: false, error: 'Saved address not found' });
  }
  addrs.forEach((a) => { a.isDefault = String(a._id || a.id) === String(req.params.addressId); });
  res.json({ success: true, message: 'Default delivery address updated', user: serializeMockUser(u) });
});

// DELETE /api/auth/addresses/:addressId (mock)
router.delete('/auth/addresses/:addressId', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Not authenticated' });
  const u = mockUsers.find((x) => x._id === tokenUser.id);
  if (!u) return res.status(404).json({ success: false, error: 'User not found' });
  const addrs = u.addresses || [];
  const idx = addrs.findIndex((a) => String(a._id || a.id) === String(req.params.addressId));
  if (idx === -1) return res.status(404).json({ success: false, error: 'Saved address not found' });
  addrs.splice(idx, 1);
  if (addrs.length > 0 && !addrs.some((a) => a.isDefault)) addrs[0].isDefault = true;
  res.json({ success: true, message: 'Saved address deleted', user: serializeMockUser(u) });
});

// POST /api/auth/gold-vip (mock)
router.post('/auth/gold-vip', (req, res) => {
  const tokenUser = parseMockAuthUser(req);
  if (!tokenUser) return res.status(401).json({ success: false, error: 'Not authenticated' });
  const u = mockUsers.find((x) => x._id === tokenUser.id);
  if (!u) return res.status(404).json({ success: false, error: 'User not found' });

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

  u.isGoldVip = true;
  const now = new Date();
  const expires = new Date(now);
  expires.setMonth(expires.getMonth() + 6);
  u.goldVipExpiresAt = expires;
  u.goldVipPayment = {
    amount: 199,
    paymentMethod: method,
    transactionId: txnId,
    paidAt: now,
  };

  res.json({
    success: true,
    message: 'Payment of ₹199 confirmed! KhaanaGold VIP 6-month membership is now active.',
    transactionId: txnId,
    user: serializeMockUser(u),
  });
});

// In-memory mock users storage for mock mode
const mockUsers = [
  { _id: 'mock_admin_1', name: 'Admin User', email: 'admin@khaanahub.com', phone: '9876500000', role: 'admin', createdAt: new Date() },
  { _id: 'mock_user_1', name: 'Demo Gourmet', email: 'user@khaanahub.com', phone: '9876543210', role: 'customer', createdAt: new Date() },
];

const mockOrders = [
  {
    _id: 'ord_101',
    orderId: 'KH-89421',
    customerId: 'mock_user_1',
    restaurantId: { _id: restaurants[0]._id, name: 'Biryani Blues', slug: 'biryani-blues-delhi', city: 'Delhi NCR', images: restaurants[0].images, deliveryTimeMinutes: '30-40' },
    userId: { name: 'Demo Gourmet', email: 'user@khaanahub.com' },
    items: [
      { menuItemId: menuItemsBySlug['biryani-blues-delhi'][0]._id, name: 'Hyderabadi Chicken Dum Biryani', unitPrice: 299, quantity: 1, subtotal: 299, isVeg: false },
      { menuItemId: menuItemsBySlug['biryani-blues-delhi'][4]._id, name: 'Masala Chaas', unitPrice: 59, quantity: 2, subtotal: 118, isVeg: true },
    ],
    pricing: { itemTotal: 417, deliveryFee: 40, platformFee: 6, taxes: 21, discount: 0, grandTotal: 484 },
    totalAmount: 484,
    paymentDetails: { method: 'UPI', transactionId: 'TXN89421001', status: 'completed' },
    deliveryLocation: { addressText: 'Demo Gourmet (9876543210) — Flat 402, Connaught Place, New Delhi, PIN: 110001', pincode: '110001' },
    orderStatus: 'out_for_delivery',
    estimatedDeliveryTime: 35,
    statusTimestamps: {
      placedAt: new Date(Date.now() - 18 * 60000),
      confirmedAt: new Date(Date.now() - 16 * 60000),
      preparingAt: new Date(Date.now() - 12 * 60000),
      outForDeliveryAt: new Date(Date.now() - 4 * 60000),
    },
    createdAt: new Date(Date.now() - 18 * 60000),
  },
  {
    _id: 'ord_102',
    orderId: 'KH-89422',
    customerId: 'mock_user_1',
    restaurantId: { _id: restaurants[1]._id, name: 'Pizza Planet', slug: 'pizza-planet-delhi', city: 'Delhi NCR', images: restaurants[1].images, deliveryTimeMinutes: '20-30' },
    userId: { name: 'Demo Gourmet', email: 'user@khaanahub.com' },
    items: [
      { menuItemId: menuItemsBySlug['pizza-planet-delhi'][0]._id, name: 'Farmhouse Pizza (Medium)', unitPrice: 349, quantity: 1, subtotal: 349, isVeg: true },
      { menuItemId: menuItemsBySlug['pizza-planet-delhi'][2]._id, name: 'Garlic Breadsticks (4 pcs)', unitPrice: 149, quantity: 1, subtotal: 149, isVeg: true },
    ],
    pricing: { itemTotal: 498, deliveryFee: 40, platformFee: 6, taxes: 25, discount: 50, grandTotal: 519 },
    totalAmount: 519,
    paymentDetails: { method: 'CARD', transactionId: 'TXN89422002', status: 'completed' },
    deliveryLocation: { addressText: 'Demo Gourmet (9876543210) — Flat 402, Connaught Place, New Delhi, PIN: 110001', pincode: '110001' },
    orderStatus: 'preparing',
    estimatedDeliveryTime: 25,
    statusTimestamps: {
      placedAt: new Date(Date.now() - 10 * 60000),
      confirmedAt: new Date(Date.now() - 8 * 60000),
      preparingAt: new Date(Date.now() - 5 * 60000),
    },
    createdAt: new Date(Date.now() - 10 * 60000),
  },
  {
    _id: 'ord_103',
    orderId: 'KH-89419',
    customerId: 'mock_user_1',
    restaurantId: { _id: restaurants[3]._id, name: 'Bombay Burger Co.', slug: 'bombay-burger-co-mumbai', city: 'Mumbai', images: restaurants[3].images, deliveryTimeMinutes: '25-35' },
    userId: { name: 'Demo Gourmet', email: 'user@khaanahub.com' },
    items: [
      { menuItemId: menuItemsBySlug['bombay-burger-co-mumbai'][0]._id, name: 'Classic Smash Burger', unitPrice: 249, quantity: 1, subtotal: 249, isVeg: false },
      { menuItemId: menuItemsBySlug['bombay-burger-co-mumbai'][3]._id, name: 'Oreo Shake', unitPrice: 149, quantity: 1, subtotal: 149, isVeg: true },
    ],
    pricing: { itemTotal: 398, deliveryFee: 40, platformFee: 6, taxes: 20, discount: 0, grandTotal: 464 },
    totalAmount: 464,
    paymentDetails: { method: 'COD', transactionId: 'COD-89419', status: 'pending' },
    deliveryLocation: { addressText: 'Demo Gourmet (9876543210) — Linking Road, Bandra West, Mumbai, PIN: 400050', pincode: '400050' },
    orderStatus: 'delivered',
    estimatedDeliveryTime: 30,
    statusTimestamps: {
      placedAt: new Date(Date.now() - 120 * 60000),
      confirmedAt: new Date(Date.now() - 118 * 60000),
      preparingAt: new Date(Date.now() - 112 * 60000),
      outForDeliveryAt: new Date(Date.now() - 98 * 60000),
      deliveredAt: new Date(Date.now() - 88 * 60000),
    },
    createdAt: new Date(Date.now() - 120 * 60000),
  },
];

// GET /api/admin/stats (mock)
router.get('/admin/stats', (req, res) => {
  res.json({
    success: true,
    data: {
      totalRestaurants: restaurants.length,
      activeRestaurants: restaurants.length,
      totalMenuItems: 160,
      totalUsers: mockUsers.length,
      totalOrders: mockOrders.length,
      totalCities: 8,
      status: 'Online (Mock Mode)',
    },
  });
});

// GET /api/admin/restaurants (mock)
router.get('/admin/restaurants', (req, res) => {
  res.json({ success: true, count: restaurants.length, data: restaurants });
});

// POST /api/admin/restaurants (mock)
router.post('/admin/restaurants', (req, res) => {
  const newRest = {
    _id: `rest_${Date.now()}`,
    id: `rest_${Date.now()}`,
    ...req.body,
    rating: 4.2,
    ratingCount: 1,
    isAcceptingOrders: true,
    isFeatured: false,
    cuisineTags: Array.isArray(req.body.cuisineTags) ? req.body.cuisineTags : (req.body.cuisineTags || 'North Indian').split(',').map(s=>s.trim()),
    images: { cover: '/images/restaurants/01-garden-bistro.jpg', logo: '' }
  };
  restaurants.unshift(newRest);
  res.status(201).json({ success: true, data: newRest });
});

// PATCH /api/admin/restaurants/:id/toggle (mock)
router.patch('/admin/restaurants/:id/toggle', (req, res) => {
  const r = restaurants.find(x => x._id === req.params.id || x.id === req.params.id);
  if (!r) return res.status(404).json({ success: false, error: 'Restaurant not found' });
  const field = req.body.field;
  r[field] = !r[field];
  res.json({ success: true, data: r });
});

// DELETE /api/admin/restaurants/:id (mock)
router.delete('/admin/restaurants/:id', (req, res) => {
  const idx = restaurants.findIndex(x => x._id === req.params.id || x.id === req.params.id);
  if (idx !== -1) restaurants.splice(idx, 1);
  res.json({ success: true, message: 'Restaurant deleted' });
});

// GET /api/admin/users (mock)
router.get('/admin/users', (req, res) => {
  res.json({ success: true, count: mockUsers.length, data: mockUsers });
});

// POST /api/admin/users (mock)
router.post('/admin/users', (req, res) => {
  const { name, email, role, phone, password } = req.body;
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
  const newUser = {
    _id: `usr_${Date.now()}`,
    name: name.trim(),
    email: cleanEmail,
    phone: cleanPhone,
    role: role || 'customer',
    createdAt: new Date(),
  };
  mockUsers.unshift(newUser);
  res.status(201).json({ success: true, data: newUser });
});

// DELETE /api/admin/users/:id (mock)
router.delete('/admin/users/:id', (req, res) => {
  const idx = mockUsers.findIndex(u => u._id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, error: 'User not found' });
  if (mockUsers[idx].email === 'admin@khaanahub.com') {
    return res.status(400).json({ success: false, error: 'Cannot delete primary root administrator account' });
  }
  const deleted = mockUsers.splice(idx, 1)[0];
  res.json({ success: true, message: `User "${deleted.name}" deleted successfully` });
});

// PATCH /api/admin/users/:id/role (mock)
router.patch('/admin/users/:id/role', (req, res) => {
  const u = mockUsers.find(x => x._id === req.params.id);
  if (!u) return res.status(404).json({ success: false, error: 'User not found' });
  if (u.email === 'admin@khaanahub.com') return res.status(400).json({ success: false, error: 'Cannot change root admin role' });
  u.role = u.role === 'admin' ? 'customer' : 'admin';
  res.json({ success: true, message: `User role changed to ${u.role}`, data: u });
});

// GET /api/admin/orders (mock)
router.get('/admin/orders', (req, res) => {
  res.json({ success: true, count: mockOrders.length, data: mockOrders });
});

// PATCH /api/admin/orders/:id/status (mock)
router.patch('/admin/orders/:id/status', (req, res) => {
  const ord = mockOrders.find(o => o._id === req.params.id || o.orderId === req.params.id);
  if (!ord) return res.status(404).json({ success: false, error: 'Order not found' });
  ord.orderStatus = req.body.status;
  res.json({ success: true, data: ord });
});

// GET /api/delivery/orders (mock)
router.get('/delivery/orders', (req, res) => {
  const list = mockOrders.filter((o) => o.orderStatus !== 'cancelled');
  res.json({
    success: true,
    count: list.length,
    stats: {
      total: list.length,
      active: list.filter((o) => o.orderStatus !== 'delivered').length,
      outForDelivery: list.filter((o) => o.orderStatus === 'out_for_delivery').length,
      issues: list.filter((o) => o.orderStatus === 'delivery_issue').length,
      delivered: list.filter((o) => o.orderStatus === 'delivered').length,
    },
    data: list,
  });
});

// PATCH /api/delivery/orders/:id/status (mock)
router.patch('/delivery/orders/:id/status', (req, res) => {
  const { status, note = '' } = req.body || {};
  const ord = mockOrders.find((o) => o._id === req.params.id || o.orderId === req.params.id);
  if (!ord) return res.status(404).json({ success: false, error: 'Order not found' });
  if (status === 'delivered') {
    const { verifyDeliveryPin, resolveOrderDeliveryPin } = require('../utils/deliveryPin');
    ord.deliveryPin = resolveOrderDeliveryPin(ord);
    if (!verifyDeliveryPin(req.body?.deliveryPin, ord)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_DELIVERY_PIN',
        error: 'Invalid 4-digit Delivery Handover PIN. Ask the customer for their PIN before marking delivered.',
      });
    }
  }
  ord.orderStatus = status;
  ord.deliveryNote = String(note || '').trim();
  res.json({ success: true, message: `Order updated to ${status}`, data: ord });
});

// POST /api/assistant/recommend (mock)
router.post('/assistant/recommend', (req, res) => {
  const { generateRecommendations } = require('../services/recommendationEngine');
  const { query = '', city = '', vegOnly = false, currentRestaurantSlug = '' } = req.body || {};
  if (!String(query).trim()) {
    return res.status(400).json({ success: false, error: 'Please enter a food craving or budget' });
  }
  const result = generateRecommendations({
    query,
    restaurants,
    menuItems: allMenuItems,
    city,
    vegOnly: Boolean(vegOnly),
    currentRestaurantSlug,
  });
  res.json(result);
});

module.exports = router;
