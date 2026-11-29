/**
 * KhaanaHub — City & States API Routes
 */

const express = require('express');
const router = express.Router();
const Restaurant = require('../models/Restaurant');

const ALL_INDIA_STATES = [
  {
    state: 'Maharashtra',
    emoji: '🌊',
    region: 'West',
    capital: 'Mumbai',
    cities: [
      { name: 'Mumbai', lat: 19.0760, lng: 72.8777, zoom: 12, famousFor: 'Vada Pav, Seafood, Bombay Burgers' },
      { name: 'Pune', lat: 18.5204, lng: 73.8567, zoom: 12, famousFor: 'Bakharwadi, Misal Pav, Irani Cafés' },
      { name: 'Nagpur', lat: 21.1458, lng: 79.0882, zoom: 12, famousFor: 'Tarri Poha, Saoji Cuisine, Oranges' },
      { name: 'Nashik', lat: 19.9975, lng: 73.7898, zoom: 12, famousFor: 'Misal Pav, Wine & Vineyard Bites' },
    ],
  },
  {
    state: 'Delhi NCR',
    emoji: '🏛️',
    region: 'North',
    capital: 'New Delhi',
    cities: [
      { name: 'Delhi NCR', lat: 28.6139, lng: 77.2090, zoom: 12, famousFor: 'Chole Bhature, Butter Chicken, Paranthas' },
      { name: 'Noida', lat: 28.5355, lng: 77.3910, zoom: 12, famousFor: 'Cafés, Street Rolls, Fast Food' },
      { name: 'Gurgaon', lat: 28.4595, lng: 77.0266, zoom: 12, famousFor: 'Cyber Hub Dining, Craft Breweries' },
    ],
  },
  {
    state: 'Karnataka',
    emoji: '💻',
    region: 'South',
    capital: 'Bengaluru',
    cities: [
      { name: 'Bengaluru', lat: 12.9716, lng: 77.5946, zoom: 12, famousFor: 'Benne Dosa, Filter Coffee, Craft Burgers' },
      { name: 'Mysuru', lat: 12.2958, lng: 76.6394, zoom: 12, famousFor: 'Mysore Pak, Mysore Masala Dosa' },
      { name: 'Mangaluru', lat: 12.9141, lng: 74.8560, zoom: 12, famousFor: 'Ghee Roast, Neer Dosa, Seafood' },
    ],
  },
  {
    state: 'Telangana',
    emoji: '🕌',
    region: 'South',
    capital: 'Hyderabad',
    cities: [
      { name: 'Hyderabad', lat: 17.3850, lng: 78.4867, zoom: 12, famousFor: 'Hyderabadi Dum Biryani, Haleem, Irani Chai' },
      { name: 'Warangal', lat: 17.9689, lng: 79.5941, zoom: 12, famousFor: 'Telangana Spiced Curries, Sarva Pindi' },
    ],
  },
  {
    state: 'Tamil Nadu',
    emoji: '🛕',
    region: 'South',
    capital: 'Chennai',
    cities: [
      { name: 'Chennai', lat: 13.0827, lng: 80.2707, zoom: 12, famousFor: 'Murugan Idli, Filter Kaapi, Chettinad Biryani' },
      { name: 'Madurai', lat: 9.9252, lng: 78.1198, zoom: 12, famousFor: 'Jigarthanda, Kari Dosa, Bun Parotta' },
      { name: 'Coimbatore', lat: 11.0168, lng: 76.9558, zoom: 12, famousFor: 'Kongu Nadu Cuisine, Crispy Vadas' },
    ],
  },
  {
    state: 'West Bengal',
    emoji: '🌉',
    region: 'East',
    capital: 'Kolkata',
    cities: [
      { name: 'Kolkata', lat: 22.5726, lng: 88.3639, zoom: 12, famousFor: 'Kolkata Biryani with Aloo, Kathi Rolls, Rosogolla' },
      { name: 'Darjeeling', lat: 27.0410, lng: 88.2663, zoom: 12, famousFor: 'Darjeeling Tea, Steamed Momos, Thukpa' },
      { name: 'Siliguri', lat: 26.7271, lng: 88.3953, zoom: 12, famousFor: 'Tibetan Street Food, Bengali Sweets' },
    ],
  },
  {
    state: 'Rajasthan',
    emoji: '🏰',
    region: 'North',
    capital: 'Jaipur',
    cities: [
      { name: 'Jaipur', lat: 26.9124, lng: 75.7873, zoom: 12, famousFor: 'Dal Baati Churma, Pyaz Kachori, Ghewar' },
      { name: 'Udaipur', lat: 24.5854, lng: 73.7125, zoom: 12, famousFor: 'Lakeside Thali, Gatte ki Sabzi' },
      { name: 'Jodhpur', lat: 26.2389, lng: 73.0243, zoom: 12, famousFor: 'Makhaniya Lassi, Mirchi Bada, Mawa Kachori' },
    ],
  },
  {
    state: 'Gujarat',
    emoji: '🪁',
    region: 'West',
    capital: 'Gandhinagar',
    cities: [
      { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714, zoom: 12, famousFor: 'Gujarati Thali, Khaman Dhokla, Fafda Jalebi' },
      { name: 'Surat', lat: 21.1702, lng: 72.8311, zoom: 12, famousFor: 'Locho, Surati Undhiyu, Ghari Sweets' },
      { name: 'Vadodara', lat: 22.3072, lng: 73.1812, zoom: 12, famousFor: 'Sev Usal, Bhakarwadi, Kathiyawadi Thali' },
    ],
  },
  {
    state: 'Uttar Pradesh',
    emoji: '🪶',
    region: 'North',
    capital: 'Lucknow',
    cities: [
      { name: 'Lucknow', lat: 26.8467, lng: 80.9462, zoom: 12, famousFor: 'Tunday Galouti Kebabs, Awadhi Biryani, Sheermal' },
      { name: 'Varanasi', lat: 25.3176, lng: 82.9739, zoom: 12, famousFor: 'Banarasi Tamatar Chaat, Malaiyyo, Kachori Jalebi' },
      { name: 'Agra', lat: 27.1767, lng: 78.0081, zoom: 12, famousFor: 'Agra Petha, Bedmi Puri, Mughlai Delicacies' },
      { name: 'Kanpur', lat: 26.4499, lng: 80.3319, zoom: 12, famousFor: 'Thaggu ke Laddu, Badnam Kulfi, Sultani Dal' },
    ],
  },
  {
    state: 'Punjab',
    emoji: '🌾',
    region: 'North',
    capital: 'Chandigarh',
    cities: [
      { name: 'Amritsar', lat: 31.6340, lng: 74.8723, zoom: 12, famousFor: 'Amritsari Kulcha, Kesar Dhaba Dal, Lassi' },
      { name: 'Ludhiana', lat: 30.9010, lng: 75.8573, zoom: 12, famousFor: 'Tandoori Chicken, Sarson Da Saag & Makki Roti' },
      { name: 'Jalandhar', lat: 31.3260, lng: 75.5762, zoom: 12, famousFor: 'Chana Bhatura, Highway Dhaba Feasts' },
    ],
  },
  {
    state: 'Haryana & Chandigarh',
    emoji: '🌳',
    region: 'North',
    capital: 'Chandigarh',
    cities: [
      { name: 'Chandigarh', lat: 30.7333, lng: 76.7794, zoom: 12, famousFor: 'Pal Dhaba Butter Chicken, Sector 35 Cafés' },
      { name: 'Panchkula', lat: 30.6942, lng: 76.8606, zoom: 12, famousFor: 'Shivalik Foothill Dining & Street Bites' },
      { name: 'Murthal', lat: 29.0267, lng: 77.0689, zoom: 12, famousFor: 'Amrik Sukhdev White Butter Paranthas' },
    ],
  },
  {
    state: 'Kerala',
    emoji: '🌴',
    region: 'South',
    capital: 'Thiruvananthapuram',
    cities: [
      { name: 'Kochi', lat: 9.9312, lng: 76.2673, zoom: 12, famousFor: 'Malabar Chicken Biryani, Meen Curry, Appam' },
      { name: 'Thiruvananthapuram', lat: 8.5241, lng: 76.9366, zoom: 12, famousFor: 'Kerala Sadya, Boli & Payasam' },
      { name: 'Kozhikode', lat: 11.2588, lng: 75.7804, zoom: 12, famousFor: 'Calicut Halwa, Banana Chips, Thalassery Biryani' },
    ],
  },
  {
    state: 'Goa',
    emoji: '🏖️',
    region: 'West',
    capital: 'Panaji',
    cities: [
      { name: 'Goa', lat: 15.2993, lng: 74.1240, zoom: 11, famousFor: 'Goan Fish Curry, Prawns Balchao, Bebinca, Cafreal' },
      { name: 'Panaji', lat: 15.4909, lng: 73.8278, zoom: 12, famousFor: 'Fontainhas Cafés, Pork Vindaloo' },
      { name: 'Calangute', lat: 15.5432, lng: 73.7635, zoom: 12, famousFor: 'Beach Shacks, Infantaria Bakery Treats' },
    ],
  },
  {
    state: 'Madhya Pradesh',
    emoji: '🐅',
    region: 'Central',
    capital: 'Bhopal',
    cities: [
      { name: 'Indore', lat: 22.7196, lng: 75.8577, zoom: 12, famousFor: 'Sarafa Bazar, Chappan Dukan, Poha Jalebi' },
      { name: 'Bhopal', lat: 23.2599, lng: 77.4126, zoom: 12, famousFor: 'Bhopali Gosht Korma, Poha, Sulemani Chai' },
      { name: 'Gwalior', lat: 26.2183, lng: 78.1828, zoom: 12, famousFor: 'Bedai & Jalebi, Morena Gajak' },
    ],
  },
  {
    state: 'Bihar',
    emoji: '🌾',
    region: 'East',
    capital: 'Patna',
    cities: [
      { name: 'Patna', lat: 25.5941, lng: 85.1376, zoom: 12, famousFor: 'Champaran Ahuna Mutton, Litti Chokha' },
      { name: 'Gaya', lat: 24.7914, lng: 85.0002, zoom: 12, famousFor: 'Tilkut, Anarsa, Heritage Sweets' },
    ],
  },
  {
    state: 'Odisha',
    emoji: '☀️',
    region: 'East',
    capital: 'Bhubaneswar',
    cities: [
      { name: 'Bhubaneswar', lat: 20.2961, lng: 85.8245, zoom: 12, famousFor: 'Dalma, Chena Poda, Machha Besara' },
      { name: 'Puri', lat: 19.8135, lng: 85.8312, zoom: 12, famousFor: 'Chhappan Bhog, Khaja, Coastal Seafood' },
    ],
  },
  {
    state: 'Assam & North East',
    emoji: '🦏',
    region: 'North-East',
    capital: 'Guwahati',
    cities: [
      { name: 'Guwahati', lat: 26.1445, lng: 91.7362, zoom: 12, famousFor: 'Assamese Khaar, Masor Tenga, Duck Roast' },
      { name: 'Shillong', lat: 25.5788, lng: 91.8933, zoom: 12, famousFor: 'Khasi Jadoh, Pork with Bamboo Shoot, Momos' },
    ],
  },
  {
    state: 'Jammu & Kashmir',
    emoji: '🏔️',
    region: 'North',
    capital: 'Srinagar',
    cities: [
      { name: 'Srinagar', lat: 34.0837, lng: 74.7973, zoom: 12, famousFor: 'Authentic 36-Course Wazwan, Kahwa, Gushtaba' },
      { name: 'Jammu', lat: 32.7266, lng: 74.8570, zoom: 12, famousFor: 'Rajma Chawal, Kaladi Kulcha, Chocolate Barfi' },
    ],
  },
  {
    state: 'Uttarakhand',
    emoji: '⛰️',
    region: 'North',
    capital: 'Dehradun',
    cities: [
      { name: 'Dehradun', lat: 30.3165, lng: 78.0322, zoom: 12, famousFor: 'Bakery Rusks, Garhwali Kafuli, Bun Tikki' },
      { name: 'Rishikesh', lat: 30.0869, lng: 78.2676, zoom: 12, famousFor: 'Chotiwala Satvik Thali, Organic Vegan Cafés' },
      { name: 'Mussoorie', lat: 30.4598, lng: 78.0644, zoom: 12, famousFor: 'Mall Road Omelettes, Himalayan Pastries' },
    ],
  },
  {
    state: 'Himachal Pradesh',
    emoji: '🌲',
    region: 'North',
    capital: 'Shimla',
    cities: [
      { name: 'Shimla', lat: 31.1048, lng: 77.1734, zoom: 12, famousFor: 'Himachali Dham, Siddu with Ghee, Chana Madra' },
      { name: 'Manali', lat: 32.2432, lng: 77.1892, zoom: 12, famousFor: 'Trout Fish, Apple Crumble, Tibetan Cafés' },
    ],
  },
  {
    state: 'Andhra Pradesh',
    emoji: '🌶️',
    region: 'South',
    capital: 'Amaravati',
    cities: [
      { name: 'Visakhapatnam', lat: 17.6868, lng: 83.2185, zoom: 12, famousFor: 'Vizag Seafood, Spicy Royyalu Vepudu, Gongura Rice' },
      { name: 'Vijayawada', lat: 16.5062, lng: 80.6480, zoom: 12, famousFor: 'Andhra Meals on Banana Leaf, Pulihora' },
    ],
  },
  {
    state: 'Jharkhand',
    emoji: '⛏️',
    region: 'East',
    capital: 'Ranchi',
    cities: [
      { name: 'Ranchi', lat: 23.3441, lng: 85.3096, zoom: 12, famousFor: 'Dhuska with Ghugni, Thekua, Bamboo Curry' },
      { name: 'Jamshedpur', lat: 22.8046, lng: 86.2029, zoom: 12, famousFor: 'Steel City Rolls, Street Chaat' },
    ],
  },
  {
    state: 'Chhattisgarh',
    emoji: '🌾',
    region: 'Central',
    capital: 'Raipur',
    cities: [
      { name: 'Raipur', lat: 21.2514, lng: 81.6296, zoom: 12, famousFor: 'Chila, Fara, Bafauri, Dubki Kadhi' },
    ],
  },
];

// Flat city lookup dictionary for fast coordinates & metadata retrieval
const CITY_METADATA = {};
ALL_INDIA_STATES.forEach((s) => {
  s.cities.forEach((c) => {
    CITY_METADATA[c.name] = {
      lat: c.lat,
      lng: c.lng,
      zoom: c.zoom || 12,
      state: s.state,
      famousFor: c.famousFor,
      emoji: s.emoji,
      region: s.region,
    };
  });
});

/**
 * GET /api/states handler
 * Returns all Indian states categorized by region with famous cities & food culture
 */
async function statesHandler(req, res) {
  try {
    const totalAllIndia = await Restaurant.countDocuments({ isAcceptingOrders: true });
    
    // Enrich with live restaurant counts
    const enrichedStates = await Promise.all(
      ALL_INDIA_STATES.map(async (st) => {
        const enrichedCities = await Promise.all(
          st.cities.map(async (city) => {
            const count = await Restaurant.countDocuments({ city: city.name, isAcceptingOrders: true });
            return {
              ...city,
              restaurantCount: count,
            };
          })
        );
        const stateTotal = enrichedCities.reduce((sum, c) => sum + c.restaurantCount, 0);
        return {
          ...st,
          totalRestaurants: stateTotal,
          cities: enrichedCities,
        };
      })
    );

    res.json({
      success: true,
      totalRestaurants: totalAllIndia,
      totalStates: ALL_INDIA_STATES.length,
      data: enrichedStates,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/cities handler
 * Returns supported cities with restaurant count & geographic coordinates
 */
async function citiesHandler(req, res) {
  try {
    const totalAllIndia = await Restaurant.countDocuments({ isAcceptingOrders: true });
    
    // Get unique city names present in database or famous cities list
    const cityNames = Object.keys(CITY_METADATA);
    const cityData = await Promise.all(
      cityNames.map(async (cityName) => {
        const count = await Restaurant.countDocuments({ city: cityName, isAcceptingOrders: true });
        const meta = CITY_METADATA[cityName] || { lat: 20.5937, lng: 78.9629, zoom: 11, state: 'India' };
        return {
          name: cityName,
          restaurantCount: count,
          lat: meta.lat,
          lng: meta.lng,
          zoom: meta.zoom,
          state: meta.state,
          famousFor: meta.famousFor,
          emoji: meta.emoji,
          region: meta.region,
        };
      })
    );

    res.json({
      success: true,
      totalRestaurants: totalAllIndia,
      data: cityData,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

router.get('/states', statesHandler);
router.get('/', citiesHandler);

module.exports = router;
module.exports.statesHandler = statesHandler;
module.exports.citiesHandler = citiesHandler;
module.exports.ALL_INDIA_STATES = ALL_INDIA_STATES;
module.exports.CITY_METADATA = CITY_METADATA;

