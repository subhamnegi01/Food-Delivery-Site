/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Frontend Application (Vanilla JS SPA)
 * ═══════════════════════════════════════════════════════════════════════════════
 */

(function () {
  'use strict';

  // ─── API Base ─────────────────────────────────────────────────────────────
  const IS_STATIC_PREVIEW = window.location.protocol === 'file:' || ['5500', '5501', '5502', '8080', '8000'].includes(window.location.port);
  const API = IS_STATIC_PREVIEW ? 'http://localhost:5000/api' : '/api';

  // ─── Per-User Storage Helpers ────────────────────────────────────────────
  function emptyCart() {
    return { restaurantId: '', restaurantName: '', restaurantSlug: '', items: [] };
  }

  function getUserKey(user) {
    const u = user !== undefined ? user : state.user;
    if (!u) return '';
    return String(u.id || u._id || u.email || '').trim().toLowerCase();
  }

  function getCartStorageKey(user) {
    const uid = getUserKey(user);
    return uid ? `kh_cart_${uid}` : '';
  }

  function sanitizeCartData(raw) {
    if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) {
      return emptyCart();
    }
    const cleanItems = raw.items
      .filter((i) => i && i.name && Number(i.quantity) > 0)
      .map((i, idx) => ({
        _id: String(i._id || i.menuItemId || `item_${idx}`),
        name: String(i.name).trim(),
        price: Math.max(0, Number(i.price) || 0),
        isVeg: i.isVeg !== false,
        quantity: Math.max(1, Math.min(50, parseInt(i.quantity, 10) || 1)),
      }));

    if (cleanItems.length === 0) return emptyCart();
    return {
      restaurantId: String(raw.restaurantId || ''),
      restaurantName: String(raw.restaurantName || ''),
      restaurantSlug: String(raw.restaurantSlug || ''),
      items: cleanItems,
    };
  }

  function loadUserCartFromLocal(user) {
    const key = getCartStorageKey(user);
    if (!key) return emptyCart();
    try {
      return sanitizeCartData(JSON.parse(localStorage.getItem(key) || 'null'));
    } catch (_) {
      return emptyCart();
    }
  }

  // Clear legacy shared cart/guest storage keys so users stay strictly isolated
  localStorage.removeItem('kh_cart');
  localStorage.removeItem('kh_guest_order_ids');

  const initialUser = JSON.parse(localStorage.getItem('kh_user') || 'null');
  const initialToken = localStorage.getItem('kh_token') || '';

  // ─── State ────────────────────────────────────────────────────────────────
  const state = {
    currentCity: localStorage.getItem('kh_city') || 'Delhi NCR',
    currentPage: 'home',
    restaurants: [],
    currentRestaurant: null,
    cart: initialUser && initialToken ? loadUserCartFromLocal(initialUser) : emptyCart(),
    user: initialUser,
    token: initialToken,
    lastCheckoutUserKey: initialUser && initialToken ? getUserKey(initialUser) : '',
    pagination: { page: 1, pages: 1, total: 0 },
    sort: 'rating',
    vegOnly: false,
    cuisineFilter: '',
    minRating: 0,
    costRange: 'all',
    searchQuery: '',
    allStates: [],
    allCities: [],
    selectedRegion: 'All',
    stateSearchQuery: '',
    paymentMethod: 'UPI',
    promoCode: '',
    promoDiscount: 0,
    freeDeliveryPromo: false,
    lastOrder: null,
    orders: [],
    ordersFilter: 'all',
    highlightedOrderId: '',
    ordersPollTimer: null,
    ordersEtaTimer: null,
    pendingCartAdd: null,
    pendingPostLogin: '',
  };

  // ─── City Data (All India, 23 States & 50+ Famous Cities) ──────────────────
  const CITY_EMOJIS = {
    'All India': '🇮🇳',
    'Delhi NCR': '🏛️',
    'Noida': '🏢',
    'Gurgaon': '🏙️',
    'Mumbai': '🌊',
    'Pune': '🏔️',
    'Nagpur': '🍊',
    'Nashik': '🍇',
    'Bengaluru': '💻',
    'Mysuru': '🫓',
    'Mangaluru': '🍤',
    'Hyderabad': '🕌',
    'Warangal': '🏛️',
    'Chennai': '🛕',
    'Madurai': '🍧',
    'Coimbatore': '🌴',
    'Kolkata': '🌉',
    'Darjeeling': '🍵',
    'Siliguri': '🥟',
    'Jaipur': '🏰',
    'Udaipur': '🏰',
    'Jodhpur': '🏜️',
    'Ahmedabad': '🪁',
    'Surat': '🧵',
    'Vadodara': '🏛️',
    'Lucknow': '🪶',
    'Varanasi': '🪔',
    'Agra': '🕌',
    'Kanpur': '🥮',
    'Amritsar': '🌾',
    'Ludhiana': '🍗',
    'Jalandhar': '🫓',
    'Chandigarh': '🌳',
    'Panchkula': '🏞️',
    'Murthal': '🧈',
    'Kochi': '🌴',
    'Thiruvananthapuram': '🥥',
    'Kozhikode': '🍌',
    'Goa': '🏖️',
    'Panaji': '⛪',
    'Calangute': '🏄',
    'Indore': '🐅',
    'Bhopal': '☕',
    'Gwalior': '🏰',
    'Patna': '🌾',
    'Gaya': '🪔',
    'Bhubaneswar': '☀️',
    'Puri': '🛕',
    'Guwahati': '🦏',
    'Shillong': '🌧️',
    'Srinagar': '🏔️',
    'Jammu': '⛰️',
    'Dehradun': '⛰️',
    'Rishikesh': '🧘',
    'Mussoorie': '🌲',
    'Shimla': '🌲',
    'Manali': '❄️',
    'Visakhapatnam': '🌶️',
    'Vijayawada': '🍛',
    'Ranchi': '⛏️',
    'Jamshedpur': '🏭',
    'Raipur': '🌾',
  };

  const CUISINE_DATA = [
    { name: 'Biryani',      emoji: '🍚', img: 'images/cuisines/01-biryani.png?v=2' },
    { name: 'Pizza',        emoji: '🍕', img: 'images/cuisines/02-pizza.png?v=2' },
    { name: 'North Indian', emoji: '🍛', img: 'images/cuisines/03-north-indian.png?v=2' },
    { name: 'Rolls',        emoji: '🌯', img: 'images/cuisines/04-rolls.png?v=2' },
    { name: 'Burgers',      emoji: '🍔', img: 'images/cuisines/05-burgers.png?v=2' },
    { name: 'Chinese',      emoji: '🥡', img: 'images/cuisines/06-chinese.png?v=2' },
    { name: 'Desserts',     emoji: '🧁', img: 'images/cuisines/desserts.png?v=2' },
    { name: 'Fast Food',    emoji: '🍟', img: 'images/cuisines/fast-food.png?v=2' },
    { name: 'Mughlai',      emoji: '🥘', img: 'images/cuisines/Mughlai.png?v=2' },
    { name: 'Beverages',    emoji: '🥤', img: 'images/cuisines/Beverages.png?v=2' },
    { name: 'Italian',      emoji: '🍝', img: 'images/cuisines/itlain.png?v=2' },
  ];

  const FOOD_EMOJIS_BY_CUISINE = {
    'Biryani': '🍚', 'Pizza': '🍕', 'North Indian': '🍛', 'Rolls': '🌯',
    'Burgers': '🍔', 'Chinese': '🥡', 'Desserts': '🧁', 'Fast Food': '🍟',
    'Mughlai': '🥘', 'Beverages': '🥤', 'Italian': '🍝', 'Asian': '🍜',
    'American': '🍔', 'Breads': '🫓', 'Rice & Biryani': '🍚',
    'Starters': '🥗', 'Main Course': '🍽️', 'Combos': '🍱', 'Sides': '🥗', 'Snacks': '🍿',
  };

  function slugifyDishName(name) {
    return String(name || '')
      .toLowerCase()
      .replace(/\([^)]*\)/g, '')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  const DISH_IMAGE_SLUGS = new Set([
    'aam-panna', 'aloo-tikki-roll', 'amritsari-kulcha-with-chole', 'andhra-chicken-biryani', 'appam',
    'ashrafi-kulfi-slice', 'badam-milk', 'basket-chaat-special', 'bebinca-with-vanilla-ice-cream',
    'beef-roast-puttu', 'belgian-chocolate-brownie', 'belgian-chocolate-mousse-cake',
    'bun-maska-and-irani-chai', 'butter-chicken', 'butter-garlic-naan', 'calamari-butter-garlic',
    'camp-special-chicken-biryani', 'caramel-custard', 'caramel-pudding', 'cheese-burst-masala-dosa',
    'cheesecake-slice-blueberry', 'chelo-kebab-platter', 'chettinad-chicken-masala', 'chicken-65',
    'chicken-bbq-pizza', 'chicken-bhuna-roll', 'chicken-chaap', 'chicken-fried-rice',
    'chicken-manchurian', 'chicken-masala-dastarkhwan', 'chicken-patty-veg-patty',
    'chicken-rumali-roll', 'chicken-sizzler', 'chicken-tikka-roll', 'chicken-xacuti', 'chilli-paneer',
    'choco-puttu', 'chocolate-cheese-toast-sandwich', 'chocolate-lava-cake', 'chole-bhature',
    'classic-cherupayaru-puttu-combo', 'classic-smash-burger', 'classic-tiramisu',
    'cold-coffee-with-ice-cream', 'cold-coffee', 'crispy-chilli-honey-chicken',
    'crispy-fried-prawns', 'dal-baati-churma-platter', 'dal-makhani-desi-ghee', 'dal-makhani',
    'darjeeling-first-flush-tea', 'degree-filter-coffee', 'dim-sum-basket', 'double-ka-meetha',
    'egg-double-roll', 'english-breakfast-platter', 'famous-butter-chicken', 'farmhouse-pizza',
    'firni', 'fort-kochi-bruschetta', 'fresh-lime-soda', 'garlic-breadsticks', 'garlic-butter-naan',
    'garlic-naan', 'ghee-podi-masala-dosa', 'goan-fish-curry-thali', 'goan-pork-vindaloo',
    'gourmet-double-truffle-burger', 'grand-heritage-gujarati-thali',
    'gujarati-dal-and-steamed-rice', 'gulab-halwa', 'gulab-jamun', 'gwalior-dosa', 'haleem',
    'handi-chicken-curry', 'handi-mutton-biryani', 'hyderabadi-chicken-dum-biryani',
    'iced-latte-macchiato', 'imarti-with-rabri', 'infantaria-club-sandwich', 'irani-chai',
    'jigarthanda', 'kadai-paneer', 'kathiyawadi-thali', 'kerala-fish-curry',
    'kerala-spiced-cold-brew', 'kesar-shrikhand', 'khandvi-and-dhokla-platter', 'koli-varuval',
    'kolkata-special-mutton-biryani', 'laal-maas-special', 'lassi-patiala', 'loaded-fries',
    'lucknowi-chicken-biryani', 'lucknowi-malai-paan', 'malabar-chicken-biryani', 'malli-poo-idli',
    'mango-lassi', 'masala-chaas', 'mawa-kachori', 'medhu-vada', 'mediterranean-roast-veg-pasta',
    'mirchi-vada', 'moong-dal-halwa', 'mutton-biryani', 'mutton-boti-kebab',
    'mutton-galawati-kebab', 'mutton-kheema-ghotala', 'mutton-korma-special', 'mutton-rogan-josh',
    'mutton-seekh-kebab', 'mysore-cheese-masala-dosa', 'nutella-frappe', 'nutella-shake',
    'oreo-shake', 'original-galouti-kebab', 'osmania-biscuit', 'pan-fried-cantonese-noodles',
    'paneer-65', 'paneer-butter-masala', 'paneer-chole-bhature', 'paneer-crunch-burger',
    'paneer-ghewar', 'paneer-tikka-biryani', 'paneer-tikka-roll', 'paneer-tikka',
    'papdi-chaat-delux', 'paradise-special-chicken-biryani', 'pastel-de-nata', 'phirni-in-sakora',
    'phirni', 'prawns-balchao', 'prawns-rava-fry', 'prawns-roast', 'ras-malai',
    'red-velvet-jar-cake', 'royal-rajasthani-thali', 'rum-ball', 'seeraga-samba-mutton-biryani',
    'serradura', 'shah-ghouse-special-biryani', 'shahi-tukda', 'sheermal', 'special-masala-dosa',
    'special-pyaz-kachori', 'special-rajbhog', 'thai-iced-tea',
    'traditional-goan-poi-with-omelette', 'ulte-tawe-ka-paratha', 'veg-biryani', 'veg-cutlet',
    'veg-hakka-noodles', 'veg-manchow-soup', 'veg-spring-rolls', 'virgin-mojito',
    'warm-chocolate-fudge-cake', 'wood-fired-margherita-pizza',
  ]);

  const DISH_IMAGE_KEYWORDS = [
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
    [/noodles|chow/i, 'veg-hakka-noodles'],
    [/fried rice/i, 'chicken-fried-rice'],
    [/manchurian/i, 'chicken-manchurian'],
    [/spring roll/i, 'veg-spring-rolls'],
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

  function getDishImage(item) {
    if (!item) return '';
    if (typeof item === 'object' && item.image && /^(\/|https?:)/.test(item.image)) {
      return item.image;
    }
    const name = typeof item === 'string' ? item : (item.name || '');
    const category = typeof item === 'object' ? (item.category || '') : '';
    const slug = slugifyDishName(name);
    if (slug && DISH_IMAGE_SLUGS.has(slug)) {
      return `/images/dishes/${slug}.jpg`;
    }
    const text = `${name} ${category}`;
    for (const [regex, fallbackSlug] of DISH_IMAGE_KEYWORDS) {
      if (regex.test(text) && DISH_IMAGE_SLUGS.has(fallbackSlug)) {
        return `/images/dishes/${fallbackSlug}.jpg`;
      }
    }
    return '';
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const RESTAURANT_IMAGES_BY_SLUG = {
    // Mumbai
    'saffron-spice-mumbai': 'images/restaurants/16-indian-boho-restaurant.jpg',
    'bombay-burger-co-mumbai': 'images/restaurants/08-modern-cafe.jpg',
    'chinese-wok-mumbai': 'images/restaurants/05-asian-lantern-restaurant.jpg',

    // Delhi NCR
    'biryani-blues-delhi': 'images/restaurants/12-royal-mughlai-dining.jpg',
    'pizza-planet-delhi': 'images/restaurants/17-pizza-house-interior.jpg',
    'delhi-rolls-company': 'images/restaurants/10-contemporary-bistro.jpg',

    // Bengaluru
    'meghana-foods-bengaluru': 'images/restaurants/03-modern-family-dining.jpg',
    'green-leaf-bengaluru': 'images/restaurants/07-green-botanical-cafe.jpg',
    'dessertz-factory-bengaluru': 'images/restaurants/14-cozy-cafe.jpg',

    // Hyderabad
    'paradise-biryani-hyderabad': 'images/restaurants/11-hotel-fine-dining.jpg',
    'shah-ghouse-hyderabad': 'images/restaurants/02-rooftop-dining.jpg',
    'chutneys-hyderabad': 'images/restaurants/15-elegant-dining.jpg',

    // Kolkata
    'arsalan-kolkata': 'images/restaurants/12-royal-mughlai-dining.jpg',
    'peter-cat-kolkata': 'images/restaurants/09-woodland-dining.jpg',
    'flurys-kolkata': 'images/restaurants/14-cozy-cafe.jpg',

    // Chennai
    'murugan-idli-chennai': 'images/restaurants/03-modern-family-dining.jpg',
    'anjappar-chennai': 'images/restaurants/16-indian-boho-restaurant.jpg',
    'the-cascade-chennai': 'images/restaurants/18-sushi-restaurant.jpg',

    // Pune
    'goodluck-cafe-pune': 'images/restaurants/08-modern-cafe.jpg',
    'vaishali-pune': 'images/restaurants/20-garden-restaurant.jpg',
    'george-restaurant-pune': 'images/restaurants/10-contemporary-bistro.jpg',

    // Jaipur
    'lmb-jaipur': 'images/restaurants/15-elegant-dining.jpg',
    'handi-jaipur': 'images/restaurants/12-royal-mughlai-dining.jpg',
    'rawat-jaipur': 'images/restaurants/07-green-botanical-cafe.jpg',

    // Ahmedabad
    'agashiye-ahmedabad': 'images/restaurants/02-rooftop-dining.jpg',
    'gordhan-thal-ahmedabad': 'images/restaurants/03-modern-family-dining.jpg',
    'manek-chowk-ahmedabad': 'images/restaurants/04-urban-terrace.jpg',

    // Chandigarh
    'pal-dhaba-chandigarh': 'images/restaurants/09-woodland-dining.jpg',
    'nik-bakers-chandigarh': 'images/restaurants/14-cozy-cafe.jpg',
    'gopal-sweets-chandigarh': 'images/restaurants/10-contemporary-bistro.jpg',

    // Lucknow
    'tunday-kababi-lucknow': 'images/restaurants/12-royal-mughlai-dining.jpg',
    'dastarkhwan-lucknow': 'images/restaurants/16-indian-boho-restaurant.jpg',
    'chhappan-bhog-lucknow': 'images/restaurants/07-green-botanical-cafe.jpg',

    // Kochi
    'paragon-kochi': 'images/restaurants/11-hotel-fine-dining.jpg',
    'kashi-cafe-kochi': 'images/restaurants/01-garden-bistro.jpg',
    'dhe-puttu-kochi': 'images/restaurants/20-garden-restaurant.jpg',

    // Goa
    'fishermans-wharf-goa': 'images/restaurants/06-sunset-rooftop.jpg',
    'martins-corner-goa': 'images/restaurants/20-garden-restaurant.jpg',
    'infantaria-goa': 'images/restaurants/13-italian-brick-bistro.jpg',
  };

  const RESTAURANT_IMAGES_BY_CUISINE = {
    'Biryani': 'images/restaurants/12-royal-mughlai-dining.jpg',
    'Pizza': 'images/restaurants/17-pizza-house-interior.jpg',
    'Italian': 'images/restaurants/13-italian-brick-bistro.jpg',
    'North Indian': 'images/restaurants/16-indian-boho-restaurant.jpg',
    'Mughlai': 'images/restaurants/12-royal-mughlai-dining.jpg',
    'Burgers': 'images/restaurants/08-modern-cafe.jpg',
    'Fast Food': 'images/restaurants/08-modern-cafe.jpg',
    'Chinese': 'images/restaurants/05-asian-lantern-restaurant.jpg',
    'Asian': 'images/restaurants/18-sushi-restaurant.jpg',
    'Desserts': 'images/restaurants/14-cozy-cafe.jpg',
    'Beverages': 'images/restaurants/14-cozy-cafe.jpg',
    'Rolls': 'images/restaurants/10-contemporary-bistro.jpg',
  };

  const FALLBACK_RESTAURANTS = [
    { name: 'Biryani Blues', slug: 'biryani-blues-delhi', city: 'Delhi NCR', rating: 4.3, deliveryTimeMinutes: '30-40', costForTwo: 450, cuisineTags: ['Biryani', 'North Indian', 'Mughlai'], isVegOnly: false, isFeatured: true },
    { name: 'Pizza Planet', slug: 'pizza-planet-delhi', city: 'Delhi NCR', rating: 4.1, deliveryTimeMinutes: '20-30', costForTwo: 550, cuisineTags: ['Pizza', 'Fast Food', 'Italian'], isVegOnly: false, isFeatured: false },
    { name: 'Delhi Rolls Company', slug: 'delhi-rolls-company', city: 'Delhi NCR', rating: 4.0, deliveryTimeMinutes: '15-25', costForTwo: 300, cuisineTags: ['Rolls', 'Fast Food', 'North Indian'], isVegOnly: false, isFeatured: false },
    { name: 'Saffron Spice Kitchen', slug: 'saffron-spice-mumbai', city: 'Mumbai', rating: 4.5, deliveryTimeMinutes: '35-45', costForTwo: 800, cuisineTags: ['North Indian', 'Mughlai', 'Biryani'], isVegOnly: false, isFeatured: true },
    { name: 'Bombay Burger Co.', slug: 'bombay-burger-co-mumbai', city: 'Mumbai', rating: 4.2, deliveryTimeMinutes: '25-35', costForTwo: 500, cuisineTags: ['Burgers', 'Fast Food', 'American'], isVegOnly: false, isFeatured: false },
    { name: 'Chinese Wok Express', slug: 'chinese-wok-mumbai', city: 'Mumbai', rating: 3.9, deliveryTimeMinutes: '20-30', costForTwo: 400, cuisineTags: ['Chinese', 'Asian', 'Fast Food'], isVegOnly: false, isFeatured: false },
    { name: 'Meghana Foods', slug: 'meghana-foods-bengaluru', city: 'Bengaluru', rating: 4.6, deliveryTimeMinutes: '25-35', costForTwo: 500, cuisineTags: ['Biryani', 'North Indian', 'Chinese'], isVegOnly: false, isFeatured: true },
    { name: 'Green Leaf Pure Veg', slug: 'green-leaf-bengaluru', city: 'Bengaluru', rating: 4.3, deliveryTimeMinutes: '20-30', costForTwo: 350, cuisineTags: ['North Indian', 'Desserts', 'Beverages'], isVegOnly: true, isFeatured: false },
    { name: 'Dessertz Factory', slug: 'dessertz-factory-bengaluru', city: 'Bengaluru', rating: 4.4, deliveryTimeMinutes: '15-25', costForTwo: 400, cuisineTags: ['Desserts', 'Beverages', 'Fast Food'], isVegOnly: true, hasPromotions: true, isFeatured: false },
    { name: 'Paradise Biryani', slug: 'paradise-biryani-hyderabad', city: 'Hyderabad', rating: 4.7, deliveryTimeMinutes: '30-40', costForTwo: 600, cuisineTags: ['Biryani', 'North Indian', 'Mughlai'], isVegOnly: false, isFeatured: true },
    { name: 'Shah Ghouse Café', slug: 'shah-ghouse-hyderabad', city: 'Hyderabad', rating: 4.4, deliveryTimeMinutes: '25-35', costForTwo: 500, cuisineTags: ['Biryani', 'Rolls', 'North Indian'], isVegOnly: false, isFeatured: false },
    { name: 'Chutneys', slug: 'chutneys-hyderabad', city: 'Hyderabad', rating: 4.2, deliveryTimeMinutes: '20-30', costForTwo: 350, cuisineTags: ['North Indian', 'Chinese', 'Desserts'], isVegOnly: true, isFeatured: false },
    { name: 'Arsalan Restaurant', slug: 'arsalan-kolkata', city: 'Kolkata', rating: 4.6, deliveryTimeMinutes: '30-40', costForTwo: 550, cuisineTags: ['Biryani', 'Mughlai', 'North Indian'], isVegOnly: false, isFeatured: true },
    { name: 'Peter Cat', slug: 'peter-cat-kolkata', city: 'Kolkata', rating: 4.5, deliveryTimeMinutes: '35-45', costForTwo: 850, cuisineTags: ['North Indian', 'Mughlai'], isVegOnly: false, isFeatured: true },
    { name: 'Flurys Tearoom & Bakery', slug: 'flurys-kolkata', city: 'Kolkata', rating: 4.4, deliveryTimeMinutes: '20-30', costForTwo: 600, cuisineTags: ['Desserts', 'Fast Food', 'Beverages'], isVegOnly: true, isFeatured: false },
    { name: 'Murugan Idli Shop', slug: 'murugan-idli-chennai', city: 'Chennai', rating: 4.5, deliveryTimeMinutes: '20-30', costForTwo: 300, cuisineTags: ['Fast Food', 'Beverages', 'Starters'], isVegOnly: true, isFeatured: true },
    { name: 'Anjappar Chettinad Restaurant', slug: 'anjappar-chennai', city: 'Chennai', rating: 4.3, deliveryTimeMinutes: '30-40', costForTwo: 600, cuisineTags: ['Biryani', 'North Indian', 'Mughlai'], isVegOnly: false, isFeatured: false },
    { name: 'The Cascade Asian', slug: 'the-cascade-chennai', city: 'Chennai', rating: 4.2, deliveryTimeMinutes: '25-35', costForTwo: 700, cuisineTags: ['Chinese', 'Asian', 'Fast Food'], isVegOnly: false, isFeatured: false },
    { name: 'Vaishali Restaurant', slug: 'vaishali-pune', city: 'Pune', rating: 4.6, deliveryTimeMinutes: '20-30', costForTwo: 400, cuisineTags: ['Fast Food', 'Desserts', 'Beverages'], isVegOnly: true, isFeatured: true },
    { name: 'Goodluck Café', slug: 'goodluck-cafe-pune', city: 'Pune', rating: 4.4, deliveryTimeMinutes: '25-35', costForTwo: 450, cuisineTags: ['Rolls', 'Fast Food', 'Beverages'], isVegOnly: false, isFeatured: false },
    { name: 'George Restaurant', slug: 'george-restaurant-pune', city: 'Pune', rating: 4.3, deliveryTimeMinutes: '30-40', costForTwo: 700, cuisineTags: ['Biryani', 'North Indian', 'Mughlai'], isVegOnly: false, isFeatured: false },
    { name: 'LMB - Laxmi Misthan Bhandar', slug: 'lmb-jaipur', city: 'Jaipur', rating: 4.6, deliveryTimeMinutes: '25-35', costForTwo: 500, cuisineTags: ['North Indian', 'Desserts', 'Fast Food'], isVegOnly: true, isFeatured: true },
    { name: 'Handi Restaurant', slug: 'handi-jaipur', city: 'Jaipur', rating: 4.5, deliveryTimeMinutes: '30-40', costForTwo: 750, cuisineTags: ['Mughlai', 'Biryani', 'North Indian'], isVegOnly: false, isFeatured: false },
    { name: 'Rawat Mishthan Bhandar', slug: 'rawat-jaipur', city: 'Jaipur', rating: 4.4, deliveryTimeMinutes: '20-30', costForTwo: 350, cuisineTags: ['Fast Food', 'Desserts', 'Rolls'], isVegOnly: true, isFeatured: false },
  ];

  function getRestaurantCover(r) {
    if (r?.images?.cover && !r.images.cover.startsWith('http')) {
      return r.images.cover.replace(/^\//, '');
    }
    if (r?.slug && RESTAURANT_IMAGES_BY_SLUG[r.slug]) {
      return RESTAURANT_IMAGES_BY_SLUG[r.slug];
    }
    if (r?.images?.cover) {
      return r.images.cover;
    }
    const firstCuisine = r?.cuisineTags?.[0] || '';
    if (RESTAURANT_IMAGES_BY_CUISINE[firstCuisine]) {
      return RESTAURANT_IMAGES_BY_CUISINE[firstCuisine];
    }
    return 'images/restaurants/01-garden-bistro.jpg';
  }

  const CITY_COORDINATES = {
    'All India': { lat: 21.7679, lng: 78.8718, zoom: 5 },
    'Delhi NCR': { lat: 28.6139, lng: 77.2090, zoom: 12 },
    'Noida': { lat: 28.5355, lng: 77.3910, zoom: 12 },
    'Gurgaon': { lat: 28.4595, lng: 77.0266, zoom: 12 },
    'Mumbai': { lat: 19.0760, lng: 72.8777, zoom: 12 },
    'Pune': { lat: 18.5204, lng: 73.8567, zoom: 12 },
    'Nagpur': { lat: 21.1458, lng: 79.0882, zoom: 12 },
    'Nashik': { lat: 19.9975, lng: 73.7898, zoom: 12 },
    'Bengaluru': { lat: 12.9716, lng: 77.5946, zoom: 12 },
    'Mysuru': { lat: 12.2958, lng: 76.6394, zoom: 12 },
    'Mangaluru': { lat: 12.9141, lng: 74.8560, zoom: 12 },
    'Hyderabad': { lat: 17.3850, lng: 78.4867, zoom: 12 },
    'Warangal': { lat: 17.9689, lng: 79.5941, zoom: 12 },
    'Chennai': { lat: 13.0827, lng: 80.2707, zoom: 12 },
    'Madurai': { lat: 9.9252, lng: 78.1198, zoom: 12 },
    'Coimbatore': { lat: 11.0168, lng: 76.9558, zoom: 12 },
    'Kolkata': { lat: 22.5726, lng: 88.3639, zoom: 12 },
    'Darjeeling': { lat: 27.0410, lng: 88.2663, zoom: 12 },
    'Siliguri': { lat: 26.7271, lng: 88.3953, zoom: 12 },
    'Jaipur': { lat: 26.9124, lng: 75.7873, zoom: 12 },
    'Udaipur': { lat: 24.5854, lng: 73.7125, zoom: 12 },
    'Jodhpur': { lat: 26.2389, lng: 73.0243, zoom: 12 },
    'Ahmedabad': { lat: 23.0225, lng: 72.5714, zoom: 12 },
    'Surat': { lat: 21.1702, lng: 72.8311, zoom: 12 },
    'Vadodara': { lat: 22.3072, lng: 73.1812, zoom: 12 },
    'Lucknow': { lat: 26.8467, lng: 80.9462, zoom: 12 },
    'Varanasi': { lat: 25.3176, lng: 82.9739, zoom: 12 },
    'Agra': { lat: 27.1767, lng: 78.0081, zoom: 12 },
    'Kanpur': { lat: 26.4499, lng: 80.3319, zoom: 12 },
    'Amritsar': { lat: 31.6340, lng: 74.8723, zoom: 12 },
    'Ludhiana': { lat: 30.9010, lng: 75.8573, zoom: 12 },
    'Jalandhar': { lat: 31.3260, lng: 75.5762, zoom: 12 },
    'Chandigarh': { lat: 30.7333, lng: 76.7794, zoom: 12 },
    'Panchkula': { lat: 30.6942, lng: 76.8606, zoom: 12 },
    'Murthal': { lat: 29.0267, lng: 77.0689, zoom: 12 },
    'Kochi': { lat: 9.9312, lng: 76.2673, zoom: 12 },
    'Thiruvananthapuram': { lat: 8.5241, lng: 76.9366, zoom: 12 },
    'Kozhikode': { lat: 11.2588, lng: 75.7804, zoom: 12 },
    'Goa': { lat: 15.2993, lng: 74.1240, zoom: 11 },
    'Panaji': { lat: 15.4909, lng: 73.8278, zoom: 12 },
    'Calangute': { lat: 15.5432, lng: 73.7635, zoom: 12 },
    'Indore': { lat: 22.7196, lng: 75.8577, zoom: 12 },
    'Bhopal': { lat: 23.2599, lng: 77.4126, zoom: 12 },
    'Gwalior': { lat: 26.2183, lng: 78.1828, zoom: 12 },
    'Patna': { lat: 25.5941, lng: 85.1376, zoom: 12 },
    'Gaya': { lat: 24.7914, lng: 85.0002, zoom: 12 },
    'Bhubaneswar': { lat: 20.2961, lng: 85.8245, zoom: 12 },
    'Puri': { lat: 19.8135, lng: 85.8312, zoom: 12 },
    'Guwahati': { lat: 26.1445, lng: 91.7362, zoom: 12 },
    'Shillong': { lat: 25.5788, lng: 91.8933, zoom: 12 },
    'Srinagar': { lat: 34.0837, lng: 74.7973, zoom: 12 },
    'Jammu': { lat: 32.7266, lng: 74.8570, zoom: 12 },
    'Dehradun': { lat: 30.3165, lng: 78.0322, zoom: 12 },
    'Rishikesh': { lat: 30.0869, lng: 78.2676, zoom: 12 },
    'Mussoorie': { lat: 30.4598, lng: 78.0644, zoom: 12 },
    'Shimla': { lat: 31.1048, lng: 77.1734, zoom: 12 },
    'Manali': { lat: 32.2432, lng: 77.1892, zoom: 12 },
    'Visakhapatnam': { lat: 17.6868, lng: 83.2185, zoom: 12 },
    'Vijayawada': { lat: 16.5062, lng: 80.6480, zoom: 12 },
    'Ranchi': { lat: 23.3441, lng: 85.3096, zoom: 12 },
    'Jamshedpur': { lat: 22.8046, lng: 86.2029, zoom: 12 },
    'Raipur': { lat: 21.2514, lng: 81.6296, zoom: 12 },
  };

  // ─── Google Maps Disabled ────────────────────────────────────────────────

  // ─── Google Maps (Disabled) ─────────────────────────────────────────────
  const MapService = {
    init() { return Promise.resolve(); },
    initMainMap() {},
    initDetailMap() {},
    panMapToCity() {},
    highlightMarkerBySlug() {},
    setViewMode() {},
    setMainMapSource() {},
    setDetailMapTab() {},
    updateStatusUI() {},
  };

  // ─── DOM Refs ─────────────────────────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ─── Utilities ────────────────────────────────────────────────────────────

  function showToast(msg, type = 'success') {
    const container = $('#toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => { el.classList.add('fade-out'); }, 2400);
    setTimeout(() => { el.remove(); }, 2800);
  }

  function formatPrice(n) {
    return '₹' + Number(n).toLocaleString('en-IN');
  }

  function ratingClass(r) {
    if (r >= 4) return 'high';
    if (r >= 3) return 'medium';
    return 'low';
  }

  function isUserSignedIn() {
    return Boolean(state.user && state.token);
  }

  let cartSyncTimer = null;

  async function syncCartToServer(cartSnapshot, tokenAtSave) {
    if (!tokenAtSave) return;
    try {
      await fetch(`${API}/cart`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAtSave}`,
        },
        body: JSON.stringify(sanitizeCartData(cartSnapshot)),
        keepalive: true,
      });
    } catch (_) {
      // Offline fallback retains per-user localStorage cache
    }
  }

  function flushPendingCartSync() {
    if (!cartSyncTimer) return null;
    clearTimeout(cartSyncTimer);
    cartSyncTimer = null;
    if (!isUserSignedIn()) return null;
    return syncCartToServer(JSON.parse(JSON.stringify(sanitizeCartData(state.cart))), state.token);
  }

  function saveCart({ syncRemote = true, immediate = false } = {}) {
    const clean = sanitizeCartData(state.cart);
    state.cart = clean;
    const key = getCartStorageKey();
    if (key && isUserSignedIn()) {
      localStorage.setItem(key, JSON.stringify(clean));
    }
    updateCartBadge();

    if (syncRemote && isUserSignedIn()) {
      const tokenAtSave = state.token;
      const snapshot = JSON.parse(JSON.stringify(clean));
      clearTimeout(cartSyncTimer);
      if (immediate) {
        cartSyncTimer = null;
        syncCartToServer(snapshot, tokenAtSave);
      } else {
        cartSyncTimer = setTimeout(() => {
          cartSyncTimer = null;
          syncCartToServer(snapshot, tokenAtSave);
        }, 80);
      }
    }
  }

  async function fetchPersonalCart() {
    if (!isUserSignedIn()) return;
    const tokenAtFetch = state.token;
    try {
      const res = await apiFetch('/cart');
      if (state.token !== tokenAtFetch) return;
      state.cart = sanitizeCartData(res?.data);
      saveCart({ syncRemote: false });
      renderCartDrawer();
      rerenderMenuItems();
    } catch (_) {
      // Retain per-user localStorage cache when server is unreachable
    }
  }

  function applyAuthenticatedSessionCart(serverCartRaw) {
    clearTimeout(cartSyncTimer);
    cartSyncTimer = null;
    if (serverCartRaw !== undefined && serverCartRaw !== null) {
      state.cart = sanitizeCartData(serverCartRaw);
      saveCart({ syncRemote: false });
      renderCartDrawer();
      rerenderMenuItems();
    } else {
      state.cart = loadUserCartFromLocal(state.user);
      saveCart({ syncRemote: false });
      renderCartDrawer();
      rerenderMenuItems();
      fetchPersonalCart();
    }
  }

  function resetCheckoutFormInputs() {
    const clearIds = [
      '#pay-customer-name',
      '#pay-customer-phone',
      '#pay-address',
      '#pay-pincode',
      '#pay-instructions',
      '#pay-promo-input',
      '#pay-upi-id',
      '#pay-card-number',
      '#pay-card-name',
      '#pay-card-expiry',
      '#pay-card-cvv',
    ];
    clearIds.forEach((sel) => {
      const el = $(sel);
      if (el) {
        el.value = '';
        if (typeof el.setCustomValidity === 'function') {
          el.setCustomValidity('');
        }
      }
    });
    const pinHint = $('#pay-pincode-hint');
    if (pinHint) {
      pinHint.textContent = 'Enter 6-digit delivery PIN code';
      pinHint.className = 'form-hint';
    }
    const promoMsg = $('#pay-promo-msg');
    if (promoMsg) {
      promoMsg.textContent = '';
      promoMsg.className = 'form-hint';
    }
    const verifyBtn = $('#pay-verify-upi-btn');
    if (verifyBtn) {
      verifyBtn.classList.remove('verified');
      verifyBtn.textContent = 'Verify';
    }
    state.promoCode = '';
    state.promoDiscount = 0;
    state.freeDeliveryPromo = false;
  }

  function updateCartBadge() {
    const count = isUserSignedIn()
      ? state.cart.items.reduce((s, i) => s + i.quantity, 0)
      : 0;
    const badge = $('#cart-badge');
    if (badge) {
      badge.textContent = count;
      badge.classList.toggle('visible', count > 0);
    }
  }

  async function apiFetch(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
    const res = await fetch(`${API}${path}`, { cache: 'no-store', ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  // ─── Scroll Navbar ────────────────────────────────────────────────────────
  window.addEventListener('scroll', () => {
    $('#navbar').classList.toggle('scrolled', window.scrollY > 40);
  });

  // ═══════════════════════════════════════════════════════════════════════════
  //  CITY LOGIC
  // ═══════════════════════════════════════════════════════════════════════════

  async function loadCities() {
    try {
      const { data } = await apiFetch('/cities');
      renderCityGrid(data || []);
      renderCityDropdown(data || []);
    } catch (err) {
      console.error('Failed to load cities, using static fallback:', err);
      const fallback = Object.keys(CITY_EMOJIS).filter((n) => n !== 'All India').map((name) => {
        const count = FALLBACK_RESTAURANTS.filter((r) => r.city === name).length;
        return { name, restaurantCount: count };
      });
      renderCityGrid(fallback);
      renderCityDropdown(fallback);
    }
  }

  const TOP_8_FAMOUS_CITIES = [
    'Delhi NCR',
    'Mumbai',
    'Bengaluru',
    'Hyderabad',
    'Kolkata',
    'Chennai',
    'Pune',
    'Jaipur',
  ];

  const CITY_IMAGES = {
    'Delhi NCR': 'images/cities/delhi-ncr.png',
    'Mumbai': 'images/cities/mumbai.png',
    'Bengaluru': 'images/cities/bengaluru.png',
    'Hyderabad': 'images/cities/hyderabad.png',
    'Kolkata': 'images/cities/kolkata.png',
    'Chennai': 'images/cities/chennai.png',
    'Pune': 'images/cities/pune.png',
    'Jaipur': 'images/cities/jaipur.png',
  };

  function renderCityGrid(cities) {
    const grid = $('#city-grid');
    if (!grid) return;

    // Limit to only the 8 premier famous cities
    const top8Cities = TOP_8_FAMOUS_CITIES.map((name) => {
      const match = cities.find((c) => c.name.toLowerCase() === name.toLowerCase());
      return match || { name, restaurantCount: 0 };
    });

    grid.innerHTML = top8Cities.map((c) => `
      <div class="city-card ${state.currentCity === c.name ? 'active' : ''}" data-city="${c.name}">
        <div class="city-img-wrap">
          <img
            src="${CITY_IMAGES[c.name] || ''}"
            alt="${c.name}"
            class="city-image"
            onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"
          />
          <span class="city-emoji-fallback" style="display:none">${CITY_EMOJIS[c.name] || '🏙️'}</span>
        </div>
        <div class="city-name">${c.name}</div>
        <div class="city-count">${c.restaurantCount || 0} place${c.restaurantCount !== 1 ? 's' : ''}</div>
      </div>
    `).join('');

    grid.querySelectorAll('.city-card').forEach((card) => {
      card.addEventListener('click', () => selectCity(card.dataset.city));
    });
  }

  function renderCityDropdown(cities, searchQuery = '') {
    const dropdown = $('#city-dropdown');
    if (!dropdown) return;

    state.allCities = cities;
    const totalAcrossIndia = cities.reduce((sum, c) => sum + (c.restaurantCount || 0), 0);
    const q = (searchQuery || '').trim().toLowerCase();

    // Collect all unique cities across DB and States directory
    const allUniqueCities = [];
    const seenNames = new Set();

    // 1. First add the 8 famous cities in curated order
    TOP_8_FAMOUS_CITIES.forEach((name) => {
      const match = cities.find((c) => c.name.toLowerCase() === name.toLowerCase());
      allUniqueCities.push(match || { name, restaurantCount: 0 });
      seenNames.add(name.toLowerCase());
    });

    // 2. Add other cities from cities array
    cities.forEach((c) => {
      if (!seenNames.has(c.name.toLowerCase())) {
        allUniqueCities.push(c);
        seenNames.add(c.name.toLowerCase());
      }
    });

    // 3. Add famous cities from allStates if loaded
    if (state.allStates && state.allStates.length > 0) {
      state.allStates.forEach((st) => {
        st.cities.forEach((c) => {
          if (!seenNames.has(c.name.toLowerCase())) {
            allUniqueCities.push({
              name: c.name,
              state: st.state,
              restaurantCount: c.restaurantCount || 0,
              famousFor: c.famousFor || '',
            });
            seenNames.add(c.name.toLowerCase());
          }
        });
      });
    }

    // Partition into Top 8 Famous Cities and All Other Famous Cities
    const top8List = allUniqueCities.filter((c) => TOP_8_FAMOUS_CITIES.some((f) => f.toLowerCase() === c.name.toLowerCase()));
    const otherList = allUniqueCities.filter((c) => !TOP_8_FAMOUS_CITIES.some((f) => f.toLowerCase() === c.name.toLowerCase()));

    // Filter by search query if user typed something
    let filteredTop8 = top8List;
    let filteredOther = otherList;
    if (q) {
      filteredTop8 = top8List.filter((c) => 
        c.name.toLowerCase().includes(q) || 
        (c.state && c.state.toLowerCase().includes(q)) || 
        (c.famousFor && c.famousFor.toLowerCase().includes(q))
      );
      filteredOther = otherList.filter((c) => 
        c.name.toLowerCase().includes(q) || 
        (c.state && c.state.toLowerCase().includes(q)) || 
        (c.famousFor && c.famousFor.toLowerCase().includes(q))
      );
    }

    let html = `
      <div class="city-dd-search-wrap">
        <input type="text" id="city-dropdown-search-input" placeholder="Search city or state..." value="${searchQuery.replace(/"/g, '&quot;')}" autocomplete="off" />
      </div>
      <div class="city-dd-scroll-area" id="city-dd-scroll-area">
    `;

    if (filteredTop8.length > 0) {
      html += `<div class="city-dd-section-title">Top 8 Famous Cities (${filteredTop8.length})</div>`;
      html += filteredTop8.map((c) => `
        <button class="city-dropdown-item ${state.currentCity === c.name ? 'active' : ''}" data-city="${c.name}">
          ${CITY_IMAGES[c.name]
            ? `<img src="${CITY_IMAGES[c.name]}" alt="${c.name}" class="cdd-city-thumb" />`
            : `<span class="cdd-emoji">${CITY_EMOJIS[c.name] || '🏙️'}</span>`
          }
          <div class="cdd-info">
            <span class="cdd-name">${c.name}</span>
            <span class="cdd-sub">${c.restaurantCount} restaurant${c.restaurantCount !== 1 ? 's' : ''} ${c.state ? `• ${c.state}` : ''}</span>
          </div>
        </button>
      `).join('');
    }

    if (filteredOther.length > 0) {
      html += `<div class="city-dd-section-title">All Famous Cities across States (${filteredOther.length})</div>`;
      html += filteredOther.map((c) => `
        <button class="city-dropdown-item ${state.currentCity === c.name ? 'active' : ''}" data-city="${c.name}">
          <span class="cdd-emoji">${CITY_EMOJIS[c.name] || '📍'}</span>
          <div class="cdd-info">
            <span class="cdd-name">${c.name}</span>
            <span class="cdd-sub">${c.state ? `${c.state} • ` : ''}${c.famousFor ? c.famousFor.slice(0, 26) + '...' : `${c.restaurantCount} restaurant${c.restaurantCount !== 1 ? 's' : ''}`}</span>
          </div>
        </button>
      `).join('');
    }

    if (filteredTop8.length === 0 && filteredOther.length === 0) {
      html += `<div style="padding:24px 16px; text-align:center; color:var(--text-muted); font-size:13px;">No cities found matching "${searchQuery}"</div>`;
    }

    html += `</div>`;
    dropdown.innerHTML = html;

    // Attach city selection
    dropdown.querySelectorAll('.city-dropdown-item').forEach((item) => {
      item.addEventListener('click', () => {
        selectCity(item.dataset.city);
        $('#nav-location').classList.remove('open');
      });
    });

    // Wire search input inside dropdown
    const ddInput = dropdown.querySelector('#city-dropdown-search-input');
    if (ddInput) {
      if (searchQuery) {
        ddInput.focus();
        ddInput.setSelectionRange(ddInput.value.length, ddInput.value.length);
      }
      ddInput.addEventListener('input', (e) => {
        renderCityDropdown(cities, e.target.value);
      });
    }

    // Stop propagation inside dropdown so scrolling or searching doesn't close it
    dropdown.onclick = (e) => {
      if (!e.target.closest('.city-dropdown-item')) {
        e.stopPropagation();
      }
    };
  }

  function selectCity(city) {
    state.currentCity = city;
    state.pagination.page = 1;
    localStorage.setItem('kh_city', city);
    const defaultPin = window.KhaanaPinMap?.getDefaultPinForCity(city) || '110001';
    localStorage.setItem('kh_city_pin', defaultPin);

    const cartPinEl = $('#cart-pincode');
    if (cartPinEl) cartPinEl.value = defaultPin;
    const payPinEl = $('#pay-pincode');
    if (payPinEl) payPinEl.value = defaultPin;

    $('#current-city-label').textContent = city;

    // Update active states
    $$('.city-card').forEach((c) => c.classList.toggle('active', c.dataset.city === city));
    $$('.city-dropdown-item').forEach((c) => c.classList.toggle('active', c.dataset.city === city));
    $$('.state-city-chip').forEach((c) => c.classList.toggle('active', c.dataset.city === city));

    MapService.panMapToCity(city);
    loadAllRestaurants();
    if (typeof validateCartPinServiceability === 'function') {
      validateCartPinServiceability();
    }
    showToast(`📍 Showing restaurants in ${city} (PIN ${defaultPin})`);
  }


  // ═══════════════════════════════════════════════════════════════════════════
  //  STATES SECTION - removed from UI; keep data for city dropdown only
  // ═══════════════════════════════════════════════════════════════════════════

  function populateSupportedCitySelects() {
    const names = new Set();
    (state.allCities || []).forEach((c) => c?.name && names.add(c.name));
    (state.allStates || []).forEach((st) => {
      (st.cities || []).forEach((c) => c?.name && names.add(c.name));
    });
    const sorted = Array.from(names).sort((a, b) => a.localeCompare(b));
    if (sorted.length === 0) return;

    const signupSel = $('#signup-assigned-city');
    if (signupSel) {
      const prev = signupSel.value;
      signupSel.innerHTML = '<option value="">Select your city (60+ supported cities)</option>' +
        sorted.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
      if (prev && sorted.includes(prev)) signupSel.value = prev;
    }

    const transferSel = $('#dp-transfer-city-select');
    if (transferSel) {
      const prev = transferSel.value;
      transferSel.innerHTML = '<option value="">Request City Transfer…</option>' +
        sorted.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
      if (prev && sorted.includes(prev)) transferSel.value = prev;
    }
  }

  async function loadStates() {
    try {
      const res = await apiFetch('/states');
      if (res && res.data) {
        state.allStates = res.data;
        populateSupportedCitySelects();
        if (state.allCities && state.allCities.length > 0) {
          renderCityDropdown(state.allCities);
        }
      }
    } catch (err) { /* silent — section removed from UI */ }
  }

  function updateRegionCounts() { /* no-op — section removed */ }
  function renderStatesGrid()   { /* no-op — section removed */ }
  function initStateControls()  { /* no-op — section removed */ }

  // City dropdown toggle
  $('#location-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    $('#nav-location').classList.toggle('open');
  });
  document.addEventListener('click', () => $('#nav-location').classList.remove('open'));

  // ═══════════════════════════════════════════════════════════════════════════
  //  RESTAURANT LOADERS
  // ═══════════════════════════════════════════════════════════════════════════

  function filterFallbackRestaurants() {
    let list = [...FALLBACK_RESTAURANTS];
    if (state.currentCity && state.currentCity !== 'All India') {
      list = list.filter((r) => r.city === state.currentCity);
    }
    if (state.vegOnly) list = list.filter((r) => r.isVegOnly);
    if (state.cuisineFilter) {
      list = list.filter((r) => (r.cuisineTags || []).includes(state.cuisineFilter));
    }
    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      list = list.filter((r) =>
        r.name.toLowerCase().includes(q) ||
        (r.cuisineTags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    if (state.minRating > 0) list = list.filter((r) => r.rating >= state.minRating);
    if (state.costRange === 'under250') list = list.filter((r) => r.costForTwo <= 250);
    else if (state.costRange === '250to500') list = list.filter((r) => r.costForTwo >= 250 && r.costForTwo <= 500);
    else if (state.costRange === 'above500') list = list.filter((r) => r.costForTwo >= 500);

    const sorters = {
      rating: (a, b) => b.rating - a.rating,
      costLow: (a, b) => a.costForTwo - b.costForTwo,
      costHigh: (a, b) => b.costForTwo - a.costForTwo,
      delivery: (a, b) => parseInt(a.deliveryTimeMinutes) - parseInt(b.deliveryTimeMinutes),
    };
    list.sort(sorters[state.sort] || sorters.rating);
    return list;
  }


  async function loadAllRestaurants(append = false) {
    const grid = $('#all-restaurants-grid');
    if (!append) {
      grid.innerHTML = '<div class="loading-skeleton"><div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div></div>';
    }

    try {
      let url = `/restaurants?page=${state.pagination.page}&limit=12&sort=${state.sort}`;
      if (state.currentCity && state.currentCity !== 'All India') url += `&city=${encodeURIComponent(state.currentCity)}`;
      if (state.vegOnly) url += '&vegOnly=true';
      if (state.cuisineFilter) url += `&cuisine=${encodeURIComponent(state.cuisineFilter)}`;
      if (state.searchQuery) url += `&search=${encodeURIComponent(state.searchQuery)}`;
      if (state.minRating > 0) url += `&minRating=${state.minRating}`;
      if (state.costRange === 'under250') url += '&maxCost=250';
      else if (state.costRange === '250to500') url += '&minCost=250&maxCost=500';
      else if (state.costRange === 'above500') url += '&minCost=500';

      const { data, pagination } = await apiFetch(url);
      state.pagination = pagination;

      updateFilterUI();

      if (!append) grid.innerHTML = '';

      if (data.length === 0 && !append) {
        grid.innerHTML = '<p style="color:var(--text-muted); grid-column:1/-1; text-align:center; padding:40px;">No restaurants match your filters.</p>';
      }

      state.restaurants = append ? [...state.restaurants, ...data] : data;
      data.forEach((r) => grid.appendChild(createRestaurantCard(r)));

      // Update map markers
      MapService.initMainMap(state.currentCity, state.restaurants);

      // Update count
      const scopeLabel = state.currentCity === 'All India' ? 'across all India' : `in ${state.currentCity}`;
      $('#all-restaurants-count').textContent = `${pagination.total} restaurant${pagination.total !== 1 ? 's' : ''} found ${scopeLabel}`;

      // Show/hide load more
      const wrap = $('#load-more-wrap');
      wrap.style.display = pagination.page < pagination.pages ? '' : 'none';

    } catch (err) {
      const data = filterFallbackRestaurants();
      state.pagination = { page: 1, pages: 1, total: data.length };
      updateFilterUI();
      if (!append) grid.innerHTML = '';
      if (data.length === 0) {
        grid.innerHTML = '<p style="color:var(--text-muted); grid-column:1/-1; text-align:center; padding:40px;">No restaurants match your filters.</p>';
      } else {
        state.restaurants = data;
        data.forEach((r) => grid.appendChild(createRestaurantCard(r)));
      }
      const scopeLabel = state.currentCity === 'All India' ? 'across all India' : `in ${state.currentCity}`;
      $('#all-restaurants-count').textContent = `${data.length} restaurant${data.length !== 1 ? 's' : ''} found ${scopeLabel}`;
      const wrap = $('#load-more-wrap');
      if (wrap) wrap.style.display = 'none';
    }
  }

  function createRestaurantCard(r) {
    const card = document.createElement('div');
    card.className = 'restaurant-card';
    card.dataset.slug = r.slug;

    const firstCuisine = r.cuisineTags?.[0] || '';
    const emoji = FOOD_EMOJIS_BY_CUISINE[firstCuisine] || '🍽️';
    const coverImg = getRestaurantCover(r);

    card.innerHTML = `
      <div class="rc-img-wrap">
        <img src="${coverImg}" alt="${r.name}" class="rc-img" onerror="this.style.display='none'; if (this.nextElementSibling) this.nextElementSibling.style.display='flex';" />
        <div class="rc-img-placeholder" style="display:none;">${emoji}</div>
        ${r.hasPromotions ? '<div class="rc-promo-badge">🎉 Offers</div>' : ''}
        <div class="rc-delivery-badge">🕐 ${r.deliveryTimeMinutes} min</div>
        <div class="rc-city-badge">📍 ${r.city}</div>
      </div>
      <div class="rc-body">
        <div class="rc-top-row">
          <h3 class="rc-name">${r.name}</h3>
          <div class="rc-rating ${ratingClass(r.rating)}">
            <svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            ${r.rating?.toFixed(1) || '—'}
          </div>
        </div>
        <div class="rc-cuisines">${(r.cuisineTags || []).join(', ')}</div>
        <div class="rc-meta">
          <span>${r.isVegOnly ? '<span class="rc-veg-badge">● Pure Veg</span>' : ''}</span>
          <span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>
            ${formatPrice(r.costForTwo)} for two
          </span>
        </div>
      </div>
    `;

    card.addEventListener('click', () => openRestaurant(r.slug));
    return card;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  RESTAURANT DETAIL PAGE
  // ═══════════════════════════════════════════════════════════════════════════

  async function openRestaurant(slug, options = {}) {
    showPage('restaurant', { skipHistory: options.skipHistory, slug });

    if (options.skipHistory && state.currentRestaurant?.slug === slug && $('#restaurant-hero-info')?.innerHTML) {
      return;
    }

    const heroInfo = $('#restaurant-hero-info');
    heroInfo.innerHTML = '<p style="color:var(--text-muted)">Loading restaurant…</p>';
    $('#menu-sidebar').innerHTML = '';
    $('#menu-items-container').innerHTML = '<div class="loading-skeleton"><div class="skeleton-card"></div></div>';

    try {
      const { data } = await apiFetch(`/restaurants/${slug}`);
      state.currentRestaurant = data;
      renderRestaurantDetail(data);
    } catch (err) {
      heroInfo.innerHTML = '<p style="color:var(--nonveg-red)">Failed to load restaurant.</p>';
    }
  }

  function renderRestaurantDetail(r) {
    const coverImg = getRestaurantCover(r);
    const heroEl = $('#restaurant-hero');
    if (heroEl) {
      heroEl.style.backgroundImage = `linear-gradient(rgba(18, 18, 28, 0.75), rgba(18, 18, 28, 0.92)), url('${coverImg}')`;
      heroEl.style.backgroundSize = 'cover';
      heroEl.style.backgroundPosition = 'center';
    }

    // Hero info
    const heroInfo = $('#restaurant-hero-info');
    heroInfo.innerHTML = `
      <div class="rh-info">
        <h1 class="rh-name">${r.name}</h1>
        <p class="rh-cuisines">${(r.cuisineTags || []).join(', ')}</p>
        <div class="rh-meta">
          <span class="rh-pill rating-pill">
            <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            ${r.rating?.toFixed(1)} (${r.ratingCount?.toLocaleString()})
          </span>
          <span class="rh-pill">🕐 ${r.deliveryTimeMinutes} min</span>
          <span class="rh-pill">💰 ${formatPrice(r.costForTwo)} for two</span>
          ${r.isVegOnly ? '<span class="rh-pill" style="border-color:var(--veg-green);color:var(--veg-green);">● Pure Veg</span>' : ''}
        </div>
      </div>
    `;

    // Menu sidebar + items
    const menu = r.menu || {};
    const categories = Object.keys(menu);

    // Sidebar
    const sidebar = $('#menu-sidebar');
    sidebar.innerHTML = categories.map((cat) => `
      <a class="sidebar-link" href="#menu-cat-${cat.replace(/\s+/g, '-')}" data-cat="${cat}">
        ${cat}
        <span class="sidebar-count">${menu[cat].length}</span>
      </a>
    `).join('');

    // Items
    const container = $('#menu-items-container');
    container.innerHTML = categories.map((cat) => `
      <div class="menu-category" id="menu-cat-${cat.replace(/\s+/g, '-')}">
        <h2 class="menu-category-title">${cat} (${menu[cat].length})</h2>
        ${menu[cat].map((item) => renderMenuItem(item)).join('')}
      </div>
    `).join('');

    // Attach add-to-cart handlers
    container.querySelectorAll('[data-add-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const itemId = btn.dataset.addId;
        const item = findMenuItemById(itemId, menu);
        if (item) addToCart(item, r);
      });
    });

    // Sidebar smooth scroll
    sidebar.querySelectorAll('.sidebar-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.querySelector(link.getAttribute('href'));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        $$('.sidebar-link').forEach((l) => l.classList.remove('active'));
        link.classList.add('active');
      });
    });

    // Initialize Restaurant Detail Map
    MapService.initDetailMap(r);
  }

  function renderMenuItem(item) {
    const vegClass = item.isVeg ? 'veg' : 'nonveg';
    const emoji = FOOD_EMOJIS_BY_CUISINE[item.category] || '🍽️';
    const dishImg = getDishImage(item);
    const safeName = escapeHtml(item.name);
    const cartItem = isUserSignedIn() ? state.cart.items.find((ci) => ci._id === item._id) : null;
    const qty = cartItem ? cartItem.quantity : 0;

    return `
      <div class="menu-item" data-item-id="${item._id}">
        <div class="mi-info">
          <span class="mi-veg-icon ${vegClass}"></span>
          ${item.isBestseller ? '<span class="mi-bestseller">Bestseller</span>' : ''}
          <h3 class="mi-name">${safeName}</h3>
          <div class="mi-price">${formatPrice(item.price)}</div>
          <p class="mi-desc">${escapeHtml(item.description || '')}</p>
        </div>
        <div class="mi-img-wrap">
          <div class="mi-img-box">
            ${dishImg
              ? `<img class="mi-img" src="${dishImg}" alt="${safeName}" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" />
                 <div class="mi-img-placeholder" style="display:none;">${emoji}</div>`
              : `<div class="mi-img-placeholder">${emoji}</div>`
            }
          </div>
          ${qty > 0
            ? `<div class="qty-control">
                <button class="qty-btn" data-qty-dec="${item._id}">−</button>
                <span class="qty-val">${qty}</span>
                <button class="qty-btn" data-qty-inc="${item._id}">+</button>
              </div>`
            : `<button class="add-btn" data-add-id="${item._id}">ADD</button>`
          }
        </div>
      </div>
    `;
  }

  function findMenuItemById(id, menu) {
    for (const cat of Object.values(menu)) {
      const found = cat.find((i) => i._id === id);
      if (found) return found;
    }
    return null;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CART LOGIC
  // ═══════════════════════════════════════════════════════════════════════════

  function addToCart(item, restaurant) {
    if (!isUserSignedIn()) {
      state.pendingCartAdd = { item, restaurant };
      showToast('🔒 Please sign in to add items to your cart', 'error');
      openAuthModal('login');
      return;
    }

    // If cart has items from a different restaurant, confirm switch
    if (state.cart.items.length > 0 && state.cart.restaurantId !== restaurant._id) {
      if (!confirm(`Your cart has items from "${state.cart.restaurantName}". Starting a new order will clear your cart. Continue?`)) {
        return;
      }
      state.cart.items = [];
    }

    state.cart.restaurantId = restaurant._id;
    state.cart.restaurantName = restaurant.name;
    state.cart.restaurantSlug = restaurant.slug;
    state.cart.restaurantCity = restaurant.city || state.currentCity || '';

    const existing = state.cart.items.find((ci) => ci._id === item._id);
    if (existing) {
      existing.quantity += 1;
    } else {
      state.cart.items.push({
        _id: item._id,
        name: item.name,
        price: item.price,
        isVeg: item.isVeg,
        quantity: 1,
      });
    }

    saveCart({ immediate: true });
    showToast(`Added ${item.name} to cart`);
    rerenderMenuItems();
    renderCartDrawer();
  }

  function changeCartQty(itemId, delta) {
    if (!isUserSignedIn()) {
      showToast('🔒 Please sign in to manage your cart', 'error');
      openAuthModal('login');
      return;
    }

    const idx = state.cart.items.findIndex((ci) => ci._id === itemId);
    if (idx === -1) return;

    state.cart.items[idx].quantity += delta;
    if (state.cart.items[idx].quantity <= 0) {
      state.cart.items.splice(idx, 1);
    }

    if (state.cart.items.length === 0) {
      state.cart.restaurantId = '';
      state.cart.restaurantName = '';
      state.cart.restaurantSlug = '';
    }

    saveCart();
    rerenderMenuItems();
    renderCartDrawer();
  }

  function rerenderMenuItems() {
    if (!state.currentRestaurant?.menu) return;
    const container = $('#menu-items-container');
    const menu = state.currentRestaurant.menu;
    const categories = Object.keys(menu);

    container.innerHTML = categories.map((cat) => `
      <div class="menu-category" id="menu-cat-${cat.replace(/\s+/g, '-')}">
        <h2 class="menu-category-title">${cat} (${menu[cat].length})</h2>
        ${menu[cat].map((item) => renderMenuItem(item)).join('')}
      </div>
    `).join('');

    // Re-attach handlers
    container.querySelectorAll('[data-add-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const itemId = btn.dataset.addId;
        const item = findMenuItemById(itemId, menu);
        if (item) addToCart(item, state.currentRestaurant);
      });
    });

    container.querySelectorAll('[data-qty-inc]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        changeCartQty(btn.dataset.qtyInc, 1);
      });
    });
    container.querySelectorAll('[data-qty-dec]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        changeCartQty(btn.dataset.qtyDec, -1);
      });
    });
  }

  function getCartRestaurantCity() {
    if (state.cart.restaurantCity) return state.cart.restaurantCity;
    if (state.currentRestaurant && String(state.currentRestaurant._id) === String(state.cart.restaurantId) && state.currentRestaurant.city) {
      return state.currentRestaurant.city;
    }
    const match = (state.restaurants || []).find((r) => String(r._id) === String(state.cart.restaurantId));
    if (match?.city) return match.city;
    return state.currentCity || 'Delhi NCR';
  }

  function validateCartPinServiceability() {
    const pinInput = $('#cart-pincode');
    const warnEl = $('#cart-pin-warning');
    const checkoutBtn = $('#checkout-btn');
    const badgeEl = $('#cart-city-badge');
    if (!pinInput || !checkoutBtn) return { valid: true };

    const isEmpty = state.cart.items.length === 0;
    const restCity = getCartRestaurantCity();
    if (badgeEl) badgeEl.textContent = isEmpty ? '—' : `📍 ${restCity}`;
    if (isEmpty) {
      if (warnEl) warnEl.style.display = 'none';
      checkoutBtn.disabled = false;
      return { valid: true };
    }

    const pin = (pinInput.value || '').replace(/\D/g, '').slice(0, 6);
    if (pinInput.value !== pin) pinInput.value = pin;
    const result = window.KhaanaPinMap
      ? window.KhaanaPinMap.validateCityPinServiceability(restCity, pin)
      : { valid: /^\d{6}$/.test(pin), message: 'Please enter a valid 6-digit PIN code.' };

    if (!result.valid) {
      if (warnEl) {
        warnEl.textContent = `⚠️ ${result.message}`;
        warnEl.style.display = 'block';
      }
      checkoutBtn.disabled = true;
      checkoutBtn.style.opacity = '0.55';
      checkoutBtn.style.cursor = 'not-allowed';
    } else {
      if (warnEl) warnEl.style.display = 'none';
      checkoutBtn.disabled = false;
      checkoutBtn.style.opacity = '';
      checkoutBtn.style.cursor = '';
    }
    return result;
  }

  function renderCartDrawer() {
    const items = state.cart.items;
    const isEmpty = items.length === 0;

    $('#cart-restaurant-name').textContent = isEmpty ? '' : `From: ${state.cart.restaurantName}`;
    $('#cart-empty').classList.toggle('visible', isEmpty);
    $('#cart-footer').style.display = isEmpty ? 'none' : '';
    if (!isEmpty) {
      const cartPinEl = $('#cart-pincode');
      if (cartPinEl && !cartPinEl.value) {
        cartPinEl.value = localStorage.getItem('kh_city_pin') || window.KhaanaPinMap?.getDefaultPinForCity(state.currentCity) || '110001';
      }
    }

    const cartItemsEl = $('#cart-items');
    cartItemsEl.innerHTML = items.map((ci) => {
      const thumbSrc = getDishImage(ci);
      return `
      <div class="cart-item">
        ${thumbSrc ? `<img class="ci-thumb" src="${thumbSrc}" alt="${escapeHtml(ci.name)}" loading="lazy" onerror="this.style.display='none'" />` : ''}
        <span class="ci-veg-icon ${ci.isVeg ? 'veg' : 'nonveg'}"></span>
        <div class="ci-info">
          <div class="ci-name">${escapeHtml(ci.name)}</div>
          <div class="ci-price">${formatPrice(ci.price * ci.quantity)}</div>
        </div>
        <div class="ci-qty">
          <button class="ci-qty-btn" data-cart-dec="${ci._id}">−</button>
          <span class="ci-qty-val">${ci.quantity}</span>
          <button class="ci-qty-btn" data-cart-inc="${ci._id}">+</button>
        </div>
      </div>
    `;
    }).join('');

    // Attach cart qty handlers
    cartItemsEl.querySelectorAll('[data-cart-inc]').forEach((btn) => {
      btn.addEventListener('click', () => changeCartQty(btn.dataset.cartInc, 1));
    });
    cartItemsEl.querySelectorAll('[data-cart-dec]').forEach((btn) => {
      btn.addEventListener('click', () => changeCartQty(btn.dataset.cartDec, -1));
    });

    // Pricing
    if (!isEmpty) {
      const itemTotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
      const isGoldVipFree = Boolean(state.user?.isGoldVip && itemTotal >= 149);
      const deliveryFee = (itemTotal > 500 || isGoldVipFree) ? 0 : 40;
      const platformFee = 6;
      const taxes = Math.round(itemTotal * 0.05);
      const grandTotal = itemTotal + deliveryFee + platformFee + taxes;

      $('#cart-pricing').innerHTML = `
        <div class="cart-price-row"><span>Item Total</span><span>${formatPrice(itemTotal)}</span></div>
        <div class="cart-price-row"><span>Delivery Fee ${isGoldVipFree ? '<small style="color:#d97706;font-weight:700;">(👑 Gold VIP)</small>' : ''}</span><span>${deliveryFee === 0 ? '<span style="color:var(--veg-green)">FREE</span>' : formatPrice(deliveryFee)}</span></div>
        <div class="cart-price-row"><span>Platform Fee</span><span>${formatPrice(platformFee)}</span></div>
        <div class="cart-price-row"><span>GST (5%)</span><span>${formatPrice(taxes)}</span></div>
        <div class="cart-price-row total"><span>Grand Total</span><span>${formatPrice(grandTotal)}</span></div>
      `;
    }

    if (!isEmpty) {
      validateCartPinServiceability();
    }

    if (state.currentPage === 'payment' && $('#payment-checkout-view')?.style.display !== 'none') {
      if (isEmpty) {
        toggleCart(false);
        showPage('home');
      } else {
        renderPaymentOrderItems();
        if (state.promoCode) applyPromoCode(state.promoCode, true);
        else updatePaymentSummaryUI();
      }
    }
  }

  // Cart open/close
  function toggleCart(open) {
    const drawer = $('#cart-drawer');
    const overlay = $('#cart-overlay');
    drawer.classList.toggle('open', open);
    overlay.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  }

  $('#cart-btn').addEventListener('click', () => {
    if (!isUserSignedIn()) {
      showToast('🔒 Please sign in to view your cart', 'error');
      openAuthModal('login');
      return;
    }
    renderCartDrawer();
    toggleCart(true);
  });
  $('#cart-close').addEventListener('click', () => toggleCart(false));
  $('#cart-overlay').addEventListener('click', () => toggleCart(false));

  $('#cart-pincode')?.addEventListener('input', () => {
    const res = validateCartPinServiceability();
    const payPin = $('#pay-pincode');
    if (payPin && $('#cart-pincode')) {
      payPin.value = $('#cart-pincode').value;
    }
    if (res.valid && $('#cart-pincode')?.value?.length === 6) {
      localStorage.setItem('kh_city_pin', $('#cart-pincode').value);
    }
  });

  // Checkout -> Open Dedicated Payment Page
  $('#checkout-btn').addEventListener('click', () => {
    if (!isUserSignedIn()) {
      toggleCart(false);
      state.pendingPostLogin = 'payment';
      showToast('🔒 Please sign in to proceed to checkout', 'error');
      openAuthModal('login');
      return;
    }
    if (state.cart.items.length === 0) return;
    const pinCheck = validateCartPinServiceability();
    if (!pinCheck.valid) {
      showToast(`⚠️ ${pinCheck.message}`, 'error');
      $('#cart-pincode')?.focus();
      return;
    }
    const payPin = $('#pay-pincode');
    if (payPin && $('#cart-pincode')?.value) {
      payPin.value = $('#cart-pincode').value;
    }
    toggleCart(false);
    openPaymentPage();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  //  PAGE ROUTING & BROWSER HISTORY
  // ═══════════════════════════════════════════════════════════════════════════

  function isDeliveryRole() {
    const r = (isUserSignedIn() && state.user?.role || '').toLowerCase();
    return r === 'delivery' || r === 'delivery_partner';
  }

  const INFO_PAGES = ['about', 'help', 'terms', 'privacy', 'cookies'];

  function showPage(page, options = {}) {
    if (page === 'delivery' || page === 'partner-login') page = 'partner-dashboard';
    if (isDeliveryRole() && page !== 'partner-dashboard' && page !== 'partner-profile' && !INFO_PAGES.includes(page)) {
      page = 'partner-dashboard';
    }
    if (!isDeliveryRole() && (page === 'partner-dashboard' || page === 'partner-profile')) {
      page = 'home';
    }
    const { skipHistory = false, slug = '' } = options;
    const prevPage = state.currentPage;
    state.currentPage = page;

    if (page !== 'orders' && typeof stopOrdersLiveTimers === 'function') {
      stopOrdersLiveTimers();
    }

    $$('.page').forEach((p) => p.classList.remove('active'));
    $(`#page-${page}`)?.classList.add('active');

    $('#nav-delivery-btn')?.classList.toggle('is-active-tab', page === 'partner-dashboard');
    $('#nav-delivery-profile-btn')?.classList.toggle('is-active-tab', page === 'partner-profile');

    const navBackBtn = $('#nav-back-btn');
    if (navBackBtn) {
      navBackBtn.style.display = (page === 'home' || page === 'partner-dashboard') ? 'none' : 'inline-flex';
      navBackBtn.title =
        page === 'payment'
          ? 'Back to Restaurant'
          : page === 'orders' || page === 'profile'
            ? 'Go Back'
            : page === 'partner-profile'
              ? 'Back to Duty Dashboard'
              : 'Back to Restaurants';
    }

    if (!skipHistory) {
      const targetSlug = slug || state.currentRestaurant?.slug || '';
      const targetHash =
        page === 'restaurant'
          ? `#restaurant/${encodeURIComponent(targetSlug)}`
          : page === 'payment'
            ? '#payment'
            : page === 'orders'
              ? '#orders'
              : page === 'profile'
                ? '#profile'
                : page === 'partner-dashboard'
                  ? '#partner/dashboard'
                  : page === 'partner-profile'
                    ? '#partner/profile'
                    : INFO_PAGES.includes(page)
                      ? `#${page}`
                      : window.location.pathname + window.location.search;
      const curState = window.history.state || { page: 'home', idx: 0 };
      const nextIdx = (typeof curState.idx === 'number' ? curState.idx : 0) + 1;
      const nextState =
        page === 'restaurant'
          ? { page: 'restaurant', slug: targetSlug, idx: nextIdx }
          : page === 'payment'
            ? { page: 'payment', prev: prevPage, idx: nextIdx }
            : page === 'orders'
              ? { page: 'orders', prev: prevPage, idx: nextIdx }
              : page === 'profile'
                ? { page: 'profile', prev: prevPage, idx: nextIdx }
                : (page === 'partner-dashboard' || page === 'partner-profile' || INFO_PAGES.includes(page))
                  ? { page, prev: prevPage, idx: nextIdx }
                  : { page: 'home', idx: nextIdx };

      const alreadySame =
        curState.page === page &&
        (page !== 'restaurant' || curState.slug === targetSlug) &&
        (page === 'home' ? !window.location.hash : window.location.hash === targetHash);

      if (!alreadySame) {
        window.history.pushState(nextState, '', targetHash);
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goBack() {
    toggleCart(false);
    const curIdx = window.history.state?.idx ?? 0;

    if (state.currentPage === 'payment') {
      if ($('#payment-success-view')?.style.display !== 'none') {
        showPage('home');
        return;
      }
      if (curIdx > 0 && window.history.state?.prev === 'restaurant') {
        window.history.back();
        return;
      }
      if (state.cart.restaurantSlug) {
        openRestaurant(state.cart.restaurantSlug);
        return;
      }
      showPage('home');
      return;
    }

    if (state.currentPage === 'orders' || state.currentPage === 'profile') {
      if (curIdx > 0) {
        window.history.back();
      } else {
        showPage('home');
      }
      return;
    }

    if (state.currentPage === 'restaurant') {
      if (curIdx > 0) {
        window.history.back();
      } else {
        showPage('home');
      }
      return;
    }

    showPage('home');
  }

  window.addEventListener('popstate', (e) => {
    const st = e.state;
    const hash = window.location.hash || '';

    if (st?.page === 'profile' || hash === '#profile') {
      if (!isUserSignedIn()) {
        window.history.replaceState(
          { page: 'home', idx: st?.idx ?? 0 },
          '',
          window.location.pathname + window.location.search
        );
        showPage('home', { skipHistory: true });
        state.pendingPostLogin = 'profile';
        showToast('🔒 Please sign in to view your profile', 'error');
        openAuthModal('login');
        return;
      }
      openProfilePage({ skipHistory: true });
      return;
    }

    if (st?.page === 'orders' || hash === '#orders') {
      if (!isUserSignedIn()) {
        window.history.replaceState(
          { page: 'home', idx: st?.idx ?? 0 },
          '',
          window.location.pathname + window.location.search
        );
        showPage('home', { skipHistory: true });
        state.pendingPostLogin = 'orders';
        showToast('🔒 Please sign in to view your orders', 'error');
        openAuthModal('login');
        return;
      }
      openMyOrdersPage({ skipHistory: true });
      return;
    }

    if (st?.page === 'payment' || hash === '#payment') {
      if (!isUserSignedIn()) {
        window.history.replaceState(
          { page: 'home', idx: st?.idx ?? 0 },
          '',
          window.location.pathname + window.location.search
        );
        showPage('home', { skipHistory: true });
        state.pendingPostLogin = 'payment';
        showToast('🔒 Please sign in to access checkout', 'error');
        openAuthModal('login');
        return;
      }
      if (state.cart.items.length > 0) {
        openPaymentPage({ skipHistory: true });
      } else {
        window.history.replaceState(
          { page: 'home', idx: st?.idx ?? 0 },
          '',
          window.location.pathname + window.location.search
        );
        showPage('home', { skipHistory: true });
      }
      return;
    }

    if (st?.page === 'partner-profile' || hash === '#partner/profile') {
      if (isDeliveryRole()) showPage('partner-profile', { skipHistory: true });
      else {
        showPage('home', { skipHistory: true });
        openAuthModal('login');
        document.querySelector('.auth-role-pill[data-login-role="delivery"]')?.click();
      }
      return;
    }

    if (st?.page === 'partner-dashboard' || hash === '#partner/dashboard' || st?.page === 'partner-login' || hash === '#partner/login') {
      if (isDeliveryRole()) showPage('partner-dashboard', { skipHistory: true });
      else {
        showPage('home', { skipHistory: true });
        openAuthModal('login');
        document.querySelector('.auth-role-pill[data-login-role="delivery"]')?.click();
      }
      return;
    }

    if (INFO_PAGES.includes(st?.page) || INFO_PAGES.includes(hash.replace(/^#/, ''))) {
      const targetInfo = INFO_PAGES.includes(st?.page) ? st.page : hash.replace(/^#/, '');
      showPage(targetInfo, { skipHistory: true });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (st?.page === 'restaurant' || hash.startsWith('#restaurant/')) {
      const slug = st?.slug || decodeURIComponent(hash.replace('#restaurant/', ''));
      if (slug) {
        openRestaurant(slug, { skipHistory: true });
        return;
      }
    }

    showPage('home', { skipHistory: true });
  });

  // Back buttons & Logo navigation
  $('#nav-back-btn')?.addEventListener('click', goBack);
  $('#back-to-home')?.addEventListener('click', goBack);
  $('#nav-logo')?.addEventListener('click', (e) => {
    e.preventDefault();
    showPage(isDeliveryRole() ? 'partner-dashboard' : 'home');
  });

  // ═══════════════════════════════════════════════════════════════════════════
  //  FILTERS & SEARCH
  // ═══════════════════════════════════════════════════════════════════════════

  // Quick-filter pills
  $('#qf-all')?.addEventListener('click', () => {
    state.sort = 'rating';
    state.minRating = 0;
    state.vegOnly = false;
    state.cuisineFilter = '';
    state.costRange = 'all';
    state.pagination.page = 1;
    updateFilterUI();
    loadAllRestaurants();
  });

  $('#qf-rating-4')?.addEventListener('click', () => {
    state.minRating = state.minRating >= 4 ? 0 : 4;
    state.pagination.page = 1;
    updateFilterUI();
    loadAllRestaurants();
  });

  // Sort chips
  $$('.filter-chip[data-sort]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.sort = state.sort === chip.dataset.sort ? 'rating' : chip.dataset.sort;
      state.pagination.page = 1;
      updateFilterUI();
      loadAllRestaurants();
    });
  });

  // Veg toggle
  $('#veg-only-toggle').addEventListener('change', (e) => {
    state.vegOnly = e.target.checked;
    state.pagination.page = 1;
    updateFilterUI();
    loadAllRestaurants();
  });

  function updateFilterUI() {
    let count = 0;
    if (state.sort && state.sort !== 'rating') count++;
    if (state.vegOnly) count++;
    if (state.cuisineFilter) count++;
    if (state.minRating > 0) count++;
    if (state.costRange && state.costRange !== 'all') count++;

    const badge = $('#filter-count-badge');
    const filterBtn = $('#open-filter-modal-btn');
    if (badge) {
      if (count > 0) {
        badge.style.display = 'inline-flex';
        badge.textContent = count;
      } else {
        badge.style.display = 'none';
      }
    }
    if (filterBtn) {
      filterBtn.classList.toggle('has-active-filters', count > 0);
    }

    // Synchronize quick chips in the filter bar
    const isAllDefault = count === 0;
    $('#qf-all')?.classList.toggle('active', isAllDefault);
    $('#qf-rating-4')?.classList.toggle('active', state.minRating >= 4);
    $$('.filter-chip[data-sort]').forEach((c) => {
      c.classList.toggle('active', c.dataset.sort === state.sort);
    });
    const vegCheckbox = $('#veg-only-toggle');
    if (vegCheckbox) vegCheckbox.checked = !!state.vegOnly;

    // Synchronize chips in the cuisine carousel
    $$('.cuisine-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.cuisine === state.cuisineFilter);
    });
  }

  function initFilterModal() {
    const modal = $('#filter-modal');
    const overlay = $('#filter-modal-overlay');
    const openBtn = $('#open-filter-modal-btn');
    const closeBtn = $('#filter-modal-close');
    const applyBtn = $('#filter-apply-btn');
    const clearBtn = $('#filter-clear-all-btn');

    if (!modal || !openBtn) return;

    let tempState = {
      sort: state.sort,
      vegOnly: state.vegOnly,
      minRating: state.minRating,
      costRange: state.costRange,
      cuisineFilter: state.cuisineFilter,
    };

    function syncModalUI() {
      $$('.fm-chip[data-fm-sort]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.fmSort === tempState.sort);
      });
      $$('.fm-chip[data-fm-veg]').forEach((btn) => {
        const isVeg = btn.dataset.fmVeg === 'pureVeg';
        btn.classList.toggle('active', isVeg === tempState.vegOnly);
      });
      $$('.fm-chip[data-fm-rating]').forEach((btn) => {
        const val = parseFloat(btn.dataset.fmRating);
        btn.classList.toggle('active', val === tempState.minRating);
      });
      $$('.fm-chip[data-fm-cost]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.fmCost === tempState.costRange);
      });
      $$('.fm-chip[data-fm-cuisine]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.fmCuisine === tempState.cuisineFilter);
      });
    }

    const openModal = () => {
      tempState = {
        sort: state.sort,
        vegOnly: state.vegOnly,
        minRating: state.minRating,
        costRange: state.costRange,
        cuisineFilter: state.cuisineFilter,
      };
      syncModalUI();
      overlay?.classList.add('open');
      modal?.classList.add('open');
    };

    const closeModal = () => {
      overlay?.classList.remove('open');
      modal?.classList.remove('open');
    };

    openBtn.addEventListener('click', openModal);
    closeBtn?.addEventListener('click', closeModal);
    overlay?.addEventListener('click', closeModal);

    // Modal chip click listeners
    $$('.fm-chip[data-fm-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tempState.sort = btn.dataset.fmSort;
        syncModalUI();
      });
    });

    $$('.fm-chip[data-fm-veg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tempState.vegOnly = btn.dataset.fmVeg === 'pureVeg';
        syncModalUI();
      });
    });

    $$('.fm-chip[data-fm-rating]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tempState.minRating = parseFloat(btn.dataset.fmRating);
        syncModalUI();
      });
    });

    $$('.fm-chip[data-fm-cost]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tempState.costRange = btn.dataset.fmCost;
        syncModalUI();
      });
    });

    $$('.fm-chip[data-fm-cuisine]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const selected = btn.dataset.fmCuisine;
        tempState.cuisineFilter = tempState.cuisineFilter === selected ? '' : selected;
        syncModalUI();
      });
    });

    // Reset All
    clearBtn?.addEventListener('click', () => {
      state.sort = 'rating';
      state.vegOnly = false;
      state.minRating = 0;
      state.costRange = 'all';
      state.cuisineFilter = '';
      state.pagination.page = 1;
      updateFilterUI();
      closeModal();
      loadAllRestaurants();
      showToast('🔄 Filters reset to default');
    });

    // Apply
    applyBtn?.addEventListener('click', () => {
      state.sort = tempState.sort;
      state.vegOnly = tempState.vegOnly;
      state.minRating = tempState.minRating;
      state.costRange = tempState.costRange;
      state.cuisineFilter = tempState.cuisineFilter;
      state.pagination.page = 1;
      updateFilterUI();
      closeModal();
      loadAllRestaurants();
      showToast('✨ Filters applied successfully!');
    });
  }

  // Search
  let searchDebounce;
  const navSearchInput = $('#search-input');
  if (navSearchInput) {
    navSearchInput.addEventListener('input', (e) => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.searchQuery = e.target.value.trim();
        state.pagination.page = 1;
        if (state.currentPage !== 'home') showPage('home');
        loadAllRestaurants();
      }, 400);
    });
  }

  // Hero search
  const heroSearchInput = $('#hero-search-input');
  const heroSearchBtn = $('#hero-search-btn');

  if (heroSearchInput) {
    heroSearchInput.addEventListener('input', (e) => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.searchQuery = e.target.value.trim();
        state.pagination.page = 1;
        loadAllRestaurants();
      }, 400);
    });

    heroSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') heroSearchBtn?.click();
    });
  }

  if (heroSearchBtn) {
    heroSearchBtn.addEventListener('click', () => {
      const q = heroSearchInput ? heroSearchInput.value.trim() : '';
      state.searchQuery = q;
      state.pagination.page = 1;
      loadAllRestaurants();
      document.querySelector('#all-restaurants-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Load more
  $('#load-more-btn').addEventListener('click', () => {
    state.pagination.page += 1;
    loadAllRestaurants(true);
  });

  // Menu search (restaurant page)
  $('#menu-search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    $$('.menu-item').forEach((mi) => {
      const name = mi.querySelector('.mi-name')?.textContent.toLowerCase() || '';
      mi.style.display = name.includes(q) ? '' : 'none';
    });
  });

  // Menu veg toggle (restaurant page)
  $('#menu-veg-toggle').addEventListener('change', (e) => {
    const vegOnly = e.target.checked;
    $$('.menu-item').forEach((mi) => {
      const isVeg = mi.querySelector('.mi-veg-icon')?.classList.contains('veg');
      mi.style.display = vegOnly && !isVeg ? 'none' : '';
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  //  AUTHENTICATION MODAL & PROFILE LOGIC
  // ═══════════════════════════════════════════════════════════════════════════

  const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
  const PHONE_10_REGEX = /^\d{10}$/;
  const PIN_6_REGEX = /^\d{6}$/;
  const ALLOWED_SYSTEM_EMAILS = ['user@khaanahub.com', 'admin@khaanahub.com', 'delivery@khaanahub.com'];
  const PARTNER_ID_REGEX = /^KH-\d+$/i;

  function isAllowedLoginEmail(email) {
    const clean = (email || '').trim().toLowerCase();
    return GMAIL_REGEX.test(clean) || ALLOWED_SYSTEM_EMAILS.includes(clean) || PARTNER_ID_REGEX.test(clean);
  }

  function bindDigitsOnlyPhone(inputEl, hintEl) {
    if (!inputEl) return;
    const sanitize = () => {
      const digitsOnly = inputEl.value.replace(/\D/g, '').slice(0, 10);
      if (inputEl.value !== digitsOnly) {
        inputEl.value = digitsOnly;
      }
      if (digitsOnly.length > 0 && digitsOnly.length !== 10) {
        inputEl.setCustomValidity('Mobile number must be exactly 10 digits (numbers only).');
      } else {
        inputEl.setCustomValidity('');
      }
      if (hintEl) {
        if (digitsOnly.length === 0) {
          hintEl.textContent = 'Enter 10-digit mobile number (0/10 digits)';
          hintEl.className = 'form-hint';
        } else if (digitsOnly.length < 10) {
          hintEl.textContent = `${digitsOnly.length}/10 digits — enter ${10 - digitsOnly.length} more digit${10 - digitsOnly.length === 1 ? '' : 's'}`;
          hintEl.className = 'form-hint invalid';
        } else {
          hintEl.textContent = '✓ Valid 10-digit mobile number';
          hintEl.className = 'form-hint valid';
        }
      }
    };
    inputEl.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
      if (/\D/.test(e.key)) {
        e.preventDefault();
        return;
      }
      const selLen = Math.max(0, (inputEl.selectionEnd || 0) - (inputEl.selectionStart || 0));
      const curDigits = inputEl.value.replace(/\D/g, '').length;
      if (curDigits - selLen >= 10) {
        e.preventDefault();
      }
    });
    inputEl.addEventListener('beforeinput', (e) => {
      if (e.inputType === 'insertText' && e.data) {
        if (/\D/.test(e.data)) {
          e.preventDefault();
          return;
        }
        const selLen = Math.max(0, (inputEl.selectionEnd || 0) - (inputEl.selectionStart || 0));
        const curDigits = inputEl.value.replace(/\D/g, '').length;
        if (curDigits - selLen + e.data.length > 10) {
          e.preventDefault();
        }
      }
    });
    inputEl.addEventListener('input', sanitize);
    inputEl.addEventListener('change', sanitize);
    inputEl.addEventListener('invalid', () => {
      inputEl.setCustomValidity('Mobile number must be exactly 10 digits (numbers only).');
    });
  }

  function bindDigitsOnlyPin(inputEl, hintEl) {
    if (!inputEl) return;
    const sanitize = () => {
      const digitsOnly = inputEl.value.replace(/\D/g, '').slice(0, 6);
      if (inputEl.value !== digitsOnly) {
        inputEl.value = digitsOnly;
      }
      if (digitsOnly.length > 0 && digitsOnly.length !== 6) {
        inputEl.setCustomValidity('PIN code must be exactly 6 digits (numbers only).');
      } else {
        inputEl.setCustomValidity('');
      }
      if (hintEl) {
        if (digitsOnly.length === 0) {
          hintEl.textContent = 'Enter 6-digit delivery PIN code';
          hintEl.className = 'form-hint';
        } else if (digitsOnly.length < 6) {
          hintEl.textContent = `${digitsOnly.length}/6 digits — enter ${6 - digitsOnly.length} more digit${6 - digitsOnly.length === 1 ? '' : 's'}`;
          hintEl.className = 'form-hint invalid';
        } else {
          hintEl.textContent = '✓ Valid 6-digit PIN code';
          hintEl.className = 'form-hint valid';
        }
      }
    };
    inputEl.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
      if (/\D/.test(e.key)) {
        e.preventDefault();
        return;
      }
      const selLen = Math.max(0, (inputEl.selectionEnd || 0) - (inputEl.selectionStart || 0));
      const curDigits = inputEl.value.replace(/\D/g, '').length;
      if (curDigits - selLen >= 6) {
        e.preventDefault();
      }
    });
    inputEl.addEventListener('beforeinput', (e) => {
      if (e.inputType === 'insertText' && e.data) {
        if (/\D/.test(e.data)) {
          e.preventDefault();
          return;
        }
        const selLen = Math.max(0, (inputEl.selectionEnd || 0) - (inputEl.selectionStart || 0));
        const curDigits = inputEl.value.replace(/\D/g, '').length;
        if (curDigits - selLen + e.data.length > 6) {
          e.preventDefault();
        }
      }
    });
    inputEl.addEventListener('input', sanitize);
    inputEl.addEventListener('change', sanitize);
    inputEl.addEventListener('invalid', () => {
      inputEl.setCustomValidity('PIN code must be exactly 6 digits (numbers only).');
    });
  }

  function bindGmailOnlyEmail(inputEl, hintEl) {
    if (!inputEl) return;
    inputEl.addEventListener('input', () => {
      const val = inputEl.value.trim();
      if (val && !GMAIL_REGEX.test(val)) {
        inputEl.setCustomValidity('Email address must end with @gmail.com (e.g. rahul@gmail.com).');
      } else {
        inputEl.setCustomValidity('');
      }
      if (!hintEl) return;
      if (!val) {
        hintEl.textContent = 'Only @gmail.com email addresses are accepted';
        hintEl.className = 'form-hint';
      } else if (GMAIL_REGEX.test(val)) {
        hintEl.textContent = '✓ Valid @gmail.com email address';
        hintEl.className = 'form-hint valid';
      } else {
        hintEl.textContent = 'Email must end with @gmail.com (e.g. rahul@gmail.com)';
        hintEl.className = 'form-hint invalid';
      }
    });
    inputEl.addEventListener('invalid', () => {
      inputEl.setCustomValidity('Email address must end with @gmail.com (e.g. rahul@gmail.com).');
    });
  }

  function bindLoginEmail(inputEl) {
    if (!inputEl) return;
    inputEl.addEventListener('input', () => {
      const val = inputEl.value.trim();
      if (val && !isAllowedLoginEmail(val)) {
        inputEl.setCustomValidity('Email address must end with @gmail.com (e.g. rahul@gmail.com).');
      } else {
        inputEl.setCustomValidity('');
      }
    });
    inputEl.addEventListener('invalid', () => {
      inputEl.setCustomValidity('Email address must end with @gmail.com (e.g. rahul@gmail.com).');
    });
  }

  function initAuth() {
    if (state.user && !state.token) {
      state.user = null;
      localStorage.removeItem('kh_user');
    }
    updateAuthUI();

    if (state.user && state.token) {
      const tokenAtInit = state.token;
      fetch(`${API}/auth/me`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${tokenAtInit}` },
      })
        .then(async (res) => {
          if (state.token !== tokenAtInit) return;
          if (res.status === 401 || res.status === 404) {
            state.user = null;
            state.token = '';
            state.cart = emptyCart();
            state.orders = [];
            localStorage.removeItem('kh_user');
            localStorage.removeItem('kh_token');
            updateAuthUI();
            updateCartBadge();
            updateOrdersCountBadges();
            renderCartDrawer();
            rerenderMenuItems();
            return;
          }
          const data = await res.json().catch(() => null);
          if (res.ok && data?.user && state.token === tokenAtInit) {
            state.user = data.user;
            localStorage.setItem('kh_user', JSON.stringify(data.user));
            updateAuthUI();
          }
        })
        .catch(() => {});
    }

    // Enforce 10-digit mobile number and @gmail.com email on login, signup & admin forms
    bindLoginEmail($('#login-email'));
    bindDigitsOnlyPhone($('#signup-phone'), $('#signup-phone-hint'));
    bindGmailOnlyEmail($('#signup-email'), $('#signup-email-hint'));
    bindDigitsOnlyPhone($('#admin-new-user-phone'), null);
    bindGmailOnlyEmail($('#admin-new-user-email'), null);

    // Open sign in modal
    $('#signin-btn')?.addEventListener('click', () => openAuthModal('login'));

    // Close modal
    $('#auth-close')?.addEventListener('click', closeAuthModal);
    $('#auth-overlay')?.addEventListener('click', closeAuthModal);

    // Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAuthModal();
    });

    // Tab switcher
    $('#tab-login')?.addEventListener('click', () => switchAuthTab('login'));
    $('#tab-signup')?.addEventListener('click', () => switchAuthTab('signup'));

    // Form handlers
    $('#login-form')?.addEventListener('submit', handleLogin);
    $('#signup-form')?.addEventListener('submit', handleSignup);
    $('#signup-role')?.addEventListener('change', (e) => {
      const r = e.target.value;
      const notice = $('#signup-role-notice');
      const delivFields = $('#signup-delivery-fields');
      const citySel = $('#signup-assigned-city');
      if (notice) notice.style.display = (r === 'delivery' || r === 'admin') ? 'block' : 'none';
      if (delivFields) delivFields.style.display = r === 'delivery' ? 'grid' : 'none';
      if (citySel) {
        citySel.required = (r === 'delivery');
        populateSupportedCitySelects();
      }
    });

    // Role switcher in Sign In form
    $$('.auth-role-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        $$('.auth-role-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        const r = pill.dataset.loginRole;
        const labelEl = $('#login-email-label');
        const emailEl = $('#login-email');
        const submitEl = $('#login-submit-btn');
        if (r === 'delivery') {
          if (labelEl) labelEl.textContent = 'Email Address or Partner ID';
          if (emailEl) emailEl.placeholder = 'KH-9843 or delivery@khaanahub.com';
          if (submitEl) submitEl.textContent = 'Sign In as Delivery Partner';
        } else if (r === 'admin') {
          if (labelEl) labelEl.textContent = 'Email Address';
          if (emailEl) emailEl.placeholder = 'admin@khaanahub.com';
          if (submitEl) submitEl.textContent = 'Sign In as Admin';
        } else {
          if (labelEl) labelEl.textContent = 'Email Address';
          if (emailEl) emailEl.placeholder = 'user@gmail.com';
          if (submitEl) submitEl.textContent = 'Sign In to KhaanaHub';
        }
      });
    });

    // Demo user quick login
    $('#demo-login-btn')?.addEventListener('click', () => {
      document.querySelector('.auth-role-pill[data-login-role="customer"]')?.click();
      const emailEl = $('#login-email');
      emailEl.value = 'user@khaanahub.com';
      emailEl.setCustomValidity('');
      $('#login-password').value = 'password123';
      $('#login-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    // Delivery Partner quick login
    $('#delivery-login-btn')?.addEventListener('click', () => {
      document.querySelector('.auth-role-pill[data-login-role="delivery"]')?.click();
      const emailEl = $('#login-email');
      emailEl.value = 'KH-9843';
      emailEl.setCustomValidity('');
      $('#login-password').value = 'delivery123';
      $('#login-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    // Admin quick login
    $('#admin-login-btn')?.addEventListener('click', () => {
      document.querySelector('.auth-role-pill[data-login-role="admin"]')?.click();
      const emailEl = $('#login-email');
      emailEl.value = 'admin@khaanahub.com';
      emailEl.setCustomValidity('');
      $('#login-password').value = 'admin123';
      $('#login-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    // User profile pill toggle
    $('#user-pill-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      $('#user-menu-wrap')?.classList.toggle('open');
    });
    document.addEventListener('click', () => $('#user-menu-wrap')?.classList.remove('open'));

    // Logout
    $('#logout-btn')?.addEventListener('click', handleLogout);
  }

  function openAuthModal(tab = 'login') {
    switchAuthTab(tab);
    setAuthAlert('', '');
    $('#auth-overlay')?.classList.add('open');
    $('#auth-modal')?.classList.add('open');
    setTimeout(() => {
      if (tab === 'login') $('#login-email')?.focus();
      else $('#signup-name')?.focus();
    }, 100);
  }

  function closeAuthModal() {
    $('#auth-overlay')?.classList.remove('open');
    $('#auth-modal')?.classList.remove('open');
    setAuthAlert('', '');
  }

  function switchAuthTab(tab) {
    const isLogin = tab === 'login';
    $('#tab-login')?.classList.toggle('active', isLogin);
    $('#tab-signup')?.classList.toggle('active', !isLogin);
    const loginForm = $('#login-form');
    const signupForm = $('#signup-form');
    if (loginForm) loginForm.style.display = isLogin ? 'flex' : 'none';
    if (signupForm) signupForm.style.display = isLogin ? 'none' : 'flex';
    setAuthAlert('', '');
  }

  function setAuthAlert(msg, type = 'error') {
    const el = $('#auth-alert');
    if (!el) return;
    if (!msg) {
      el.className = 'auth-alert';
      el.textContent = '';
      el.style.display = 'none';
    } else {
      el.className = `auth-alert ${type}`;
      el.textContent = msg;
      el.style.display = 'block';
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    const email = $('#login-email').value.trim();
    const password = $('#login-password').value;
    const btn = $('#login-submit-btn');

    if (!isAllowedLoginEmail(email)) {
      setAuthAlert('Enter a valid @gmail.com email or Partner ID (e.g. KH-9843).');
      $('#login-email')?.focus();
      return;
    }

    try {
      btn.disabled = true;
      btn.textContent = 'Signing in…';
      setAuthAlert('', '');

      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      state.user = res.user;
      state.token = res.token;
      state.orders = [];
      localStorage.setItem('kh_user', JSON.stringify(res.user));
      localStorage.setItem('kh_token', res.token);

      resetCheckoutFormInputs();
      state.lastCheckoutUserKey = getUserKey(res.user);
      applyAuthenticatedSessionCart(res.user?.cart);
      updateAuthUI();
      if ($('#login-password')) $('#login-password').value = '';
      closeAuthModal();
      refreshActiveOrdersBadge();
      const handled = runPendingAuthAction();
      const userRole = String(res.user?.role || '').toLowerCase();
      if (!handled && (userRole === 'delivery' || userRole === 'delivery_partner')) {
        showPage('partner-dashboard');
        window.dispatchEvent(new CustomEvent('kh:refresh-delivery-workspace'));
      } else if (!handled && state.currentPage === 'orders') {
        fetchCustomerOrders({ showLoader: true });
      }
      showToast(`👋 Welcome back, ${res.user.name}!`);
    } catch (err) {
      setAuthAlert(err.message || 'Invalid email or password');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In to KhaanaHub';
    }
  }

  async function handleSignup(e) {
    e.preventDefault();
    const name = $('#signup-name').value.trim();
    const email = $('#signup-email').value.trim().toLowerCase();
    const phone = $('#signup-phone').value.replace(/\D/g, '').trim();
    const password = $('#signup-password').value;
    const role = $('#signup-role')?.value || 'customer';
    const vehicleType = ($('#signup-vehicle-type')?.value || '').trim();
    const vehicleNumber = ($('#signup-vehicle-number')?.value || '').trim();
    const assignedCity = ($('#signup-assigned-city')?.value || '').trim();
    const assignedZone = ($('#signup-zone')?.value || '').trim();
    const btn = $('#signup-submit-btn');

    if (role === 'delivery' && !assignedCity) {
      setAuthAlert('Please select your Assigned Delivery City.');
      $('#signup-assigned-city')?.focus();
      return;
    }

    if (!GMAIL_REGEX.test(email)) {
      setAuthAlert('Email address must end with @gmail.com (e.g. rahul@gmail.com).');
      $('#signup-email')?.focus();
      return;
    }

    if (!PHONE_10_REGEX.test(phone)) {
      setAuthAlert('Mobile number must be exactly 10 digits (numbers only).');
      $('#signup-phone')?.focus();
      return;
    }

    try {
      btn.disabled = true;
      btn.textContent = 'Creating account…';
      setAuthAlert('', '');

      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          role,
          ...(role === 'delivery' ? { vehicleType, vehicleNumber, assignedCity, assignedZone } : {}),
        }),
      });

      if (res.pendingApproval || !res.token) {
        $('#signup-form')?.reset();
        if ($('#signup-role-notice')) $('#signup-role-notice').style.display = 'none';
        if ($('#signup-delivery-fields')) $('#signup-delivery-fields').style.display = 'none';
        setAuthAlert(
          res.message || 'Your request has been sent to an existing Platform Admin for approval.',
          'success'
        );
        showToast('⏳ Account request sent to Platform Admin for approval!');
        return;
      }

      state.user = res.user;
      state.token = res.token;
      state.orders = [];
      localStorage.setItem('kh_user', JSON.stringify(res.user));
      localStorage.setItem('kh_token', res.token);

      resetCheckoutFormInputs();
      state.lastCheckoutUserKey = getUserKey(res.user);
      applyAuthenticatedSessionCart(res.user?.cart);
      updateAuthUI();
      $('#signup-form')?.reset();
      const emailHint = $('#signup-email-hint');
      if (emailHint) {
        emailHint.textContent = 'Only @gmail.com email addresses are accepted';
        emailHint.className = 'form-hint';
      }
      const phoneHint = $('#signup-phone-hint');
      if (phoneHint) {
        phoneHint.textContent = 'Enter 10-digit mobile number (0/10 digits)';
        phoneHint.className = 'form-hint';
      }
      closeAuthModal();
      refreshActiveOrdersBadge();
      const handled = runPendingAuthAction();
      if (!handled && state.currentPage === 'orders') {
        fetchCustomerOrders({ showLoader: true });
      }
      showToast(`🎉 Account created! Welcome, ${res.user.name}!`);
    } catch (err) {
      setAuthAlert(err.message || 'Registration failed');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  }

  function runPendingAuthAction() {
    updateCartBadge();
    rerenderMenuItems();
    if (state.pendingCartAdd) {
      const { item, restaurant } = state.pendingCartAdd;
      state.pendingCartAdd = null;
      addToCart(item, restaurant);
    }
    const target = state.pendingPostLogin;
    state.pendingPostLogin = '';
    if (target === 'profile') {
      openProfilePage();
      return true;
    }
    if (target === 'orders') {
      openMyOrdersPage();
      return true;
    }
    if (target === 'payment' && state.cart.items.length > 0) {
      openPaymentPage();
      return true;
    }
    if (target === 'gold') {
      openGoldModal('benefits');
      return true;
    }
    if (target === 'gold-pay') {
      openGoldModal('payment');
      return true;
    }
    return false;
  }

  function handleLogout() {
    stopOrdersLiveTimers();
    flushPendingCartSync();
    clearTimeout(cartSyncTimer);
    cartSyncTimer = null;

    state.user = null;
    state.token = '';
    state.cart = emptyCart();
    state.orders = [];
    state.lastOrder = null;
    state.ordersFilter = 'all';
    state.highlightedOrderId = '';
    state.pendingCartAdd = null;
    state.pendingPostLogin = '';
    state.lastCheckoutUserKey = '';

    localStorage.removeItem('kh_user');
    localStorage.removeItem('kh_token');
    localStorage.removeItem('kh_cart');

    resetCheckoutFormInputs();
    if ($('#login-email')) {
      $('#login-email').value = '';
      $('#login-email').setCustomValidity('');
    }
    if ($('#login-password')) $('#login-password').value = '';
    if ($('#track-order-id-input')) $('#track-order-id-input').value = '';
    $$('.orders-filter-tab').forEach((t) =>
      t.classList.toggle('active', t.dataset.orderFilter === 'all')
    );

    toggleCart(false);
    $('#admin-modal-overlay')?.classList.remove('open');
    $('#admin-modal')?.classList.remove('open');
    if ($('#admin-users-list')) $('#admin-users-list').innerHTML = '';
    if ($('#admin-orders-list')) $('#admin-orders-list').innerHTML = '';
    if ($('#admin-user-search')) $('#admin-user-search').value = '';
    renderCartDrawer();
    updateAuthUI();
    updateCartBadge();
    updateOrdersCountBadges();
    rerenderMenuItems();
    if (state.currentPage === 'orders' || state.currentPage === 'payment' || state.currentPage === 'profile') {
      showPage('home');
    }
    showToast('👋 You have been logged out.');
  }

  function updateAuthUI() {
    const signinBtn = $('#signin-btn');
    const userWrap = $('#user-menu-wrap');
    const navOrdersBtn = $('#nav-orders-btn');
    const cartBtn = $('#cart-btn');
    const navLocation = $('#nav-location');
    const navHelpBtn = $('#nav-help-btn');
    const navAdminBtn = $('#nav-admin-btn');
    const adminBadgePill = $('#admin-badge-pill');
    const adminDashboardBtn = $('#admin-dashboard-btn');
    const navDutyBtn = $('#nav-duty-btn');
    const navDeliveryBtn = $('#nav-delivery-btn');
    const navDeliveryProfileBtn = $('#nav-delivery-profile-btn');
    const deliveryBadgePill = $('#delivery-badge-pill');
    const deliveryProfileMenuBtn = $('#delivery-profile-menu-btn');
    const deliveryDashboardBtn = $('#delivery-dashboard-btn');
    const myProfileBtn = $('#my-profile-btn');
    const myOrdersBtn = $('#my-orders-btn');
    const userPillBtn = $('#user-pill-btn');
    const navGoldBtn = $('#nav-gold-btn');
    const navGoldBadge = $('#nav-gold-badge');
    const userMenuGoldBtn = $('#user-menu-gold-btn');
    const dropdownGoldBadge = $('#dropdown-gold-badge');

    const signedIn = isUserSignedIn();
    const role = (signedIn && state.user?.role || '').toLowerCase();
    const isCustomer = signedIn && role === 'customer';
    const isAdmin = signedIn && role === 'admin';
    const isDelivery = signedIn && (role === 'delivery' || role === 'delivery_partner');

    // Enforce strict navbar separation: hide customer city/help/gold/cart/orders for delivery partners
    if (navLocation) navLocation.style.display = isDelivery ? 'none' : '';
    if (navHelpBtn) navHelpBtn.style.display = isDelivery ? 'none' : 'inline-flex';
    if (myProfileBtn) myProfileBtn.style.display = isDelivery ? 'none' : 'flex';
    if (myOrdersBtn) myOrdersBtn.style.display = isDelivery ? 'none' : 'flex';

    // Gold VIP: Visible ONLY in customer view (never for guest or admin)
    if (navGoldBtn) {
      navGoldBtn.style.display = isCustomer ? 'inline-flex' : 'none';
      if (isCustomer) {
        const isGold = Boolean(state.user?.isGoldVip);
        if (navGoldBadge) {
          navGoldBadge.textContent = isGold ? 'ACTIVE' : '₹199';
          navGoldBadge.classList.toggle('is-active', isGold);
          navGoldBadge.style.background = isGold ? '#10b981' : '#f59e0b';
        }
        navGoldBtn.title = isGold ? 'KhaanaHub Gold VIP Member — Active' : 'KhaanaHub Gold VIP — ₹199 for 6 Months';
      }
    }

    if (userMenuGoldBtn) {
      userMenuGoldBtn.style.display = isCustomer ? 'flex' : 'none';
      if (isCustomer) {
        const isGold = Boolean(state.user?.isGoldVip);
        if (dropdownGoldBadge) {
          dropdownGoldBadge.textContent = isGold ? 'ACTIVE' : '₹199 / 6 Mo';
          dropdownGoldBadge.classList.toggle('is-active', isGold);
        }
      }
    }

    if (signedIn) {
      if (signinBtn) signinBtn.style.display = 'none';
      if (navOrdersBtn) navOrdersBtn.style.display = isCustomer ? 'inline-flex' : 'none';
      if (cartBtn) cartBtn.style.display = isCustomer ? 'inline-flex' : 'none';
      if (userWrap) {
        userWrap.style.display = '';
        const initial = (state.user.name || 'U').trim().charAt(0).toUpperCase();
        const firstName = (state.user.name || 'User').trim().split(' ')[0];
        const initialsEl = $('#user-avatar-initials');
        const nameEl = $('#user-pill-name');
        const emailEl = $('#user-menu-email');
        const roleEl = $('#user-menu-role');

        if (initialsEl) initialsEl.textContent = isAdmin ? '🛡️' : isDelivery ? '🚚' : initial;
        if (nameEl) nameEl.textContent = isAdmin ? `${firstName} (Admin)` : isDelivery ? `${firstName} (Delivery)` : firstName;
        if (emailEl) emailEl.textContent = state.user.email || '';
        if (roleEl) roleEl.textContent = (state.user.role || 'Customer').toUpperCase();

        if (adminBadgePill) adminBadgePill.style.display = isAdmin ? 'inline-block' : 'none';
        if (adminDashboardBtn) adminDashboardBtn.style.display = isAdmin ? 'flex' : 'none';
        if (navAdminBtn) navAdminBtn.style.display = isAdmin ? 'inline-flex' : 'none';
        if (deliveryBadgePill) deliveryBadgePill.style.display = isDelivery ? 'inline-block' : 'none';
        if (deliveryProfileMenuBtn) deliveryProfileMenuBtn.style.display = isDelivery ? 'flex' : 'none';
        if (deliveryDashboardBtn) deliveryDashboardBtn.style.display = isDelivery ? 'flex' : 'none';
        if (navDutyBtn) navDutyBtn.style.display = isDelivery ? 'inline-flex' : 'none';
        if (navDeliveryBtn) navDeliveryBtn.style.display = isDelivery ? 'inline-flex' : 'none';
        if (navDeliveryProfileBtn) navDeliveryProfileBtn.style.display = isDelivery ? 'inline-flex' : 'none';
        if (userPillBtn) {
          userPillBtn.classList.toggle('is-admin', isAdmin);
          userPillBtn.classList.toggle('is-delivery', isDelivery);
        }
        if (isDelivery) {
          toggleCart(false);
          if (state.currentPage !== 'partner-dashboard' && state.currentPage !== 'partner-profile') {
            showPage('partner-dashboard');
          }
          window.dispatchEvent(new CustomEvent('kh:refresh-delivery-workspace'));
        } else if (state.currentPage === 'partner-dashboard' || state.currentPage === 'partner-profile') {
          showPage('home');
        }
      }
    } else {
      if (signinBtn) signinBtn.style.display = '';
      if (navLocation) navLocation.style.display = '';
      if (navHelpBtn) navHelpBtn.style.display = 'inline-flex';
      if (navOrdersBtn) navOrdersBtn.style.display = 'none';
      if (cartBtn) cartBtn.style.display = 'none';
      if (userWrap) userWrap.style.display = 'none';
      if (navAdminBtn) navAdminBtn.style.display = 'none';
      if (adminBadgePill) adminBadgePill.style.display = 'none';
      if (adminDashboardBtn) adminDashboardBtn.style.display = 'none';
      if (navDutyBtn) navDutyBtn.style.display = 'none';
      if (navDeliveryBtn) navDeliveryBtn.style.display = 'none';
      if (navDeliveryProfileBtn) navDeliveryProfileBtn.style.display = 'none';
      if (deliveryBadgePill) deliveryBadgePill.style.display = 'none';
      if (deliveryProfileMenuBtn) deliveryProfileMenuBtn.style.display = 'none';
      if (deliveryDashboardBtn) deliveryDashboardBtn.style.display = 'none';
      if (userPillBtn) {
        userPillBtn.classList.remove('is-admin');
        userPillBtn.classList.remove('is-delivery');
      }
      toggleCart(false);
      if (state.currentPage === 'partner-dashboard' || state.currentPage === 'partner-profile') {
        showPage('home');
      }
    }
    window.dispatchEvent(new CustomEvent('kh:auth-changed', { detail: { user: state.user, signedIn, role } }));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  NAVBAR FEATURES & QUICK ACTIONS
  // ═══════════════════════════════════════════════════════════════════════════

  const goldPaymentState = {
    method: 'UPI',
    upiApp: '',
    bank: '',
  };

  function resetGoldPaymentInputs() {
    // 1. UPI: Do not auto-fill any details
    const upiInput = $('#gold-upi-id');
    if (upiInput) upiInput.value = '';
    $$('.gold-upi-chip').forEach((c) => c.classList.remove('active'));
    goldPaymentState.upiApp = '';
    const upiHint = $('#gold-upi-hint');
    if (upiHint) upiHint.textContent = 'Enter your personal UPI ID (Google Pay, PhonePe, Paytm, BHIM)';

    // 2. Card: Do not auto-fill any details
    const cardNum = $('#gold-card-num');
    const cardName = $('#gold-card-name');
    const cardExp = $('#gold-card-exp');
    const cardCvv = $('#gold-card-cvv');
    if (cardNum) cardNum.value = '';
    if (cardName) cardName.value = '';
    if (cardExp) cardExp.value = '';
    if (cardCvv) cardCvv.value = '';

    // 3. Net Banking: Do not auto-fill any details
    const bankSelect = $('#gold-bank-select');
    if (bankSelect) bankSelect.value = '';
    $$('.gold-bank-chip').forEach((c) => c.classList.remove('active'));
    goldPaymentState.bank = '';

    setGoldPayAlert('');
    updateGoldPaySubmitLabel();
  }

  function showGoldStep(step) {
    const sBenefits = $('#gold-step-benefits');
    const sPayment = $('#gold-step-payment');
    const sSuccess = $('#gold-step-success');
    const sActive = $('#gold-step-already-active');

    if (sBenefits) sBenefits.style.display = step === 'benefits' ? 'block' : 'none';
    if (sPayment) {
      sPayment.style.display = step === 'payment' ? 'block' : 'none';
      if (step === 'payment') {
        resetGoldPaymentInputs();
      }
    }
    if (sSuccess) sSuccess.style.display = step === 'success' ? 'block' : 'none';
    if (sActive) sActive.style.display = step === 'active' ? 'block' : 'none';

    const alertEl = $('#gold-pay-alert');
    if (alertEl) {
      alertEl.style.display = 'none';
      alertEl.textContent = '';
    }
  }

  function openGoldModal(initialStep = 'auto') {
    const isCustomer = isUserSignedIn() && (state.user?.role || '').toLowerCase() === 'customer';
    const isVip = Boolean(state.user?.isGoldVip);

    if (isCustomer && isVip) {
      // User is already an active VIP member
      showGoldStep('active');
      const expDate = state.user?.goldVipExpiresAt ? formatProfileDate(state.user.goldVipExpiresAt) : '6 Months';
      const expValEl = $('#gold-active-expiry-val');
      const expDescEl = $('#gold-active-exp-desc');
      if (expValEl) expValEl.textContent = expDate;
      if (expDescEl) expDescEl.textContent = `Your 6-month VIP membership is active until ${expDate}! Enjoy zero delivery fees and priority dispatch nationwide.`;
    } else if (initialStep === 'payment' && isUserSignedIn()) {
      showGoldStep('payment');
    } else {
      showGoldStep('benefits');
    }

    $('#gold-modal-overlay')?.classList.add('open');
    $('#gold-modal')?.classList.add('open');
  }

  function closeGoldModal() {
    $('#gold-modal-overlay')?.classList.remove('open');
    $('#gold-modal')?.classList.remove('open');
    setTimeout(() => {
      showGoldStep('benefits');
    }, 250);
  }

  function setGoldPayAlert(msg, type = 'error') {
    const alertEl = $('#gold-pay-alert');
    if (!alertEl) return;
    if (!msg) {
      alertEl.style.display = 'none';
      alertEl.textContent = '';
      return;
    }
    alertEl.style.display = 'block';
    alertEl.textContent = msg;
    alertEl.style.background = type === 'error' ? '#fef2f2' : '#f0fdf4';
    alertEl.style.color = type === 'error' ? '#dc2626' : '#16a34a';
    alertEl.style.border = type === 'error' ? '1px solid #fecaca' : '1px solid #bbf7d0';
  }

  function updateGoldPaySubmitLabel() {
    const btn = $('#gold-pay-submit-btn');
    if (!btn) return;
    const bankText = goldPaymentState.bank ? `via ${goldPaymentState.bank}` : 'via Net Banking';
    const labels = {
      UPI: '🔒 Pay ₹199 via UPI & Activate VIP',
      CARD: '🔒 Pay ₹199 via Card & Activate VIP',
      NETBANKING: `🔒 Pay ₹199 ${bankText} & Activate VIP`,
    };
    btn.innerHTML = labels[goldPaymentState.method] || '🔒 Pay ₹199 & Activate VIP';
  }

  async function processGoldVipPayment() {
    if (!isUserSignedIn()) {
      closeGoldModal();
      state.pendingPostLogin = 'gold-pay';
      showToast('🔒 Please sign in to pay ₹199 for Gold VIP', 'error');
      openAuthModal('login');
      return;
    }

    const role = (state.user?.role || '').toLowerCase();
    if (role === 'admin') {
      showToast('ℹ️ Gold VIP is only available for customer accounts');
      return;
    }

    const submitBtn = $('#gold-pay-submit-btn');
    setGoldPayAlert('');

    // Validation
    if (goldPaymentState.method === 'UPI') {
      const upiId = ($('#gold-upi-id')?.value || '').trim();
      if (!upiId) {
        setGoldPayAlert('Please enter your UPI ID');
        $('#gold-upi-id')?.focus();
        return;
      }
      if (!upiId.includes('@') || upiId.length < 5) {
        setGoldPayAlert('Please enter a valid UPI ID (e.g. rahul@okaxis, 9876543210@ybl)');
        $('#gold-upi-id')?.focus();
        return;
      }
    } else if (goldPaymentState.method === 'CARD') {
      const cardNum = ($('#gold-card-num')?.value || '').replace(/\D/g, '');
      const cardExp = ($('#gold-card-exp')?.value || '').trim();
      const cardCvv = ($('#gold-card-cvv')?.value || '').trim();

      if (!cardNum) {
        setGoldPayAlert('Please enter your 16-digit card number');
        $('#gold-card-num')?.focus();
        return;
      }
      if (cardNum.length < 15) {
        setGoldPayAlert('Card number must be 16 digits');
        $('#gold-card-num')?.focus();
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExp)) {
        setGoldPayAlert('Please enter card expiry in MM/YY format (e.g. 12/28)');
        $('#gold-card-exp')?.focus();
        return;
      }
      if (cardCvv.length < 3) {
        setGoldPayAlert('Please enter 3-digit CVV');
        $('#gold-card-cvv')?.focus();
        return;
      }
    } else if (goldPaymentState.method === 'NETBANKING') {
      if (!goldPaymentState.bank) {
        setGoldPayAlert('Please select your bank for Net Banking payment');
        $('#gold-bank-select')?.focus();
        return;
      }
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '⏳ Processing secure payment of ₹199...';
    }

    const txnId = `KH-GOLD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    try {
      // Realistic payment network simulation
      await new Promise((r) => setTimeout(r, 650));

      const res = await apiFetch('/auth/gold-vip', {
        method: 'POST',
        body: JSON.stringify({
          amount: 199,
          paymentMethod: goldPaymentState.method,
          transactionId: txnId,
        }),
      });

      if (res?.user) {
        state.user = res.user;
        localStorage.setItem('kh_user', JSON.stringify(res.user));
      } else {
        const expires = new Date();
        expires.setMonth(expires.getMonth() + 6);
        state.user = {
          ...state.user,
          isGoldVip: true,
          goldVipExpiresAt: expires.toISOString(),
          goldVipPayment: {
            amount: 199,
            paymentMethod: goldPaymentState.method,
            transactionId: txnId,
            paidAt: new Date().toISOString(),
          }
        };
        localStorage.setItem('kh_user', JSON.stringify(state.user));
      }

      // Update navbar, drawer & profile
      updateAuthUI();
      if (state.currentPage === 'profile') {
        renderProfilePage();
      }
      renderCartDrawer();

      // Show Step 3 Receipt
      const methodLabels = { UPI: 'UPI (Instant)', CARD: 'Credit / Debit Card', NETBANKING: `Net Banking (${goldPaymentState.bank})` };
      if ($('#gold-success-method')) $('#gold-success-method').textContent = methodLabels[goldPaymentState.method] || goldPaymentState.method;
      if ($('#gold-success-txnid')) $('#gold-success-txnid').textContent = res.transactionId || txnId;
      if ($('#gold-success-expiry')) $('#gold-success-expiry').textContent = formatProfileDate(state.user.goldVipExpiresAt);

      showGoldStep('success');
      showToast('👑 Payment of ₹199 Confirmed! 6-Month Gold VIP is now ACTIVE!');
    } catch (err) {
      setGoldPayAlert(`❌ ${err.message || 'Payment failed. Please try again.'}`);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        updateGoldPaySubmitLabel();
      }
    }
  }

  function initNavFeatures() {
    // 1. Gold VIP Modal & Triggers
    $('#nav-gold-btn')?.addEventListener('click', () => openGoldModal('auto'));
    $('#user-menu-gold-btn')?.addEventListener('click', () => {
      $('#user-menu-wrap')?.classList.remove('open');
      openGoldModal('auto');
    });
    $('#gold-modal-close')?.addEventListener('click', closeGoldModal);
    $('#gold-modal-overlay')?.addEventListener('click', closeGoldModal);

    // Step 1: Proceed to Pay ₹199
    $('#claim-gold-btn')?.addEventListener('click', () => {
      if (!isUserSignedIn()) {
        closeGoldModal();
        state.pendingPostLogin = 'gold-pay';
        showToast('🔒 Please sign in to pay ₹199 for Gold VIP', 'error');
        openAuthModal('login');
        return;
      }
      showGoldStep('payment');
    });

    // Step 2: Back to benefits
    $('#gold-back-to-benefits-btn')?.addEventListener('click', () => {
      showGoldStep('benefits');
    });

    // Step 2: Payment method tab switching
    $$('.gold-pm-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        $$('.gold-pm-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        goldPaymentState.method = tab.dataset.goldPm;

        $$('.gold-pm-form').forEach((f) => f.style.display = 'none');
        const activeForm = $(`#gold-form-${goldPaymentState.method}`);
        if (activeForm) activeForm.style.display = 'block';

        updateGoldPaySubmitLabel();
      });
    });

    // Step 2: UPI chip selection (does NOT auto-fill input)
    $$('.gold-upi-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        $$('.gold-upi-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        goldPaymentState.upiApp = chip.dataset.app;
        const hintEl = $('#gold-upi-hint');
        if (hintEl) {
          hintEl.textContent = `Selected ${chip.textContent.trim()} — Enter your UPI ID (e.g. name${chip.dataset.app})`;
        }
        $('#gold-upi-id')?.focus();
      });
    });

    // Step 2: Bank chip selection
    $$('.gold-bank-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        $$('.gold-bank-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        goldPaymentState.bank = chip.dataset.bank;
        const select = $('#gold-bank-select');
        if (select) select.value = chip.dataset.bank;
        updateGoldPaySubmitLabel();
      });
    });

    $('#gold-bank-select')?.addEventListener('change', (e) => {
      goldPaymentState.bank = e.target.value;
      $$('.gold-bank-chip').forEach((c) => {
        c.classList.toggle('active', c.dataset.bank === goldPaymentState.bank);
      });
      updateGoldPaySubmitLabel();
    });

    // Step 2: Card input formatting
    $('#gold-card-num')?.addEventListener('input', (e) => {
      const v = e.target.value.replace(/\D/g, '').slice(0, 16);
      e.target.value = v.replace(/(.{4})/g, '$1 ').trim();
    });
    $('#gold-card-exp')?.addEventListener('input', (e) => {
      let v = e.target.value.replace(/\D/g, '').slice(0, 4);
      if (v.length > 2) v = `${v.slice(0, 2)}/${v.slice(2)}`;
      e.target.value = v;
    });

    // Step 2: Pay ₹199 Submit button
    $('#gold-pay-submit-btn')?.addEventListener('click', processGoldVipPayment);

    // Step 3: Success Done button
    $('#gold-success-done-btn')?.addEventListener('click', closeGoldModal);

    // Step 4: Active close button
    $('#gold-active-close-btn')?.addEventListener('click', closeGoldModal);

    // 7. 24x7 Help Modal
    const helpModal = $('#help-modal');
    const helpOverlay = $('#help-modal-overlay');
    const openHelp = () => {
      helpOverlay?.classList.add('open');
      helpModal?.classList.add('open');
    };
    const closeHelp = () => {
      helpOverlay?.classList.remove('open');
      helpModal?.classList.remove('open');
    };

    $('#nav-help-btn')?.addEventListener('click', openHelp);
    $('#help-modal-close')?.addEventListener('click', closeHelp);
    $('#help-modal-overlay')?.addEventListener('click', closeHelp);
    $('#help-whatsapp-btn')?.addEventListener('click', () => {
      closeHelp();
      window.open('https://api.whatsapp.com/send?phone=919876543210&text=Hi%20KhaanaHub%20Support,%20I%20need%20help%20with%20my%20order', '_blank');
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CUISINE CAROUSEL
  // ═══════════════════════════════════════════════════════════════════════════

  function renderCuisineCarousel() {
    const carousel = $('#cuisine-carousel');
    if (!carousel) return;

    carousel.innerHTML = CUISINE_DATA.map((c) => `
      <div class="cuisine-chip ${state.cuisineFilter === c.name ? 'active' : ''}" data-cuisine="${c.name}">
        <div class="cuisine-icon-wrap">
          <img
            src="${c.img}"
            alt="${c.name}"
            class="category-image cuisine-img"
            loading="lazy"
            onerror="this.style.display='none';this.nextElementSibling.style.display='block'"
          />
          <span class="cuisine-emoji-fallback" style="display:none">${c.emoji}</span>
        </div>
        <span class="cuisine-label">${c.name}</span>
      </div>
    `).join('');

    carousel.querySelectorAll('.cuisine-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const cuisine = chip.dataset.cuisine;
        state.cuisineFilter = state.cuisineFilter === cuisine ? '' : cuisine;
        carousel.querySelectorAll('.cuisine-chip').forEach((c) =>
          c.classList.toggle('active', c.dataset.cuisine === state.cuisineFilter)
        );
        state.pagination.page = 1;
        loadAllRestaurants();
        const target = $('#all-restaurants-section');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  ADMIN PORTAL LOGIC
  // ═══════════════════════════════════════════════════════════════════════════

  function initAdminPortal() {
    const adminModal = $('#admin-modal');
    const adminOverlay = $('#admin-modal-overlay');
    const closeBtn = $('#admin-modal-close');

    const openAdminModal = () => {
      if (!state.user || (state.user.role || '').toLowerCase() !== 'admin') {
        showToast('⚠️ Admin privileges required. Please sign in as admin.');
        openAuthModal('login');
        return;
      }
      adminOverlay?.classList.add('open');
      adminModal?.classList.add('open');
      $('#user-menu-wrap')?.classList.remove('open');
      if ($('#admin-user-search')) $('#admin-user-search').value = '';
      if ($('#admin-rest-search')) $('#admin-rest-search').value = '';
      if ($('#admin-order-search')) $('#admin-order-search').value = '';
      loadAdminStats();
      loadAdminRestaurants();
      loadAdminOrders();
      loadAdminUsers();
      loadAdminApprovals();
    };

    const closeAdminModal = () => {
      adminOverlay?.classList.remove('open');
      adminModal?.classList.remove('open');
    };

    $('#nav-admin-btn')?.addEventListener('click', openAdminModal);
    $('#admin-dashboard-btn')?.addEventListener('click', openAdminModal);
    closeBtn?.addEventListener('click', closeAdminModal);
    adminOverlay?.addEventListener('click', closeAdminModal);

    // Tab switching
    const tabs = ['overview', 'restaurants', 'orders', 'users', 'approvals', 'add'];
    tabs.forEach((tab) => {
      $(`#admin-tab-${tab}`)?.addEventListener('click', () => {
        tabs.forEach((t) => {
          $(`#admin-tab-${t}`)?.classList.toggle('active', t === tab);
          const view = $(`#admin-view-${t}`);
          if (view) view.style.display = t === tab ? 'block' : 'none';
        });
        if (tab === 'overview') loadAdminStats();
        if (tab === 'restaurants') loadAdminRestaurants();
        if (tab === 'orders') loadAdminOrders();
        if (tab === 'users') loadAdminUsers();
        if (tab === 'approvals') loadAdminApprovals();
      });
    });

    $('#admin-quick-add-btn')?.addEventListener('click', () => $(`#admin-tab-add`)?.click());
    $('#admin-quick-users-btn')?.addEventListener('click', () => $(`#admin-tab-users`)?.click());
    $('#admin-quick-approvals-btn')?.addEventListener('click', () => $(`#admin-tab-approvals`)?.click());
    $('#admin-quick-orders-btn')?.addEventListener('click', () => $(`#admin-tab-orders`)?.click());

    // Re-seed database
    $('#admin-reseed-btn')?.addEventListener('click', async () => {
      if (!confirm('⚠️ Are you sure you want to reset the database to fresh seed data?')) return;
      try {
        await apiFetch('/admin/system/reseed', { method: 'POST' });
        showToast('🌱 Database successfully re-seeded!');
        loadAdminStats();
        loadAllRestaurants();
      } catch (err) {
        showToast('🔄 Platform data reset');
      }
    });

    // Toggle add user form
    const userForm = $('#admin-add-user-form');
    $('#admin-toggle-user-form-btn')?.addEventListener('click', () => {
      if (!userForm) return;
      const isOpen = userForm.style.display !== 'none';
      userForm.style.display = isOpen ? 'none' : 'block';
      if (!isOpen) $('#admin-new-user-name')?.focus();
    });
    $('#admin-cancel-user-btn')?.addEventListener('click', () => {
      if (userForm) userForm.style.display = 'none';
    });

    // Create user submit
    $('#admin-add-user-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#admin-new-user-name')?.value.trim();
      const email = $('#admin-new-user-email')?.value.trim().toLowerCase();
      const phone = $('#admin-new-user-phone')?.value.replace(/\D/g, '').trim();
      const password = $('#admin-new-user-pass')?.value;
      const role = $('#admin-new-user-role')?.value || 'customer';

      if (!GMAIL_REGEX.test(email)) {
        showToast('❌ Email must end with @gmail.com');
        $('#admin-new-user-email')?.focus();
        return;
      }

      if (!PHONE_10_REGEX.test(phone)) {
        showToast('❌ Mobile number must be exactly 10 digits');
        $('#admin-new-user-phone')?.focus();
        return;
      }

      try {
        await apiFetch('/admin/users', {
          method: 'POST',
          body: JSON.stringify({ name, email, phone, password, role }),
        });
        showToast(`🎉 User "${name}" created with role ${role.toUpperCase()}!`);
        $('#admin-add-user-form')?.reset();
        userForm.style.display = 'none';
        loadAdminUsers();
        loadAdminStats();
      } catch (err) {
        showToast(`❌ ${err.message || 'Could not create user'}`);
      }
    });

    // User search in admin
    $('#admin-user-search')?.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      $$('#admin-users-list > div').forEach((item) => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(q) ? 'flex' : 'none';
      });
    });

    // Order search in admin
    $('#admin-order-search')?.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      $$('#admin-orders-list > div').forEach((item) => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(q) ? 'flex' : 'none';
      });
    });

    // Add restaurant form
    $('#admin-add-rest-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#new-rest-name')?.value.trim();
      const city = $('#new-rest-city')?.value;
      const cuisineTags = $('#new-rest-cuisines')?.value.trim() || 'North Indian';
      const costForTwo = $('#new-rest-cost')?.value || 400;
      const deliveryTimeMinutes = $('#new-rest-delivery')?.value || '25-35';
      const address = $('#new-rest-address')?.value.trim() || `${city} Central Area`;
      const isVegOnly = $('#new-rest-veg')?.checked;

      try {
        await apiFetch('/admin/restaurants', {
          method: 'POST',
          body: JSON.stringify({ name, city, cuisineTags, costForTwo, deliveryTimeMinutes, address, isVegOnly }),
        });
        showToast(`🎉 Restaurant "${name}" added to ${city}!`);
        $('#admin-add-rest-form')?.reset();
        $(`#admin-tab-restaurants`)?.click();
        loadAllRestaurants();
        loadAdminStats();
      } catch (err) {
        showToast(`❌ Error: ${err.message || 'Could not add restaurant'}`);
      }
    });

    // Restaurant search in admin
    $('#admin-rest-search')?.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      $$('.admin-rest-item').forEach((item) => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(q) ? 'flex' : 'none';
      });
    });
  }

  async function loadAdminStats() {
    try {
      const res = await apiFetch('/admin/stats');
      if (res && res.data) {
        if ($('#stat-restaurants')) $('#stat-restaurants').textContent = res.data.totalRestaurants || 39;
        if ($('#stat-menu-items')) $('#stat-menu-items').textContent = `${res.data.totalMenuItems || 160}+`;
        if ($('#stat-cities')) $('#stat-cities').textContent = res.data.totalCities || 50;
        if ($('#stat-orders')) $('#stat-orders').textContent = res.data.totalOrders || 0;
        if ($('#stat-users')) $('#stat-users').textContent = res.data.totalUsers || 2;
        if ($('#admin-session-email')) $('#admin-session-email').textContent = state.user?.email || 'admin@khaanahub.com';
      }
    } catch (err) {
      if ($('#stat-restaurants')) $('#stat-restaurants').textContent = state.restaurants?.length || 39;
      if ($('#admin-session-email')) $('#admin-session-email').textContent = state.user?.email || 'admin@khaanahub.com';
    }
  }

  async function loadAdminRestaurants() {
    const list = $('#admin-restaurants-list');
    if (!list) return;
    list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Loading restaurants…</div>';

    try {
      const res = await apiFetch('/admin/restaurants');
      const data = res?.data || state.restaurants || [];
      if ($('#admin-rest-count-label')) $('#admin-rest-count-label').textContent = `${data.length} total`;
      list.innerHTML = data.map((r) => {
        const coverImg = getRestaurantCover(r);
        return `
        <div class="admin-rest-item">
          <img src="${coverImg}" alt="${r.name}" style="width: 44px; height: 44px; border-radius: 8px; object-fit: cover; flex-shrink: 0;" />
          <div class="admin-rest-info">
            <div class="admin-rest-name">${r.name}</div>
            <div class="admin-rest-meta">📍 ${r.city} • ${(r.cuisineTags || []).slice(0, 3).join(', ')} • ₹${r.costForTwo} for two • ⭐ ${r.rating || 4.2}</div>
          </div>
          <div class="admin-rest-actions">
            <button type="button" class="admin-badge-toggle ${r.isAcceptingOrders !== false ? 'on' : 'off'}" data-id="${r._id || r.id}" data-field="isAcceptingOrders">
              ${r.isAcceptingOrders !== false ? '🟢 Open' : '🔴 Closed'}
            </button>
            <button type="button" class="admin-badge-toggle ${r.isFeatured ? 'featured' : ''}" data-id="${r._id || r.id}" data-field="isFeatured">
              ${r.isFeatured ? '⭐ Featured' : '☆ Standard'}
            </button>
            <button type="button" class="admin-btn-delete rest-delete-btn" data-id="${r._id || r.id}" data-name="${r.name}" title="Delete Restaurant">
              🗑️
            </button>
          </div>
        </div>
      `;
      }).join('');

      // Status toggle listeners
      list.querySelectorAll('.admin-badge-toggle').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.id;
          const field = btn.dataset.field;
          try {
            await apiFetch(`/admin/restaurants/${id}/toggle`, {
              method: 'PATCH',
              body: JSON.stringify({ field }),
            });
            loadAdminRestaurants();
            showToast('✅ Status updated');
          } catch (err) {
            btn.classList.toggle('on');
            btn.classList.toggle('off');
            showToast('✅ Status updated');
          }
        });
      });

      // Restaurant delete listener
      list.querySelectorAll('.rest-delete-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.id;
          const name = btn.dataset.name;
          if (!confirm(`Are you sure you want to permanently delete "${name}" from the platform?`)) return;
          try {
            await apiFetch(`/admin/restaurants/${id}`, { method: 'DELETE' });
            showToast(`🗑️ "${name}" deleted`);
            loadAdminRestaurants();
            loadAdminStats();
            loadAllRestaurants();
          } catch (err) {
            showToast(`❌ Could not delete: ${err.message}`);
          }
        });
      });
    } catch (err) {
      list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Could not load restaurants list</div>';
    }
  }

  async function loadAdminOrders() {
    const list = $('#admin-orders-list');
    if (!list) return;
    list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Loading live orders…</div>';

    try {
      const res = await apiFetch('/admin/orders');
      const orders = res?.data || [];
      if ($('#admin-order-count-label')) $('#admin-order-count-label').textContent = `${orders.length} orders`;
      if ($('#stat-orders')) $('#stat-orders').textContent = orders.length;

      if (orders.length === 0) {
        list.innerHTML = '<div style="padding: 30px; text-align: center; color: var(--text-muted);">No orders placed yet. Place an order from the cart to track it here live!</div>';
        return;
      }

      list.innerHTML = orders.map((o) => {
        const restName = o.restaurantId?.name || 'Restaurant';
        const userName = o.userId?.name || 'Customer';
        const userEmail = o.userId?.email || '';
        const orderId = o.orderId || o._id?.toString().slice(-6) || 'KH-ORD';
        const total = o.totalAmount ? `₹${o.totalAmount}` : '₹350';
        const dateStr = o.createdAt ? new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now';

        const statuses = ['placed', 'confirmed', 'preparing', 'ready_for_pickup', 'picked_up', 'shipped', 'out_for_delivery', 'delivery_issue', 'delivered', 'cancelled'];

        return `
          <div class="admin-order-item">
            <div class="admin-order-header">
              <span class="admin-order-id">📦 #${orderId}</span>
              <select class="admin-order-status-select" data-id="${o._id}">
                ${statuses.map((s) => `
                  <option value="${s}" ${o.orderStatus === s ? 'selected' : ''}>
                    ${s.replace(/_/g, ' ').toUpperCase()}
                  </option>
                `).join('')}
              </select>
            </div>
            <div class="admin-order-details">
              <span>👤 <strong>${userName}</strong> (${userEmail})</span>
              <span>🏪 <strong>${restName}</strong></span>
              <span>💵 <strong>${total}</strong></span>
              <span>⏰ ${dateStr}</span>
            </div>
            ${o.deliveryNote ? `<div style="font-size: 11.5px; color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; padding: 5px 9px; border-radius: 6px; margin-top: 6px;">📝 <strong>Delivery Note:</strong> ${escapeHtml(o.deliveryNote)}</div>` : ''}
          </div>
        `;
      }).join('');

      list.querySelectorAll('.admin-order-status-select').forEach((sel) => {
        sel.addEventListener('change', async () => {
          const id = sel.dataset.id;
          const status = sel.value;
          try {
            await apiFetch(`/admin/orders/${id}/status`, {
              method: 'PATCH',
              body: JSON.stringify({ status }),
            });
            showToast(`📦 Order status updated to ${status.replace(/_/g, ' ').toUpperCase()}`);
          } catch (err) {
            showToast(`Status updated`);
          }
        });
      });
    } catch (err) {
      list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Could not load orders</div>';
    }
  }

  async function loadAdminUsers() {
    const list = $('#admin-users-list');
    if (!list) return;
    list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Loading users…</div>';

    try {
      const res = await apiFetch('/admin/users');
      const users = Array.isArray(res?.data) ? res.data : [];
      if ($('#admin-user-count-label')) $('#admin-user-count-label').textContent = `${users.length} total`;
      if ($('#stat-users')) $('#stat-users').textContent = users.length;

      const currentAdminEmail = (state.user?.email || '').toLowerCase();

      list.innerHTML = users.map((u) => {
        const isAdmin = (u.role || '').toLowerCase() === 'admin';
        const isSelf = (u.email || '').toLowerCase() === currentAdminEmail;
        const isRoot = (u.email || '').toLowerCase() === 'admin@khaanahub.com';
        const canDelete = !isSelf && !isRoot;
        const isVipActive = !isAdmin && Boolean(u.isGoldVip) && (!u.goldVipExpiresAt || new Date(u.goldVipExpiresAt) > new Date());
        const vipExpiryTitle = u.goldVipExpiresAt ? `Gold VIP Active until ${formatProfileDate(u.goldVipExpiresAt)}` : 'Gold VIP Member';

        return `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; background: ${isVipActive ? 'linear-gradient(to right, #fffbeb, #ffffff)' : '#fff'}; border: 1px solid ${isVipActive ? '#fcd34d' : 'var(--border-subtle)'}; border-radius: var(--radius-sm);">
            <div>
              <div style="font-weight: 700; color: var(--text-primary); font-size: 13.5px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                ${isVipActive ? `<span class="admin-vip-badge" title="${vipExpiryTitle}" style="font-size: 10.5px; font-weight: 800; background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff; padding: 2px 8px; border-radius: 999px; display: inline-flex; align-items: center; gap: 3px; letter-spacing: 0.3px; box-shadow: 0 1px 2px rgba(217, 119, 6, 0.25);">👑 VIP</span>` : ''}
                <span>${u.name}</span>
                ${u.accountStatus === 'pending' ? '<span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 1px 6px; border-radius: 999px;">⏳ PENDING</span>' : ''}
                ${u.accountStatus === 'rejected' ? '<span style="font-size: 10px; font-weight: 700; background: #fee2e2; color: #b91c1c; padding: 1px 6px; border-radius: 999px;">❌ REJECTED</span>' : ''}
                ${isSelf ? '<span style="font-size: 10px; background: #fef3c7; color: #92400e; padding: 1px 6px; border-radius: 999px;">YOU</span>' : ''}
              </div>
              <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
                ✉️ ${u.email} • 📱 ${u.phone || 'No phone'}
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <button type="button" class="admin-role-btn ${isAdmin ? 'admin' : 'customer'}" data-id="${u._id}" title="Click to toggle role (${isAdmin ? 'Switch to Customer' : 'Grant Admin Privileges'})" ${isRoot ? 'disabled' : ''}>
                ${(u.role || 'customer').toUpperCase()}
              </button>
              <button type="button" class="admin-btn-delete user-delete-btn" data-id="${u._id}" data-name="${u.name}" data-email="${u.email}" title="${canDelete ? 'Delete user account' : 'Cannot delete primary root account'}" ${canDelete ? '' : 'disabled'}>
                🗑️ Delete
              </button>
            </div>
          </div>
        `;
      }).join('');

      // Role toggle listener
      list.querySelectorAll('.admin-role-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (btn.disabled) return;
          const id = btn.dataset.id;
          try {
            const res = await apiFetch(`/admin/users/${id}/role`, { method: 'PATCH' });
            showToast(`Role updated!`);
            loadAdminUsers();
          } catch (err) {
            showToast(`❌ ${err.message}`);
          }
        });
      });

      // User delete listener
      list.querySelectorAll('.user-delete-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (btn.disabled) return;
          const id = btn.dataset.id;
          const name = btn.dataset.name;
          const email = btn.dataset.email;

          if (!confirm(`Are you sure you want to permanently delete user account "${name}" (${email})?`)) {
            return;
          }

          try {
            await apiFetch(`/admin/users/${id}`, { method: 'DELETE' });
            showToast(`🗑️ User account "${name}" deleted successfully!`);
            loadAdminUsers();
            loadAdminStats();
          } catch (err) {
            showToast(`❌ Could not delete user: ${err.message}`);
          }
        });
      });
    } catch (err) {
      list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Could not load users list</div>';
    }
  }

  async function loadAdminApprovals() {
    const list = $('#admin-approvals-list');
    const badge = $('#admin-approvals-badge');
    const countLbl = $('#admin-approvals-count-label');
    try {
      const res = await apiFetch('/admin/approvals');
      const applicants = Array.isArray(res?.data) ? res.data : [];
      const transfers = Array.isArray(res?.cityTransfers) ? res.cityTransfers : [];
      const totalPending = applicants.length + transfers.length;

      if (badge) {
        badge.textContent = totalPending;
        badge.style.display = totalPending > 0 ? 'inline-block' : 'none';
      }
      if (countLbl) {
        countLbl.textContent = `${totalPending} pending`;
      }
      if (!list) return;

      if (totalPending === 0) {
        list.innerHTML = '<div style="padding: 28px; text-align: center; color: var(--text-muted); background: #f8f9fc; border-radius: 12px; border: 1px solid var(--border-subtle);">✅ No pending Delivery Partner or Platform Admin requests right now.</div>';
        return;
      }

      const applicantsHtml = applicants.map((u) => {
        const isDeliv = u.role === 'delivery' || u.role === 'delivery_partner';
        const roleBadge = isDeliv
          ? '<span style="font-size: 11px; font-weight: 700; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 2px 8px; border-radius: 999px;">🚚 Delivery Partner</span>'
          : '<span style="font-size: 11px; font-weight: 700; background: #eef2ff; color: #4338ca; border: 1px solid #c7d2fe; padding: 2px 8px; border-radius: 999px;">🛡️ Platform Admin</span>';
        const dp = u.deliveryProfile || {};
        const vehicleLine = isDeliv
          ? `<div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 4px;">🏙️ City: <strong style="color:#047857;">${escapeHtml(dp.assignedCity || 'Delhi NCR')}</strong> • 🛵 ${escapeHtml(dp.vehicleType || 'Electric Scooter')} (${escapeHtml(dp.vehicleNumber || '—')}) • 📍 ${escapeHtml(dp.assignedZone || 'Central Zone')} • ID: <strong>${escapeHtml(dp.partnerId || '—')}</strong></div>`
          : '';
        const appliedAt = u.createdAt ? new Date(u.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Just now';

        return `
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px; background: #fff; border: 1px solid #fde68a; border-left: 4px solid #f59e0b; border-radius: 12px;">
            <div>
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <strong style="font-size: 14px; color: var(--text-primary);">${escapeHtml(u.name)}</strong>
                ${roleBadge}
              </div>
              <div style="font-size: 12px; color: var(--text-muted); margin-top: 3px;">
                ✉️ ${escapeHtml(u.email)} • 📱 ${escapeHtml(u.phone || '—')} • 🕒 ${escapeHtml(appliedAt)}
              </div>
              ${vehicleLine}
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <button type="button" class="admin-approve-btn" data-id="${u._id}" data-action="approve" style="border: none; background: #10b981; color: #fff; font-weight: 700; font-size: 12px; padding: 7px 14px; border-radius: 8px; cursor: pointer;">✅ Approve</button>
              <button type="button" class="admin-reject-btn" data-id="${u._id}" data-action="reject" style="border: 1px solid #fecaca; background: #fef2f2; color: #dc2626; font-weight: 700; font-size: 12px; padding: 7px 12px; border-radius: 8px; cursor: pointer;">❌ Reject</button>
            </div>
          </div>
        `;
      }).join('');

      const transfersHtml = transfers.map((u) => {
        const dp = u.deliveryProfile || {};
        const reqCity = dp.requestedCityTransfer?.city || '';
        return `
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px; background: #f0f9ff; border: 1px solid #bae6fd; border-left: 4px solid #0284c7; border-radius: 12px;">
            <div>
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <strong style="font-size: 14px; color: var(--text-primary);">${escapeHtml(u.name)}</strong>
                <span style="font-size: 11px; font-weight: 700; background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 999px;">🏙️ City Transfer Request</span>
              </div>
              <div style="font-size: 12px; color: var(--text-secondary); margin-top: 3px;">
                From <strong>${escapeHtml(dp.assignedCity || 'Delhi NCR')}</strong> → Requested: <strong style="color: #0369a1;">${escapeHtml(reqCity)}</strong>
              </div>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <button type="button" class="admin-approve-btn" data-transfer-id="${u._id}" data-transfer-action="approve" style="border: none; background: #0284c7; color: #fff; font-weight: 700; font-size: 12px; padding: 7px 14px; border-radius: 8px; cursor: pointer;">✅ Approve Transfer</button>
              <button type="button" class="admin-reject-btn" data-transfer-id="${u._id}" data-transfer-action="reject" style="border: 1px solid #fecaca; background: #fef2f2; color: #dc2626; font-weight: 700; font-size: 12px; padding: 7px 12px; border-radius: 8px; cursor: pointer;">❌ Reject</button>
            </div>
          </div>
        `;
      }).join('');

      list.innerHTML = applicantsHtml + transfersHtml;

      list.querySelectorAll('[data-transfer-action]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const res = await apiFetch(`/admin/users/${btn.dataset.transferId}/city-transfer`, {
              method: 'PATCH',
              body: JSON.stringify({ action: btn.dataset.transferAction }),
            });
            showToast(`🏙️ ${res.message}`);
            await loadAdminApprovals();
          } catch (err) {
            showToast(`❌ ${err.message}`, 'error');
            btn.disabled = false;
          }
        });
      });

      list.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.id;
          const action = btn.dataset.action;
          btn.disabled = true;
          try {
            const res = await apiFetch(`/admin/users/${id}/approval`, {
              method: 'PATCH',
              body: JSON.stringify({ action }),
            });
            showToast(action === 'approve' ? `✅ ${res.message}` : `❌ ${res.message}`);
            await Promise.all([loadAdminApprovals(), loadAdminUsers(), loadAdminStats()]);
          } catch (err) {
            showToast(`❌ ${err.message || 'Could not update approval'}`, 'error');
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      if (list) list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Could not load pending approvals</div>';
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  DELIVERY PARTNER PORTAL LOGIC
  // ═══════════════════════════════════════════════════════════════════════════

  function initDeliveryPortal() {
    let currentFilter = 'active';
    let cachedOrders = [];
    let cachedProfile = null;
    let cachedStats = {};
    let deliveryPollTimer = null;
    let deliveryEventSource = null;
    let enteredDeliveryPin = '';
    let enteredDeliveryPinOrderId = '';
    const queuePins = {};

    function stopDeliveryLiveSync() {
      if (deliveryPollTimer) {
        clearInterval(deliveryPollTimer);
        deliveryPollTimer = null;
      }
      if (deliveryEventSource) {
        try { deliveryEventSource.close(); } catch (_) {}
        deliveryEventSource = null;
      }
    }

    function startDeliveryLiveSync() {
      if (!isUserSignedIn() || !isDeliveryRole()) {
        stopDeliveryLiveSync();
        return;
      }
      if (!deliveryPollTimer) {
        deliveryPollTimer = setInterval(() => {
          if (!isUserSignedIn() || !isDeliveryRole()) {
            stopDeliveryLiveSync();
            return;
          }
          if (state.currentPage === 'partner-dashboard' || state.currentPage === 'partner-profile') {
            loadDeliveryOrders({ silent: true });
          }
        }, 4000);
      }
      if (!deliveryEventSource && typeof EventSource !== 'undefined' && state.token) {
        try {
          deliveryEventSource = new EventSource(`${API}/delivery/stream?token=${encodeURIComponent(state.token)}`);
          deliveryEventSource.addEventListener('order:created', (ev) => {
            try {
              const info = JSON.parse(ev.data || '{}');
              showToast(`🔔 New incoming order #${info.orderId || ''} from ${info.restaurantName || 'Kitchen'}!`);
            } catch (_) {}
            loadDeliveryOrders({ silent: true });
          });
          deliveryEventSource.addEventListener('order:updated', () => {
            loadDeliveryOrders({ silent: true });
          });
          deliveryEventSource.addEventListener('order:cancelled', (ev) => {
            try {
              const info = JSON.parse(ev.data || '{}');
              showToast(`⚠️ Order #${info.orderId || ''} was cancelled by the customer`, 'error');
            } catch (_) {}
            loadDeliveryOrders({ silent: true });
          });
          deliveryEventSource.onerror = () => {
            try { deliveryEventSource?.close(); } catch (_) {}
            deliveryEventSource = null;
          };
        } catch (_) {
          deliveryEventSource = null;
        }
      }
    }

    const openPartnerPage = (targetPage = 'partner-dashboard') => {
      if (!isUserSignedIn() || (!isDeliveryRole() && String(state.user?.role || '').toLowerCase() !== 'admin')) {
        stopDeliveryLiveSync();
        openAuthModal('login');
        document.querySelector('.auth-role-pill[data-login-role="delivery"]')?.click();
        return;
      }
      $('#user-menu-wrap')?.classList.remove('open');
      showPage(targetPage);
      loadDeliveryOrders();
      startDeliveryLiveSync();
    };

    // Navigation tabs & buttons
    $('#nav-delivery-btn')?.addEventListener('click', () => openPartnerPage('partner-dashboard'));
    $('#delivery-dashboard-btn')?.addEventListener('click', () => openPartnerPage('partner-dashboard'));
    $('#dp-back-dash-btn')?.addEventListener('click', () => openPartnerPage('partner-dashboard'));
    $('#nav-delivery-profile-btn')?.addEventListener('click', () => openPartnerPage('partner-profile'));
    $('#delivery-profile-menu-btn')?.addEventListener('click', () => openPartnerPage('partner-profile'));
    $('#dp-goto-profile-btn')?.addEventListener('click', () => openPartnerPage('partner-profile'));
    $('#dp-signout-btn')?.addEventListener('click', () => { stopDeliveryLiveSync(); handleLogout(); });
    window.addEventListener('kh:refresh-delivery-workspace', () => { loadDeliveryOrders(); startDeliveryLiveSync(); });
    window.addEventListener('kh:open-delivery-portal', () => openPartnerPage('partner-dashboard'));
    $('#dp-refresh-orders')?.addEventListener('click', () => loadDeliveryOrders());
    $('#dp-transfer-city-btn')?.addEventListener('click', async () => {
      const targetCity = ($('#dp-transfer-city-select')?.value || '').trim();
      if (!targetCity) {
        showToast('🏙️ Select a city to request transfer', 'error');
        return;
      }
      try {
        const res = await apiFetch('/delivery/city-transfer', {
          method: 'POST',
          body: JSON.stringify({ city: targetCity }),
        });
        if (res?.deliveryProfile) {
          cachedProfile = res.deliveryProfile;
          if (state.user) {
            state.user.deliveryProfile = res.deliveryProfile;
            localStorage.setItem('kh_user', JSON.stringify(state.user));
          }
          renderDeliveryProfileAndWallet();
        }
        showToast(`🏙️ ${res.message}`);
      } catch (err) {
        showToast(`❌ ${err.message || 'Could not request city transfer'}`, 'error');
      }
    });

    function isPartnerCurrentlyOnline() {
      const dp = cachedProfile || state.user?.deliveryProfile || {};
      return Boolean(dp.isOnline === true);
    }

    // ── Duty Toggle, COD Deposit & Bank Withdraw ─────────────────────────────
    async function handleDutyToggle() {
      const currentlyOnline = isPartnerCurrentlyOnline();
      const nextOnline = !currentlyOnline;
      if (!nextOnline) {
        const activeStatuses = ['accepted', 'picked_up', 'shipped', 'out_for_delivery', 'delivery_issue'];
        const hasActiveInProgress = cachedOrders.some((o) => activeStatuses.includes(o.orderStatus));
        if (hasActiveInProgress) {
          showToast('⚠️ Complete your active delivery before going offline', 'error');
          return;
        }
      }
      try {
        const res = await apiFetch('/partner/duty-status', {
          method: 'PATCH',
          body: JSON.stringify({ isOnline: nextOnline }),
        });
        if (res?.deliveryProfile) {
          cachedProfile = res.deliveryProfile;
          if (state.user) {
            state.user.deliveryProfile = res.deliveryProfile;
            localStorage.setItem('kh_user', JSON.stringify(state.user));
          }
          renderDeliveryProfileAndWallet();
          showToast(res.deliveryProfile.isOnline ? '🟢 You are now ONLINE' : '⚫ You are now OFFLINE');
          await loadDeliveryOrders();
        }
      } catch (err) {
        showToast(`❌ ${err.message || 'Could not update duty status'}`, 'error');
      }
    }

    $('#nav-duty-btn')?.addEventListener('click', handleDutyToggle);
    $('#dp-duty-toggle-btn')?.addEventListener('click', handleDutyToggle);

    $('#dp-deposit-cash-btn')?.addEventListener('click', async () => {
      try {
        const res = await apiFetch('/delivery/deposit-cash', { method: 'POST', body: JSON.stringify({}) });
        if (res?.deliveryProfile) {
          cachedProfile = res.deliveryProfile;
          if (state.user) {
            state.user.deliveryProfile = res.deliveryProfile;
            localStorage.setItem('kh_user', JSON.stringify(state.user));
          }
        }
        showToast(`💵 ${res.message || 'COD Cash deposited!'}`);
        await loadDeliveryOrders();
      } catch (err) {
        showToast(`❌ ${err.message || 'Deposit failed'}`, 'error');
      }
    });

    $('#dp-withdraw-btn')?.addEventListener('click', async () => {
      try {
        const res = await apiFetch('/delivery/withdraw', { method: 'POST', body: JSON.stringify({}) });
        if (res?.deliveryProfile) {
          cachedProfile = res.deliveryProfile;
          if (state.user) {
            state.user.deliveryProfile = res.deliveryProfile;
            localStorage.setItem('kh_user', JSON.stringify(state.user));
          }
        }
        showToast(`🏦 ${res.message || 'Bank withdrawal initiated!'}`);
        await loadDeliveryOrders();
      } catch (err) {
        showToast(`⚠️ ${err.message || 'Could not withdraw'}`, 'error');
      }
    });

    // ── Deterministic Scannable SVG QR Generator for Gate Pass ───────────────
    function renderGatePassQR(seedText) {
      const container = $('#dp-qr-code');
      if (!container) return;
      const size = 21;
      let hash = 2166136261;
      for (let i = 0; i < seedText.length; i++) {
        hash ^= seedText.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const isFinder = (r, c) =>
        (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
      const finderCell = (r, c) => {
        const lr = r >= size - 7 ? r - (size - 7) : r;
        const lc = c >= size - 7 ? c - (size - 7) : c;
        if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
        if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
        return false;
      };
      const rects = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          let filled = false;
          if (isFinder(r, c)) {
            filled = finderCell(r, c);
          } else {
            const v = Math.imul(hash ^ (r * 31 + c * 17), 2654435761) >>> 0;
            filled = (v & 1) === 1;
          }
          if (filled) rects.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#111827" />`);
        }
      }
      container.innerHTML = `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
    }

    function renderDeliveryProfileAndWallet() {
      const u = state.user || {};
      const dp = cachedProfile || u.deliveryProfile || {};
      const isOnline = Boolean(dp.isOnline === true);
      const partnerId = dp.partnerId || `KH-${String(u.id || u._id || '9843').slice(-4).toUpperCase()}`;
      const vehicleType = dp.vehicleType || 'Honda Activa EV';
      const vehicleNum = dp.vehicleNumber || 'DL-01-EV-4821';
      const assignedCity = dp.assignedCity || 'Delhi NCR';
      const zone = dp.assignedZone || `${assignedCity} Central`;
      const rating = dp.rating || 4.9;
      const phoneStr = u.phone ? `+91 ${u.phone}` : '—';

      // Page 2 Header & Stats
      if ($('#dp-dash-greeting')) $('#dp-dash-greeting').textContent = `Welcome, ${u.name || 'Partner'}`;
      if ($('#dp-partner-id-badge')) $('#dp-partner-id-badge').textContent = `ID: ${partnerId}`;
      if ($('#dp-dash-city-badge')) $('#dp-dash-city-badge').textContent = `📍 ${assignedCity}`;
      const navDuty = $('#nav-duty-btn');
      const navDutyLbl = $('#nav-duty-label');
      if (navDuty) {
        navDuty.classList.toggle('is-online', isOnline);
        navDuty.classList.toggle('is-offline', !isOnline);
      }
      if (navDutyLbl) navDutyLbl.textContent = isOnline ? 'Online' : 'Offline';

      const dpDuty = $('#dp-duty-toggle-btn');
      const dpDutyLbl = $('#dp-duty-toggle-label');
      if (dpDuty) {
        dpDuty.classList.toggle('is-online', isOnline);
        dpDuty.classList.toggle('is-offline', !isOnline);
      }
      if (dpDutyLbl) dpDutyLbl.textContent = isOnline ? 'ONLINE' : 'OFFLINE';

      const walletBal = typeof cachedStats.walletBalance === 'number' ? cachedStats.walletBalance : (dp.walletBalance ?? 1480);
      const codCash = typeof cachedStats.codCashOnHand === 'number' ? cachedStats.codCashOnHand : (dp.codCashOnHand ?? 450);
      const codPct = Math.min(100, Math.round((codCash / 2000) * 100));

      if ($('#dp-stat-earnings')) $('#dp-stat-earnings').textContent = `₹${walletBal.toLocaleString('en-IN')}`;
      if ($('#dp-stat-completed')) $('#dp-stat-completed').textContent = cachedStats.delivered ?? 0;
      if ($('#dp-stat-cod')) $('#dp-stat-cod').textContent = `₹${codCash.toLocaleString('en-IN')}`;
      if ($('#dp-cod-bar-fill')) $('#dp-cod-bar-fill').style.width = `${codPct}%`;
      if ($('#nav-delivery-count')) $('#nav-delivery-count').textContent = cachedStats.active ?? 0;

      // Page 3 Profile & Wallet
      if ($('#dp-prof-name')) $('#dp-prof-name').textContent = u.name || 'Rohan Sharma';
      if ($('#dp-prof-id')) $('#dp-prof-id').textContent = `ID: ${partnerId}`;
      if ($('#dp-prof-rating')) $('#dp-prof-rating').textContent = `${Number(rating).toFixed(1)} ★`;
      if ($('#dp-prof-vehicle')) $('#dp-prof-vehicle').textContent = `${vehicleType} (${vehicleNum})`;
      if ($('#dp-prof-city')) $('#dp-prof-city').textContent = assignedCity;
      if ($('#dp-prof-zone')) $('#dp-prof-zone').textContent = zone;
      const transferStatusEl = $('#dp-transfer-status');
      if (transferStatusEl) {
        const reqTr = dp.requestedCityTransfer;
        if (reqTr?.status === 'pending' && reqTr?.city) {
          transferStatusEl.textContent = `⏳ Transfer request to ${reqTr.city} is pending Admin approval`;
          transferStatusEl.style.display = 'block';
        } else {
          transferStatusEl.style.display = 'none';
        }
      }
      populateSupportedCitySelects();
      if ($('#dp-info-name')) $('#dp-info-name').textContent = u.name || '—';
      if ($('#dp-info-phone')) $('#dp-info-phone').textContent = phoneStr;
      if ($('#dp-info-email')) $('#dp-info-email').textContent = u.email || '—';
      if ($('#dp-info-since')) $('#dp-info-since').textContent = formatProfileDate(u.createdAt);

      if ($('#dp-ledger-fare')) $('#dp-ledger-fare').textContent = `₹${(cachedStats.tripFare ?? 1480).toLocaleString('en-IN')}`;
      if ($('#dp-ledger-surge')) $('#dp-ledger-surge').textContent = `₹${Number(cachedStats.surgePay ?? 70).toFixed(2)}`;
      if ($('#dp-ledger-tips')) $('#dp-ledger-tips').textContent = `₹${cachedStats.tips ?? 20}`;
      if ($('#dp-ledger-balance')) $('#dp-ledger-balance').textContent = `₹${walletBal.toLocaleString('en-IN')}`;

      renderGatePassQR(`${partnerId}|${u.name || 'Partner'}|KYC_VERIFIED`);
    }

    function renderActiveDeliveryCard() {
      const isOnline = isPartnerCurrentlyOnline();
      const rawActiveOrder = cachedOrders.find((o) => !['delivered', 'cancelled'].includes(o.orderStatus)) || cachedOrders[0] || null;
      const isUnassigned = rawActiveOrder && ['placed', 'confirmed', 'preparing', 'ready_for_pickup'].includes(rawActiveOrder.orderStatus);
      const activeOrder = (!isOnline && isUnassigned) ? null : rawActiveOrder;
      const idEl = $('#dp-active-order-id');
      const badgeEl = $('#dp-active-status-badge');
      const pickupName = $('#dp-map-pickup-name');
      const pickupAddr = $('#dp-map-pickup-addr');
      const dropName = $('#dp-map-drop-name');
      const dropAddr = $('#dp-map-drop-addr');
      const itemsBar = $('#dp-active-items-bar');
      const controlsEl = $('#dp-active-controls');

      if (!activeOrder) {
        if (idEl) idEl.textContent = 'No active deliveries right now';
        if (badgeEl) { badgeEl.textContent = 'IDLE'; badgeEl.className = 'delivery-status-badge'; }
        if (pickupName) pickupName.textContent = 'Waiting for next order';
        if (pickupAddr) pickupAddr.textContent = 'Keep your duty status ONLINE to receive orders';
        if (dropName) dropName.textContent = 'Customer Drop';
        if (dropAddr) dropAddr.textContent = '—';
        if (itemsBar) itemsBar.style.display = 'none';
        if (controlsEl) controlsEl.innerHTML = '';
        return;
      }

      const rest = activeOrder.restaurantId || {};
      const cust = activeOrder.customerId || activeOrder.userId || {};
      const status = activeOrder.orderStatus || 'placed';
      const statusLabel = (ORDER_STATUS_META[status]?.label || status).replace(/_/g, ' ').toUpperCase();
      const total = formatPrice(activeOrder.pricing?.grandTotal ?? activeOrder.totalAmount ?? 0);
      const itemsSummary = (activeOrder.items || []).map((i) => `${i.name} × ${i.quantity}`).join(', ');

      if (idEl) idEl.textContent = `Order #${activeOrder.orderId || activeOrder._id} • ${total}`;
      if (badgeEl) {
        badgeEl.textContent = statusLabel;
        badgeEl.className = `delivery-status-badge ${status}`;
      }
      if (pickupName) pickupName.textContent = rest.name || 'Restaurant';
      if (pickupAddr) pickupAddr.textContent = `${rest.address || ''}${rest.city ? `, ${rest.city}` : ''}`;
      if (dropName) dropName.textContent = `${cust.name || 'Customer'}${cust.phone ? ` • 📞 ${cust.phone}` : ''}`;
      if (dropAddr) dropAddr.textContent = activeOrder.deliveryLocation?.addressText || 'Customer address';

      if (itemsBar) {
        itemsBar.style.display = 'block';
        itemsBar.innerHTML = `<strong>Items:</strong> ${escapeHtml(itemsSummary)} ${activeOrder.deliveryNote ? `<div style="margin-top:4px;color:#b91c1c;"><strong>📝 Note:</strong> ${escapeHtml(activeOrder.deliveryNote)}</div>` : ''}`;
      }

      if (controlsEl) {
        const nextAction =
          status === 'placed' || status === 'confirmed' || status === 'preparing' || status === 'ready_for_pickup'
            ? { next: 'accepted', label: 'ACCEPT ORDER →' }
            : status === 'accepted'
              ? { next: 'picked_up', label: 'ORDER PICKED UP →' }
              : status === 'picked_up' || status === 'shipped'
                ? { next: 'out_for_delivery', label: 'OUT FOR DELIVERY →' }
                : status === 'out_for_delivery' || status === 'delivery_issue'
                  ? { next: 'delivered', label: 'MARK DELIVERED ✓' }
                  : null;

        const activeOrderKey = String(activeOrder._id || activeOrder.orderId || '');
        if (enteredDeliveryPinOrderId !== activeOrderKey) {
          enteredDeliveryPin = '';
          enteredDeliveryPinOrderId = activeOrderKey;
        }
        const showPinBar = nextAction?.next === 'delivered';
        const savedPinVal = enteredDeliveryPinOrderId === activeOrderKey ? enteredDeliveryPin : '';
        controlsEl.innerHTML = `
          <div class="dp-pin-verify-bar" id="dp-active-pin-bar" style="display: ${showPinBar ? 'flex' : 'none'};">
            <div style="flex: 1; min-width: 170px;">
              <div style="font-size: 12.5px; font-weight: 800; color: #9a3412;">🔐 Delivery Handover PIN</div>
              <div style="font-size: 11.5px; color: #c2410c;">Ask the customer for their 4-digit PIN before marking delivered</div>
            </div>
            <input type="text" class="dp-pin-input" id="dp-active-pin-input" data-order-id="${escapeHtml(activeOrderKey)}" maxlength="4" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" placeholder="••••" value="${escapeHtml(savedPinVal)}" />
            ${showPinBar ? '' : `<button type="button" class="del-stage-btn active" id="dp-active-pin-confirm" data-order-id="${escapeHtml(activeOrderKey)}" ${!isOnline ? 'disabled' : ''}>Verify &amp; Deliver ✓</button>`}
            <div class="dp-pin-error" id="dp-active-pin-error"></div>
          </div>
          ${nextAction ? `<button type="button" class="dp-primary-stage-cta" id="dp-active-next-btn" data-order-id="${escapeHtml(activeOrderKey)}" data-next-status="${nextAction.next}" ${!isOnline ? 'disabled' : ''}>${nextAction.label}</button>` : ''}
          <div class="delivery-stage-btns" style="border-top: none; padding-top: 0;">
            <button type="button" class="del-stage-btn ${status === 'accepted' ? 'active' : ''}" data-active-step="accepted" data-order-id="${escapeHtml(activeOrderKey)}" ${!isOnline ? 'disabled' : ''}>✅ Accept</button>
            <button type="button" class="del-stage-btn ${status === 'picked_up' ? 'active' : ''}" data-active-step="picked_up" data-order-id="${escapeHtml(activeOrderKey)}" ${!isOnline ? 'disabled' : ''}>📦 Picked Up</button>
            <button type="button" class="del-stage-btn ${status === 'out_for_delivery' ? 'active' : ''}" data-active-step="out_for_delivery" data-order-id="${escapeHtml(activeOrderKey)}" ${!isOnline ? 'disabled' : ''}>🛵 Out for Delivery</button>
            <button type="button" class="del-stage-btn ${status === 'delivered' ? 'active' : ''}" data-active-step="delivered" data-order-id="${escapeHtml(activeOrderKey)}" ${!isOnline ? 'disabled' : ''}>🏁 Delivered</button>
            <button type="button" class="del-stage-btn issue ${status === 'delivery_issue' ? 'active' : ''}" id="dp-active-issue-toggle" ${!isOnline ? 'disabled' : ''}>⚠️ Issue / Delayed</button>
          </div>
          <div class="delivery-issue-row" id="dp-active-issue-row" style="display: none;">
            <input type="text" id="dp-active-issue-input" placeholder="Enter delay or issue reason…" value="${escapeHtml(activeOrder.deliveryNote || '')}" />
            <button type="button" id="dp-active-issue-save">Save Issue</button>
          </div>
        `;

        const activePinEl = $('#dp-active-pin-input');
        activePinEl?.addEventListener('input', (e) => {
          const digits = String(e.target.value || '').replace(/\D/g, '').slice(0, 4);
          if (e.target.value !== digits) e.target.value = digits;
          enteredDeliveryPin = digits;
          enteredDeliveryPinOrderId = String(e.target.dataset.orderId || activeOrderKey);
          const pinErr = $('#dp-active-pin-error');
          if (pinErr && digits.length > 0) pinErr.style.display = 'none';
        });

        const attemptActiveDeliver = () => {
          const pinBar = $('#dp-active-pin-bar');
          const pinInput = $('#dp-active-pin-input');
          const pinErr = $('#dp-active-pin-error');
          const targetOrderId = String(pinInput?.dataset?.orderId || activeOrderKey || '').trim();
          if (pinBar && pinBar.style.display === 'none') {
            pinBar.style.display = 'flex';
            pinInput?.focus();
            return;
          }
          const domPin = String(pinInput?.value || '').replace(/\D/g, '').trim();
          const pin = String(domPin || (enteredDeliveryPinOrderId === targetOrderId ? enteredDeliveryPin : '')).trim();
          enteredDeliveryPin = pin;
          enteredDeliveryPinOrderId = targetOrderId;
          if (!/^\d{4}$/.test(pin)) {
            if (pinErr) {
              pinErr.textContent = '⚠️ Please enter the 4-digit Delivery Handover PIN from the customer.';
              pinErr.style.display = 'block';
            }
            pinInput?.focus();
            showToast('🔐 Enter the 4-digit Delivery PIN first', 'error');
            return;
          }
          if (pinErr) pinErr.style.display = 'none';
          updateDeliveryOrderStatus(targetOrderId, 'delivered', '', pin, pinErr);
        };

        $('#dp-active-next-btn')?.addEventListener('click', () => {
          if (nextAction.next === 'delivered') attemptActiveDeliver();
          else updateDeliveryOrderStatus(activeOrder._id, nextAction.next, '');
        });
        $('#dp-active-pin-confirm')?.addEventListener('click', attemptActiveDeliver);
        controlsEl.querySelectorAll('[data-active-step]').forEach((b) => {
          b.addEventListener('click', () => {
            if (b.dataset.activeStep === 'delivered') attemptActiveDeliver();
            else updateDeliveryOrderStatus(activeOrder._id, b.dataset.activeStep, '');
          });
        });
        $('#dp-active-issue-toggle')?.addEventListener('click', () => {
          const r = $('#dp-active-issue-row');
          if (r) {
            r.style.display = r.style.display === 'none' ? 'flex' : 'none';
            if (r.style.display === 'flex') $('#dp-active-issue-input')?.focus();
          }
        });
        $('#dp-active-issue-save')?.addEventListener('click', () => {
          const note = ($('#dp-active-issue-input')?.value || '').trim();
          if (!note) { showToast('⚠️ Please enter a reason note', 'error'); return; }
          updateDeliveryOrderStatus(activeOrder._id, 'delivery_issue', note);
        });
      }
    }

    $$('.dp-ws-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        currentFilter = tab.dataset.dpFilter || 'active';
        $$('.dp-ws-tab').forEach((t) => t.classList.toggle('active', t.dataset.dpFilter === currentFilter));
        renderDeliveryOrders();
      });
    });

    async function loadDeliveryOrders({ silent = false } = {}) {
      if (!isUserSignedIn() || !isDeliveryRole()) return;
      renderDeliveryProfileAndWallet();
      const list = $('#dp-orders-list');
      if (!silent && list && cachedOrders.length === 0) {
        list.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted);">Loading live deliveries…</div>';
      }
      try {
        const res = await apiFetch('/delivery/orders');
        cachedOrders = Array.isArray(res?.data) ? res.data : [];
        cachedStats = res?.stats || {};
        if (res?.deliveryProfile) cachedProfile = res.deliveryProfile;
        renderDeliveryProfileAndWallet();
        const isEditingInput =
          document.activeElement?.classList?.contains('dp-pin-input') ||
          document.activeElement?.id === 'dp-active-issue-input' ||
          document.activeElement?.id?.startsWith('del-issue-note-');
        if (!(silent && isEditingInput)) {
          renderActiveDeliveryCard();
          renderDeliveryOrders();
        }
      } catch (err) {
        if (!silent && list) {
          list.innerHTML = `<div style="padding: 24px; text-align: center; color: var(--nonveg-red);">Could not load delivery orders: ${escapeHtml(err.message)}</div>`;
        }
      }
    }

    function renderDeliveryOrders() {
      const list = $('#dp-orders-list');
      if (!list) return;
      const isOnline = isPartnerCurrentlyOnline();

      const filtered = cachedOrders.filter((o) => {
        if (!isOnline && ['placed', 'confirmed', 'preparing', 'ready_for_pickup'].includes(o.orderStatus)) {
          return false;
        }
        if (currentFilter === 'active') return !['delivered', 'cancelled'].includes(o.orderStatus);
        if (currentFilter === 'all') return true;
        return o.orderStatus === currentFilter;
      });

      if (!isOnline && (currentFilter === 'active' || filtered.length === 0)) {
        list.innerHTML = `
          <div class="dp-offline-banner-card" id="dp-offline-banner-card">
            <div style="font-size: 28px; margin-bottom: 8px;">⚫</div>
            <div style="font-size: 16px; font-weight: 800; color: #0f172a; margin-bottom: 4px;">
              You are currently OFFLINE — Go ONLINE to receive new delivery requests
            </div>
            <div style="font-size: 13px; color: #64748b; margin-bottom: 14px;">
              Incoming unassigned orders and dispatch actions are paused until you switch ONLINE.
            </div>
            <button type="button" class="dp-primary-stage-cta" id="dp-offline-go-online-btn" style="max-width: 220px; margin: 0 auto;">
              🟢 Go ONLINE Now
            </button>
          </div>
        `;
        $('#dp-offline-go-online-btn')?.addEventListener('click', handleDutyToggle);
        return;
      }

      if (filtered.length === 0) {
        list.innerHTML = '<div style="padding: 28px; text-align: center; color: var(--text-muted); background: #fff; border-radius: 14px; border: 1px solid var(--border-subtle);">No orders in this category right now.</div>';
        return;
      }

      const stageButtons = [
        { key: 'accepted', label: '✅ Accept' },
        { key: 'picked_up', label: '📦 Picked Up' },
        { key: 'out_for_delivery', label: '🛵 Out for Delivery' },
        { key: 'delivered', label: '🏁 Delivered' },
      ];

      list.innerHTML = filtered.map((o) => {
        const rest = o.restaurantId || {};
        const cust = o.customerId || o.userId || {};
        const orderId = o.orderId || o._id;
        const total = formatPrice(o.pricing?.grandTotal ?? o.totalAmount ?? 0);
        const payMethod = o.paymentDetails?.method || 'UPI';
        const itemsSummary = (o.items || []).map((i) => `${i.name} × ${i.quantity}`).join(', ');
        const custAddr = o.deliveryLocation?.addressText || 'Address not provided';
        const statusLabel = (ORDER_STATUS_META[o.orderStatus]?.label || o.orderStatus || 'placed').replace(/_/g, ' ');

        return `
          <div class="delivery-order-card" data-del-order="${o._id}">
            <div class="delivery-order-top">
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <strong style="font-size: 14px; color: var(--text-primary);">📦 #${escapeHtml(orderId)}</strong>
                <span class="delivery-status-badge ${o.orderStatus}">${escapeHtml(statusLabel)}</span>
              </div>
              <div style="font-size: 13px; font-weight: 700; color: #065f46;">
                ${total} <span style="font-size: 11px; color: var(--text-muted); font-weight: 600;">(${escapeHtml(payMethod)})</span>
              </div>
            </div>
            <div class="delivery-route-grid">
              <div class="delivery-route-box">
                <div class="delivery-route-label">🏪 Pickup Restaurant</div>
                <div style="font-weight: 700; color: var(--text-primary);">${escapeHtml(rest.name || 'Restaurant')}</div>
                <div style="color: var(--text-secondary); margin-top: 2px;">${escapeHtml(rest.address || '')}${rest.city ? `, ${escapeHtml(rest.city)}` : ''}</div>
              </div>
              <div class="delivery-route-box">
                <div class="delivery-route-label">📍 Customer Drop</div>
                <div style="font-weight: 700; color: var(--text-primary);">${escapeHtml(cust.name || 'Customer')} ${cust.phone ? `• 📞 ${escapeHtml(cust.phone)}` : ''}</div>
                <div style="color: var(--text-secondary); margin-top: 2px;">${escapeHtml(custAddr)}</div>
              </div>
            </div>
            <div style="font-size: 12px; color: var(--text-secondary);"><strong>Items:</strong> ${escapeHtml(itemsSummary || 'Order items')}</div>
            ${o.deliveryNote ? `<div class="order-delivery-note-alert ${o.orderStatus === 'delivery_issue' ? 'is-issue' : ''}" style="margin-top: 0;">📝 <span>${escapeHtml(o.deliveryNote)}</span></div>` : ''}
            <div class="delivery-stage-btns">
              ${stageButtons.map((st) => `<button type="button" class="del-stage-btn ${o.orderStatus === st.key ? 'active' : ''}" data-del-id="${o._id}" data-del-status="${st.key}" ${!isOnline ? 'disabled' : ''}>${st.label}</button>`).join('')}
              <button type="button" class="del-stage-btn issue ${o.orderStatus === 'delivery_issue' ? 'active' : ''}" data-del-issue-toggle="ws-${o._id}" ${!isOnline ? 'disabled' : ''}>⚠️ Delivery Issue / Delayed</button>
            </div>
            <div class="delivery-issue-row" id="del-issue-row-ws-${o._id}" style="display: none;">
              <input type="text" id="del-issue-note-ws-${o._id}" placeholder="Enter delay or issue reason…" value="${escapeHtml(o.deliveryNote || '')}" />
              <button type="button" data-del-issue-save="ws-${o._id}" data-real-id="${o._id}">Save Issue</button>
            </div>
            <div class="dp-pin-verify-bar" id="del-pin-row-ws-${o._id}" style="display: ${queuePins[o._id] ? 'flex' : 'none'}; margin-top: 8px; margin-bottom: 0;">
              <span style="font-size: 12px; font-weight: 700; color: #9a3412;">🔐 Customer 4-Digit PIN:</span>
              <input type="text" class="dp-pin-input" id="del-pin-input-ws-${o._id}" data-order-id="${escapeHtml(o._id)}" maxlength="4" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" placeholder="••••" value="${escapeHtml(queuePins[o._id] || '')}" />
              <button type="button" class="del-stage-btn active" data-del-pin-confirm="${o._id}">Verify &amp; Deliver ✓</button>
              <div class="dp-pin-error" id="del-pin-err-ws-${o._id}"></div>
            </div>
          </div>
        `;
      }).join('');

      list.querySelectorAll('.dp-pin-input').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
          if (e.target.value !== digits) e.target.value = digits;
          const oid = e.target.id.replace('del-pin-input-ws-', '');
          queuePins[oid] = digits;
        });
      });

      list.querySelectorAll('[data-del-status]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.dataset.delStatus === 'delivered') {
            const row = $(`#del-pin-row-ws-${btn.dataset.delId}`);
            if (row) {
              row.style.display = 'flex';
              $(`#del-pin-input-ws-${btn.dataset.delId}`)?.focus();
            }
            return;
          }
          updateDeliveryOrderStatus(btn.dataset.delId, btn.dataset.delStatus, '');
        });
      });
      list.querySelectorAll('[data-del-pin-confirm]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const oid = String(btn.dataset.delPinConfirm || '').trim();
          const pin = String($(`#del-pin-input-ws-${oid}`)?.value || '').replace(/\D/g, '').trim();
          const errEl = $(`#del-pin-err-ws-${oid}`);
          if (!/^\d{4}$/.test(pin)) {
            if (errEl) { errEl.textContent = '⚠️ Enter 4-digit Delivery PIN'; errEl.style.display = 'block'; }
            return;
          }
          if (errEl) errEl.style.display = 'none';
          updateDeliveryOrderStatus(oid, 'delivered', '', pin, errEl);
        });
      });
      list.querySelectorAll('[data-del-issue-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const row = $(`#del-issue-row-${btn.dataset.delIssueToggle}`);
          if (row) {
            row.style.display = row.style.display === 'none' ? 'flex' : 'none';
            if (row.style.display === 'flex') $(`#del-issue-note-${btn.dataset.delIssueToggle}`)?.focus();
          }
        });
      });
      list.querySelectorAll('[data-del-issue-save]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const note = ($(`#del-issue-note-${btn.dataset.delIssueSave}`)?.value || '').trim();
          if (!note) { showToast('⚠️ Please enter a reason note', 'error'); return; }
          updateDeliveryOrderStatus(btn.dataset.realId, 'delivery_issue', note);
        });
      });
    }

    async function updateDeliveryOrderStatus(id, status, note, deliveryPin = '', inlineErrEl = null) {
      try {
        const res = await apiFetch(`/delivery/orders/${id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, note, ...(deliveryPin ? { deliveryPin } : {}) }),
        });
        if (status === 'delivered') {
          enteredDeliveryPin = '';
          enteredDeliveryPinOrderId = '';
          delete queuePins[id];
        }
        showToast(`🚚 ${res.message || 'Status updated!'}`);
        await loadDeliveryOrders();
        refreshActiveOrdersBadge();
      } catch (err) {
        if (inlineErrEl) {
          inlineErrEl.textContent = `❌ ${err.message || 'Invalid Delivery PIN'}`;
          inlineErrEl.style.display = 'block';
        }
        showToast(`❌ ${err.message || 'Could not update status'}`, 'error');
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  PAYMENT & CHECKOUT PAGE
  // ═══════════════════════════════════════════════════════════════════════════

  function calculateOrderPricing() {
    const itemTotal = state.cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
    const isGoldVipFree = Boolean(state.user?.isGoldVip && itemTotal >= 149);
    const baseDeliveryFee = (itemTotal > 500 || isGoldVipFree) ? 0 : 40;
    const deliveryFee = (state.freeDeliveryPromo || isGoldVipFree) ? 0 : baseDeliveryFee;
    const platformFee = 6;
    const taxes = Math.round(itemTotal * 0.05);
    const discount = Math.min(state.promoDiscount || 0, itemTotal);
    const grandTotal = Math.max(0, itemTotal + deliveryFee + platformFee + taxes - discount);
    return { itemTotal, baseDeliveryFee, deliveryFee, platformFee, taxes, discount, grandTotal, isGoldVipFree };
  }

  function showPaymentAlert(message, type = 'error') {
    const alertEl = $('#payment-alert');
    if (!alertEl) return;
    if (!message) {
      alertEl.style.display = 'none';
      alertEl.textContent = '';
      return;
    }
    alertEl.textContent = message;
    alertEl.className = `payment-alert ${type === 'success' ? 'success' : ''}`.trim();
    alertEl.style.display = 'block';
    alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderPaymentOrderItems() {
    const listEl = $('#pay-items-list');
    if (!listEl) return;
    $('#pay-restaurant-name').textContent = state.cart.restaurantName || 'Restaurant';
    listEl.innerHTML = state.cart.items.map((item) => `
      <div class="ps-item-row">
        <div class="ps-item-left">
          <span class="ps-item-veg ${item.isVeg ? 'veg' : 'nonveg'}"></span>
          <span class="ps-item-name">${item.name}</span>
          <span class="ps-item-qty">× ${item.quantity}</span>
        </div>
        <span class="ps-item-price">${formatPrice(item.price * item.quantity)}</span>
      </div>
    `).join('');
  }

  function updatePaymentSummaryUI() {
    const pricing = calculateOrderPricing();
    const billEl = $('#pay-bill-details');
    if (billEl) {
      billEl.innerHTML = `
        <div class="ps-bill-row">
          <span>Item Total</span>
          <span>${formatPrice(pricing.itemTotal)}</span>
        </div>
        <div class="ps-bill-row">
          <span>Delivery Fee ${state.freeDeliveryPromo ? '(FREEDEL)' : (pricing.isGoldVipFree ? '(👑 Gold VIP)' : '')}</span>
          <span>${pricing.deliveryFee === 0 ? '<strong style="color:var(--veg-green)">FREE</strong>' : formatPrice(pricing.deliveryFee)}</span>
        </div>
        <div class="ps-bill-row">
          <span>Platform Fee</span>
          <span>${formatPrice(pricing.platformFee)}</span>
        </div>
        <div class="ps-bill-row">
          <span>GST &amp; Restaurant Charges (5%)</span>
          <span>${formatPrice(pricing.taxes)}</span>
        </div>
        ${pricing.discount > 0 ? `
          <div class="ps-bill-row discount">
            <span>Promo Discount (${state.promoCode})</span>
            <span>−${formatPrice(pricing.discount)}</span>
          </div>
        ` : ''}
        <div class="ps-bill-row total">
          <span>To Pay</span>
          <span>${formatPrice(pricing.grandTotal)}</span>
        </div>
      `;
    }

    const payBtn = $('#pay-now-btn');
    if (payBtn && !payBtn.disabled) {
      const amt = formatPrice(pricing.grandTotal);
      const methodLabels = {
        UPI: `Pay ${amt} via UPI →`,
        CARD: `Pay ${amt} via Card →`,
        NETBANKING: `Pay ${amt} via Net Banking →`,
        COD: `Place COD Order (${amt}) →`,
      };
      payBtn.textContent = methodLabels[state.paymentMethod] || `Pay ${amt} →`;
    }
  }

  function selectPaymentMethod(method) {
    if (!['UPI', 'CARD', 'NETBANKING', 'COD'].includes(method)) return;
    state.paymentMethod = method;
    $$('.pm-option').forEach((opt) => {
      const isSelected = opt.dataset.method === method;
      opt.classList.toggle('active', isSelected);
      const body = opt.querySelector('.pm-body');
      if (body) body.style.display = isSelected ? '' : 'none';
    });
    showPaymentAlert('');
    updatePaymentSummaryUI();
  }

  const PROMO_CHIP_LABELS = {
    KHAANA50: '🏷️ KHAANA50 (₹50 OFF)',
    WELCOME100: '🎁 WELCOME100 (₹100 OFF)',
    FREEDEL: '🛵 FREEDEL',
  };

  function getUsedPromoCodes() {
    const list = Array.isArray(state.user?.usedPromoCodes) ? state.user.usedPromoCodes : [];
    return new Set(list.map((c) => String(c || '').trim().toUpperCase()).filter(Boolean));
  }

  function renderPromoChipsState() {
    const used = getUsedPromoCodes();
    $$('.promo-chip').forEach((chip) => {
      const code = String(chip.dataset.code || '').trim().toUpperCase();
      const baseLabel = PROMO_CHIP_LABELS[code] || code;
      const isUsed = used.has(code);
      chip.disabled = isUsed;
      chip.classList.toggle('used', isUsed);
      chip.classList.toggle('active', !isUsed && state.promoCode === code);
      chip.innerHTML = isUsed
        ? `${escapeHtml(baseLabel)} <span class="promo-used-badge">Already Used</span>`
        : escapeHtml(baseLabel);
      if (isUsed && state.promoCode === code) {
        state.promoCode = '';
        state.promoDiscount = 0;
        state.freeDeliveryPromo = false;
      }
    });
  }

  async function refreshUsedPromoCodes() {
    if (!isUserSignedIn() || !state.token) {
      renderPromoChipsState();
      return;
    }
    try {
      const res = await apiFetch('/orders/used-promos');
      if (res?.success && Array.isArray(res.usedPromoCodes) && state.user) {
        state.user.usedPromoCodes = res.usedPromoCodes.map((c) => String(c || '').trim().toUpperCase()).filter(Boolean);
        localStorage.setItem('kh_user', JSON.stringify(state.user));
      }
    } catch (_) {
      // Ignore offline/network errors and use cached state.user.usedPromoCodes
    }
    renderPromoChipsState();
    updatePaymentSummaryUI();
  }

  async function applyPromoCode(rawCode, silent = false) {
    const code = (rawCode || '').trim().toUpperCase();
    const input = $('#pay-promo-input');
    const msgEl = $('#pay-promo-msg');
    if (input) input.value = code;

    const itemTotal = state.cart.items.reduce((s, i) => s + i.price * i.quantity, 0);

    if (!code) {
      state.promoCode = '';
      state.promoDiscount = 0;
      state.freeDeliveryPromo = false;
      if (msgEl) {
        msgEl.textContent = '';
        msgEl.className = 'form-hint';
      }
      renderPromoChipsState();
      updatePaymentSummaryUI();
      return;
    }

    if (getUsedPromoCodes().has(code)) {
      state.promoCode = '';
      state.promoDiscount = 0;
      state.freeDeliveryPromo = false;
      if (msgEl) {
        msgEl.textContent = 'You have already used this promo code on a previous order.';
        msgEl.className = 'form-hint invalid';
      }
      if (!silent) showToast('You have already used this promo code on a previous order.', 'error');
      renderPromoChipsState();
      updatePaymentSummaryUI();
      return;
    }

    if (isUserSignedIn() && state.token) {
      try {
        const res = await apiFetch('/orders/validate-promo', {
          method: 'POST',
          body: JSON.stringify({ promoCode: code, itemTotal }),
        });
        state.promoCode = res.promoCode || code;
        state.promoDiscount = Number(res.discount || 0);
        state.freeDeliveryPromo = Boolean(res.freeDelivery);
        if (msgEl) {
          msgEl.textContent = res.message || `✓ ${code} applied!`;
          msgEl.className = 'form-hint valid';
        }
        if (!silent) showToast(`🏷️ ${res.message || `${code} applied!`}`);
        renderPromoChipsState();
        updatePaymentSummaryUI();
        return;
      } catch (err) {
        const errMsg = err?.message || 'Could not apply promo code';
        if (!/failed to fetch|networkerror/i.test(errMsg)) {
          state.promoCode = '';
          state.promoDiscount = 0;
          state.freeDeliveryPromo = false;
          if (/already used/i.test(errMsg) && state.user) {
            const set = getUsedPromoCodes();
            set.add(code);
            state.user.usedPromoCodes = Array.from(set);
            localStorage.setItem('kh_user', JSON.stringify(state.user));
          }
          if (msgEl) {
            msgEl.textContent = errMsg;
            msgEl.className = 'form-hint invalid';
          }
          if (!silent) showToast(errMsg, 'error');
          renderPromoChipsState();
          updatePaymentSummaryUI();
          return;
        }
      }
    }

    if (code === 'KHAANA50' || code === 'WELCOME50') {
      const minOrder = code === 'WELCOME50' ? 199 : 299;
      if (itemTotal >= minOrder) {
        state.promoCode = code;
        state.promoDiscount = 50;
        state.freeDeliveryPromo = false;
        if (msgEl) {
          msgEl.textContent = `✓ ${code} applied! You saved ₹50 on this order`;
          msgEl.className = 'form-hint valid';
        }
        if (!silent) showToast(`🏷️ Promo ${code} applied! ₹50 saved`);
      } else {
        state.promoCode = '';
        state.promoDiscount = 0;
        state.freeDeliveryPromo = false;
        if (msgEl) {
          msgEl.textContent = `Add items worth ₹${minOrder} or more to use ${code}`;
          msgEl.className = 'form-hint invalid';
        }
      }
    } else if (code === 'WELCOME100' || code === 'KHANA100') {
      if (itemTotal >= 499) {
        state.promoCode = code;
        state.promoDiscount = 100;
        state.freeDeliveryPromo = false;
        if (msgEl) {
          msgEl.textContent = `✓ ${code} applied! You saved ₹100 on this order`;
          msgEl.className = 'form-hint valid';
        }
        if (!silent) showToast(`🎁 Promo ${code} applied! ₹100 saved`);
      } else {
        state.promoCode = '';
        state.promoDiscount = 0;
        state.freeDeliveryPromo = false;
        if (msgEl) {
          msgEl.textContent = `Add items worth ₹499 or more to use ${code}`;
          msgEl.className = 'form-hint invalid';
        }
      }
    } else if (code === 'FREEDEL') {
      state.promoCode = 'FREEDEL';
      state.promoDiscount = 0;
      state.freeDeliveryPromo = true;
      if (msgEl) {
        msgEl.textContent = '✓ FREEDEL applied! Delivery fee waived';
        msgEl.className = 'form-hint valid';
      }
      if (!silent) showToast('🛵 Free delivery unlocked!');
    } else {
      state.promoCode = '';
      state.promoDiscount = 0;
      state.freeDeliveryPromo = false;
      if (msgEl) {
        msgEl.textContent = 'Invalid promo code. Try KHAANA50, WELCOME100, or FREEDEL';
        msgEl.className = 'form-hint invalid';
      }
    }

    renderPromoChipsState();
    updatePaymentSummaryUI();
  }

  let isSubmittingOrder = false;
  let checkoutIdempotencyKey = '';

  function openPaymentPage(options = {}) {
    if (!isUserSignedIn()) {
      state.pendingPostLogin = 'payment';
      showToast('🔒 Please sign in to proceed to checkout', 'error');
      openAuthModal('login');
      return;
    }

    if (state.cart.items.length === 0) {
      showToast('Your cart is empty', 'error');
      return;
    }

    isSubmittingOrder = false;
    checkoutIdempotencyKey = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    $('#payment-checkout-view').style.display = '';
    $('#payment-success-view').style.display = 'none';
    showPaymentAlert('');

    const curUserKey = getUserKey();
    if (state.lastCheckoutUserKey && state.lastCheckoutUserKey !== curUserKey) {
      resetCheckoutFormInputs();
    }
    state.lastCheckoutUserKey = curUserKey;

    // Pre-fill user details if signed in
    const nameInput = $('#pay-customer-name');
    const phoneInput = $('#pay-customer-phone');
    const addrInput = $('#pay-address');
    const pinInput = $('#pay-pincode');
    const cardNameInput = $('#pay-card-name');

    if (nameInput && !nameInput.value && state.user?.name) {
      nameInput.value = state.user.name;
    }
    if (phoneInput && !phoneInput.value && state.user?.phone) {
      phoneInput.value = String(state.user.phone).replace(/\D/g, '').slice(0, 10);
    }
    const defaultAddr = (state.user?.addresses || []).find((a) => a.isDefault) || state.user?.addresses?.[0];
    if (addrInput && !addrInput.value && defaultAddr?.street) {
      addrInput.value = [defaultAddr.street, defaultAddr.landmark, defaultAddr.city, defaultAddr.state].filter(Boolean).join(', ');
    }
    if (pinInput && !pinInput.value) {
      const savedPin = $('#cart-pincode')?.value || defaultAddr?.postalCode || defaultAddr?.pincode || localStorage.getItem('kh_city_pin') || window.KhaanaPinMap?.getDefaultPinForCity(state.currentCity) || '';
      if (savedPin) pinInput.value = String(savedPin).replace(/\D/g, '').slice(0, 6);
    }
    validatePaymentPinServiceability();
    if (cardNameInput && !cardNameInput.value && state.user?.name) {
      cardNameInput.value = state.user.name;
    }

    renderPaymentOrderItems();
    renderPromoChipsState();
    refreshUsedPromoCodes();
    selectPaymentMethod(state.paymentMethod || 'UPI');
    showPage('payment', { skipHistory: options.skipHistory });
  }

  function renderOrderReceipt(receipt) {
    $('#payment-checkout-view').style.display = 'none';
    $('#payment-success-view').style.display = '';

    const isCod = receipt.paymentMethod === 'COD';
    $('#receipt-title').textContent = isCod
      ? 'Order Confirmed! (Cash on Delivery)'
      : 'Payment Successful & Order Confirmed!';
    $('#receipt-subtitle').textContent = isCod
      ? `${receipt.restaurantName} has received your order. Please keep ${formatPrice(receipt.pricing.grandTotal)} ready at delivery.`
      : `Thank you, ${receipt.customerName}! ${receipt.restaurantName} is preparing your delicious meal.`;

    const methodNames = {
      UPI: `UPI (${receipt.paymentInfo})`,
      CARD: `Card (${receipt.paymentInfo})`,
      NETBANKING: `Net Banking (${receipt.paymentInfo})`,
      COD: 'Cash on Delivery (COD)',
    };

    $('#receipt-meta-grid').innerHTML = `
      <div class="receipt-meta-item">
        <span class="receipt-meta-label">Order ID</span>
        <span class="receipt-meta-val" style="font-family: monospace;">${receipt.orderNumber}</span>
      </div>
      <div class="receipt-meta-item">
        <span class="receipt-meta-label">Transaction ID</span>
        <span class="receipt-meta-val" style="font-family: monospace;">${receipt.transactionId}</span>
      </div>
      <div class="receipt-meta-item">
        <span class="receipt-meta-label">Payment Method</span>
        <span class="receipt-meta-val">${methodNames[receipt.paymentMethod] || receipt.paymentMethod}</span>
      </div>
      <div class="receipt-meta-item">
        <span class="receipt-meta-label">Payment Status</span>
        <span class="receipt-meta-val" style="color: ${isCod ? '#d97706' : '#0f9d58'};">
          ${isCod ? '⏳ Pay on Delivery' : '✓ Paid'}
        </span>
      </div>
      <div class="receipt-meta-item">
        <span class="receipt-meta-label">Customer &amp; Phone</span>
        <span class="receipt-meta-val">${receipt.customerName} (+91 ${receipt.customerPhone})</span>
      </div>
      <div class="receipt-meta-item">
        <span class="receipt-meta-label">Delivering To</span>
        <span class="receipt-meta-val">${receipt.addressText}</span>
      </div>
    `;

    $('#receipt-items-list').innerHTML = receipt.items.map((item) => `
      <div class="receipt-item-row">
        <span>${item.name} × ${item.quantity}</span>
        <strong>${formatPrice(item.subtotal)}</strong>
      </div>
    `).join('') + `
      <div class="receipt-item-row" style="border-top: 1px solid var(--border-subtle); margin-top: 8px; padding-top: 8px;">
        <span>Delivery + Platform + GST (5%)</span>
        <span>${formatPrice(receipt.pricing.deliveryFee + receipt.pricing.platformFee + receipt.pricing.taxes)}</span>
      </div>
      ${receipt.pricing.discount > 0 ? `
        <div class="receipt-item-row" style="color: var(--veg-green);">
          <span>Promo Discount (${receipt.promoCode})</span>
          <span>−${formatPrice(receipt.pricing.discount)}</span>
        </div>
      ` : ''}
    `;

    $('#receipt-total-row').innerHTML = `
      <span>${isCod ? 'Total Payable on Delivery' : 'Total Amount Paid'}</span>
      <span>${formatPrice(receipt.pricing.grandTotal)}</span>
    `;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handlePlaceOrderAndPay() {
    if (isSubmittingOrder) return;
    if (state.cart.items.length === 0) {
      showPaymentAlert('Your cart is empty. Add items before placing an order.');
      return;
    }

    const customerName = ($('#pay-customer-name')?.value || '').trim();
    const customerPhone = ($('#pay-customer-phone')?.value || '').replace(/\D/g, '').slice(0, 10);
    const addressText = ($('#pay-address')?.value || '').trim();
    const pincode = ($('#pay-pincode')?.value || '').replace(/\D/g, '').slice(0, 6);
    const specialInstructions = ($('#pay-instructions')?.value || '').trim();

    if (customerName.length < 2) {
      showPaymentAlert('Please enter your full name.');
      $('#pay-customer-name')?.focus();
      return;
    }
    if (!PHONE_10_REGEX.test(customerPhone)) {
      showPaymentAlert('Please enter a valid 10-digit mobile number.');
      $('#pay-customer-phone')?.focus();
      return;
    }
    if (addressText.length < 6) {
      showPaymentAlert('Please enter a complete delivery address.');
      $('#pay-address')?.focus();
      return;
    }
    if (!PIN_6_REGEX.test(pincode)) {
      showPaymentAlert('Please enter a valid 6-digit delivery PIN code.');
      $('#pay-pincode')?.focus();
      return;
    }
    const payPinCheck = validatePaymentPinServiceability();
    if (!payPinCheck.valid) {
      showPaymentAlert(payPinCheck.message);
      $('#pay-pincode')?.focus();
      return;
    }

    const method = state.paymentMethod;
    let paymentInfo = '';

    if (method === 'UPI') {
      const upiId = ($('#pay-upi-id')?.value || '').trim();
      if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(upiId)) {
        showPaymentAlert('Please enter a valid UPI ID (e.g. rahul@okicici).');
        $('#pay-upi-id')?.focus();
        return;
      }
      paymentInfo = upiId;
    } else if (method === 'CARD') {
      const cardDigits = ($('#pay-card-number')?.value || '').replace(/\D/g, '');
      const cardName = ($('#pay-card-name')?.value || '').trim();
      const expiry = ($('#pay-card-expiry')?.value || '').trim();
      const cvv = ($('#pay-card-cvv')?.value || '').replace(/\D/g, '');

      if (cardDigits.length !== 16) {
        showPaymentAlert('Please enter a valid 16-digit card number.');
        $('#pay-card-number')?.focus();
        return;
      }
      if (cardName.length < 2) {
        showPaymentAlert('Please enter the cardholder name.');
        $('#pay-card-name')?.focus();
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
        showPaymentAlert('Please enter a valid expiry date in MM/YY format.');
        $('#pay-card-expiry')?.focus();
        return;
      }
      if (cvv.length !== 3) {
        showPaymentAlert('Please enter a valid 3-digit CVV.');
        $('#pay-card-cvv')?.focus();
        return;
      }
      const brand = $('#pay-card-brand')?.textContent || 'CARD';
      paymentInfo = `${brand} •••• ${cardDigits.slice(-4)}`;
    } else if (method === 'NETBANKING') {
      const bank = $('#pay-bank-select')?.value || '';
      if (!bank) {
        showPaymentAlert('Please select your bank for Net Banking.');
        $('#pay-bank-select')?.focus();
        return;
      }
      paymentInfo = bank;
    } else {
      paymentInfo = 'Cash / QR on Delivery';
    }

    showPaymentAlert('');
    isSubmittingOrder = true;
    const payBtn = $('#pay-now-btn');
    const prevBtnHtml = payBtn ? payBtn.innerHTML : '';
    if (payBtn) {
      payBtn.disabled = true;
      payBtn.innerHTML = `<span style="display:inline-block;width:14px;height:14px;border:2px solid rgba(255,255,255,0.45);border-top-color:#fff;border-radius:50%;animation:spin 0.7s linear infinite;margin-right:8px;vertical-align:middle;"></span>${method === 'COD' ? 'Confirming Order…' : 'Processing Payment…'}`;
    }

    const pricing = calculateOrderPricing();
    const isCod = method === 'COD';
    const randCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const transactionId = isCod ? `COD-${Date.now().toString().slice(-6)}` : `TXN${Date.now().toString().slice(-7)}${randCode}`;
    const cityCoord = CITY_COORDINATES[state.currentCity] || { lng: 77.2090, lat: 28.6139 };

    const orderItems = state.cart.items.map((item) => ({
      menuItemId: item._id || item.menuItemId,
      name: item.name,
      unitPrice: item.price,
      quantity: item.quantity,
      subtotal: item.price * item.quantity,
      isVeg: item.isVeg !== false,
    }));

    const payload = {
      idempotencyKey: checkoutIdempotencyKey || `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
      customerId: state.user?._id || state.user?.id || undefined,
      customerName,
      customerPhone,
      restaurantId: state.cart.restaurantId,
      restaurantSlug: state.cart.restaurantSlug,
      restaurantName: state.cart.restaurantName || 'Restaurant',
      deliveryAddress: `${addressText}, PIN: ${pincode}`,
      pinCode: pincode,
      totalAmount: pricing.grandTotal,
      paymentMethod: isCod ? 'COD' : 'Prepaid',
      items: orderItems,
      pricing: {
        itemTotal: pricing.itemTotal,
        deliveryFee: pricing.deliveryFee,
        platformFee: pricing.platformFee,
        taxes: pricing.taxes,
        discount: pricing.discount,
        grandTotal: pricing.grandTotal,
      },
      paymentDetails: {
        method,
        transactionId,
        status: isCod ? 'pending' : 'completed',
      },
      deliveryLocation: {
        addressText: `${customerName} (${customerPhone}) — ${addressText}, PIN: ${pincode}`,
        pincode,
        coordinates: [cityCoord.lng, cityCoord.lat],
      },
      specialInstructions,
      promoCode: state.promoCode || '',
    };

    // Cancel any pending background cart PUT so it never overwrites checkout cart clearance
    clearTimeout(cartSyncTimer);
    cartSyncTimer = null;

    let createdOrder = null;
    let savedToServer = false;
    try {
      const res = await apiFetch('/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      createdOrder = res.data;
      savedToServer = true;
    } catch (err) {
      if (err && err.message && !/failed to fetch|networkerror/i.test(err.message)) {
        isSubmittingOrder = false;
        if (payBtn) {
          payBtn.disabled = false;
          payBtn.innerHTML = prevBtnHtml || 'Confirm &amp; Pay';
        }
        showPaymentAlert(err.message);
        return;
      }
      // Offline / static preview fallback
      const nowIso = new Date().toISOString();
      createdOrder = {
        _id: `local_${Date.now()}`,
        orderId: `KH-${nowIso.slice(2, 10).replace(/-/g, '')}-${Math.floor(100000 + Math.random() * 899999)}`,
        customerId: String(state.user?.id || state.user?._id || ''),
        restaurantId: {
          _id: state.cart.restaurantId,
          name: state.cart.restaurantName || 'Restaurant',
          slug: state.cart.restaurantSlug || '',
          deliveryTimeMinutes: '30-40',
        },
        items: orderItems,
        pricing: payload.pricing,
        paymentDetails: payload.paymentDetails,
        deliveryLocation: payload.deliveryLocation,
        specialInstructions,
        orderStatus: 'placed',
        estimatedDeliveryTime: 35,
        statusTimestamps: { placedAt: nowIso },
        createdAt: nowIso,
      };
    }

    const realOrderId = createdOrder?.orderId || createdOrder?.orderNumber || `KH-${Date.now().toString().slice(-8)}`;
    if (!savedToServer && isUserSignedIn()) {
      saveOfflineOrder({
        ...createdOrder,
        orderId: realOrderId,
        customerId: String(createdOrder?.customerId || state.user?.id || state.user?._id || ''),
      });
    }

    const receipt = {
      orderId: realOrderId,
      orderNumber: realOrderId,
      transactionId,
      paymentMethod: method,
      paymentInfo,
      customerName,
      customerPhone,
      addressText: `${addressText} — PIN: ${pincode}`,
      pincode,
      restaurantName: state.cart.restaurantName || 'Restaurant',
      items: orderItems,
      pricing,
      promoCode: state.promoCode,
    };

    isSubmittingOrder = false;
    checkoutIdempotencyKey = '';
    if (payBtn) {
      payBtn.disabled = false;
      payBtn.innerHTML = prevBtnHtml || 'Confirm &amp; Pay';
    }
    renderOrderReceipt(receipt);

    state.lastOrder = receipt;
    if (savedToServer && state.promoCode && state.user) {
      const usedSet = getUsedPromoCodes();
      usedSet.add(String(state.promoCode).trim().toUpperCase());
      state.user.usedPromoCodes = Array.from(usedSet);
      localStorage.setItem('kh_user', JSON.stringify(state.user));
    }
    state.cart = emptyCart();
    state.promoCode = '';
    state.promoDiscount = 0;
    state.freeDeliveryPromo = false;
    renderPromoChipsState();
    if ($('#pay-promo-input')) $('#pay-promo-input').value = '';
    if ($('#pay-promo-msg')) {
      $('#pay-promo-msg').textContent = '';
      $('#pay-promo-msg').className = 'form-hint';
    }
    saveCart({ syncRemote: !savedToServer });
    renderCartDrawer();
    rerenderMenuItems();
    refreshActiveOrdersBadge();

    showToast(isCod ? '🎉 Order confirmed! Pay on delivery.' : '✅ Payment successful! Order confirmed.', 'success');
  }

  function validatePaymentPinServiceability() {
    const pinInput = $('#pay-pincode');
    const warnEl = $('#pay-pin-warning');
    const payBtn = $('#pay-now-btn');
    if (!pinInput) return { valid: true };
    const pin = (pinInput.value || '').replace(/\D/g, '').slice(0, 6);
    const restCity = getCartRestaurantCity();
    const res = window.KhaanaPinMap
      ? window.KhaanaPinMap.validateCityPinServiceability(restCity, pin)
      : { valid: /^\d{6}$/.test(pin), message: 'Please enter a valid 6-digit delivery PIN code.' };

    if (!res.valid && pin.length > 0) {
      if (warnEl) {
        warnEl.textContent = `⚠️ ${res.message}`;
        warnEl.style.display = 'block';
      }
      if (payBtn) payBtn.disabled = true;
    } else {
      if (warnEl) warnEl.style.display = 'none';
      if (payBtn) payBtn.disabled = false;
    }
    return res;
  }

  function initPaymentPage() {
    // Back button
    $('#payment-back-btn')?.addEventListener('click', goBack);

    // Edit cart button
    $('#pay-edit-cart-btn')?.addEventListener('click', () => {
      renderCartDrawer();
      toggleCart(true);
    });

    // Enforce 10-digit mobile number & 6-digit PIN code on checkout form
    bindDigitsOnlyPhone($('#pay-customer-phone'), null);
    bindDigitsOnlyPin($('#pay-pincode'), $('#pay-pincode-hint'));
    $('#pay-pincode')?.addEventListener('input', validatePaymentPinServiceability);

    // Payment method selection cards
    $$('.pm-option').forEach((opt) => {
      opt.addEventListener('click', (e) => {
        if (e.target.closest('input, select, button')) return;
        selectPaymentMethod(opt.dataset.method);
      });
    });

    // UPI app chips
    $$('.upi-app-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        $$('.upi-app-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        const suffix = chip.dataset.upiApp || '@okicici';
        const upiInput = $('#pay-upi-id');
        const verifyBtn = $('#pay-verify-upi-btn');
        if (verifyBtn) {
          verifyBtn.classList.remove('verified');
          verifyBtn.textContent = 'Verify';
        }
        if (upiInput) {
          const cur = upiInput.value.trim();
          const handle = cur ? cur.split('@')[0] : '';
          upiInput.value = handle ? `${handle}${suffix}` : '';
          upiInput.placeholder = `Enter UPI ID (e.g. rahul${suffix})`;
          upiInput.focus();
        }
      });
    });

    // UPI Verify button
    $('#pay-verify-upi-btn')?.addEventListener('click', () => {
      const upiInput = $('#pay-upi-id');
      const hintEl = $('#pay-upi-hint');
      const verifyBtn = $('#pay-verify-upi-btn');
      const val = (upiInput?.value || '').trim();
      if (/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(val)) {
        if (verifyBtn) {
          verifyBtn.classList.add('verified');
          verifyBtn.textContent = '✓ Verified';
        }
        if (hintEl) {
          hintEl.textContent = `✓ Verified UPI ID (${val})`;
          hintEl.className = 'form-hint valid';
        }
      } else {
        if (verifyBtn) {
          verifyBtn.classList.remove('verified');
          verifyBtn.textContent = 'Verify';
        }
        if (hintEl) {
          hintEl.textContent = 'Please enter a valid UPI ID (e.g. rahul@okicici)';
          hintEl.className = 'form-hint invalid';
        }
        upiInput?.focus();
      }
    });

    $('#pay-upi-id')?.addEventListener('input', () => {
      const verifyBtn = $('#pay-verify-upi-btn');
      if (verifyBtn?.classList.contains('verified')) {
        verifyBtn.classList.remove('verified');
        verifyBtn.textContent = 'Verify';
      }
    });

    // Card formatting & brand detection
    $('#pay-card-number')?.addEventListener('input', (e) => {
      const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
      e.target.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
      const brandEl = $('#pay-card-brand');
      if (brandEl) {
        if (/^4/.test(digits)) brandEl.textContent = 'VISA';
        else if (/^(5[1-5]|2[2-7])/.test(digits)) brandEl.textContent = 'MASTERCARD';
        else if (/^(60|65|81|82)/.test(digits)) brandEl.textContent = 'RUPAY';
        else if (/^3[47]/.test(digits)) brandEl.textContent = 'AMEX';
        else brandEl.textContent = 'CARD';
      }
    });

    $('#pay-card-expiry')?.addEventListener('input', (e) => {
      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
      e.target.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });

    $('#pay-card-cvv')?.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3);
    });

    // Net Banking chips <-> select sync
    $$('.bank-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        $$('.bank-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        const sel = $('#pay-bank-select');
        if (sel) sel.value = chip.dataset.bank;
      });
    });

    $('#pay-bank-select')?.addEventListener('change', (e) => {
      const val = e.target.value;
      $$('.bank-chip').forEach((c) => c.classList.toggle('active', c.dataset.bank === val));
    });

    // Promo code apply & chips
    $('#pay-apply-promo-btn')?.addEventListener('click', () => {
      applyPromoCode($('#pay-promo-input')?.value || '');
    });

    $('#pay-promo-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyPromoCode($('#pay-promo-input')?.value || '');
      }
    });

    $$('.promo-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        applyPromoCode(chip.dataset.code || '');
      });
    });

    // Pay Now / Place Order button (overwrite .onclick to prevent stacked listeners)
    const payBtnEl = $('#pay-now-btn');
    if (payBtnEl) payBtnEl.onclick = handlePlaceOrderAndPay;

    // Receipt buttons
    $('#receipt-track-btn')?.addEventListener('click', () => {
      openMyOrdersPage({ highlightOrderId: state.lastOrder?.orderId || state.lastOrder?.orderNumber || '' });
    });
    $('#receipt-home-btn')?.addEventListener('click', () => showPage('home'));
    $('#receipt-print-btn')?.addEventListener('click', () => window.print());
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  MY ORDERS & LIVE ORDER TRACKING
  // ═══════════════════════════════════════════════════════════════════════════

  const ORDER_STEPS = [
    { key: 'placed', label: 'Order Placed', icon: '📝', tsKey: 'placedAt' },
    { key: 'preparing', label: 'Preparing', icon: '👨‍🍳', tsKey: 'preparingAt' },
    { key: 'picked_up', label: 'Picked Up', icon: '📦', tsKey: 'pickedUpAt' },
    { key: 'out_for_delivery', label: 'Out for Delivery', icon: '🛵', tsKey: 'outForDeliveryAt' },
    { key: 'delivered', label: 'Delivered', icon: '🎉', tsKey: 'deliveredAt' },
  ];

  const ORDER_STATUS_META = {
    placed: { label: 'Order Placed', hint: 'Sent to restaurant & nearby delivery partners' },
    confirmed: { label: 'Confirmed', hint: 'Restaurant accepted your order' },
    preparing: { label: 'Kitchen Preparing', hint: 'Chef is freshly preparing your meal' },
    ready_for_pickup: { label: 'Ready for Pickup', hint: 'Packed & waiting for delivery partner' },
    accepted: { label: 'Accepted by Rider', hint: 'Delivery partner accepted your order & is heading to the restaurant' },
    picked_up: { label: 'Order Picked Up', hint: 'Delivery partner has picked up your order' },
    shipped: { label: 'Shipped', hint: 'Order is in transit from restaurant hub' },
    out_for_delivery: { label: 'Out for Delivery', hint: 'Delivery partner is on the way to you' },
    delivery_issue: { label: 'Delivery Issue / Delayed', hint: 'Delivery partner reported a delay or issue' },
    delivered: { label: 'Delivered', hint: 'Enjoy your meal!' },
    cancelled: { label: 'Cancelled', hint: 'This order was cancelled' },
  };

  function getOfflineOrders() {
    try {
      const arr = JSON.parse(localStorage.getItem('kh_offline_orders') || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveOfflineOrder(order) {
    if (!order || !order.orderId) return;
    const list = getOfflineOrders().filter((o) => o.orderId !== order.orderId);
    list.unshift(order);
    localStorage.setItem('kh_offline_orders', JSON.stringify(list.slice(0, 20)));
  }

  function isOrderActive(order) {
    return order && !['delivered', 'cancelled'].includes(order.orderStatus);
  }

  function parseEstimatedMinutes(order) {
    if (order?.estimatedDeliveryTime) return Number(order.estimatedDeliveryTime);
    const dt = order?.restaurantId?.deliveryTimeMinutes;
    if (dt) {
      const nums = String(dt).match(/\d+/g);
      if (nums && nums.length >= 2) {
        return Math.round((parseInt(nums[0], 10) + parseInt(nums[1], 10)) / 2);
      }
      if (nums && nums[0]) return parseInt(nums[0], 10);
    }
    return 35;
  }

  function formatShortTime(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return '';
    }
  }

  function formatOrderDate(ts) {
    if (!ts) return 'Just now';
    try {
      return new Date(ts).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (_) {
      return '';
    }
  }

  function calculateETA(order) {
    const status = order?.orderStatus || 'placed';
    if (status === 'delivered') {
      const doneAt = order.statusTimestamps?.deliveredAt || order.updatedAt || order.createdAt;
      return {
        isActive: false,
        title: 'Delivered',
        sub: doneAt ? `Delivered at ${formatShortTime(doneAt)}` : 'Order delivered successfully',
        timerBadge: 'Delivered ✓',
      };
    }
    if (status === 'cancelled') {
      const cancAt = order.statusTimestamps?.cancelledAt || order.updatedAt;
      return {
        isActive: false,
        title: 'Order Cancelled',
        sub: cancAt ? `Cancelled at ${formatShortTime(cancAt)}` : 'Order was cancelled',
        timerBadge: 'Cancelled',
      };
    }

    const totalMins = parseEstimatedMinutes(order);
    const placedMs = new Date(order.statusTimestamps?.placedAt || order.createdAt || Date.now()).getTime();
    const targetMs = placedMs + totalMins * 60000;
    const remainingSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
    const etaClock = formatShortTime(targetMs);
    const meta = ORDER_STATUS_META[status] || ORDER_STATUS_META.placed;

    let timerBadge = 'Arriving any moment';
    let etaTitle = 'Arriving shortly!';
    if (remainingSec > 0) {
      const mins = Math.floor(remainingSec / 60);
      const secs = remainingSec % 60;
      timerBadge = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} ETA`;
      etaTitle =
        status === 'out_for_delivery'
          ? `Arriving in ~${mins} min (by ${etaClock})`
          : `Estimated delivery in ~${mins} min (by ${etaClock})`;
    }

    return {
      isActive: true,
      title: etaTitle,
      sub: meta.hint,
      timerBadge,
    };
  }

  function renderOrderStepper(orderStatus, statusTimestamps = {}) {
    if (orderStatus === 'cancelled') {
      const cancelTime = statusTimestamps?.cancelledAt ? ` at ${formatShortTime(statusTimestamps.cancelledAt)}` : '';
      return `
        <div class="order-cancelled-banner">
          <span>⚠️</span>
          <span>This order was cancelled${cancelTime}. You can reorder any time in 1 click below.</span>
        </div>
      `;
    }

    const normalizedStatus =
      (orderStatus === 'confirmed' || orderStatus === 'accepted' || orderStatus === 'ready_for_pickup') ? 'preparing' :
      (orderStatus === 'shipped' || orderStatus === 'delivery_issue') ? 'out_for_delivery' :
      orderStatus;
    let activeIdx = ORDER_STEPS.findIndex((s) => s.key === normalizedStatus);
    if (activeIdx === -1) activeIdx = 0;

    const fillPct = Math.round((activeIdx / (ORDER_STEPS.length - 1)) * 100);

    return `
      <div class="order-stepper-wrap">
        <div class="order-stepper">
          <div class="order-stepper-track">
            <div class="order-stepper-fill" style="--stepper-pct: ${fillPct}%"></div>
          </div>
          ${ORDER_STEPS.map((step, idx) => {
            const isDeliveredFinal = normalizedStatus === 'delivered' && idx === ORDER_STEPS.length - 1;
            const isCompleted = idx < activeIdx || isDeliveredFinal;
            const isActive = idx === activeIdx && !isDeliveredFinal;
            const cls = isCompleted ? 'completed' : isActive ? 'active' : '';
            const ts = statusTimestamps?.[step.tsKey];
            const labelText =
              step.key === 'preparing' && orderStatus === 'ready_for_pickup'
                ? 'Ready for Pickup'
                : step.label;
            return `
              <div class="stepper-step ${cls}">
                <div class="stepper-node">${isCompleted ? '✓' : step.icon}</div>
                <div class="stepper-text-group">
                  <div class="stepper-label">${labelText}</div>
                  <div class="stepper-time">${ts ? formatShortTime(ts) : isActive ? 'In progress' : ''}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function updateOrdersCountBadges() {
    const allOrders = state.orders || [];
    const activeOrders = allOrders.filter(isOrderActive);
    const pastOrders = allOrders.filter((o) => !isOrderActive(o));

    if ($('#orders-count-all')) $('#orders-count-all').textContent = allOrders.length;
    if ($('#orders-count-active')) $('#orders-count-active').textContent = activeOrders.length;
    if ($('#orders-count-past')) $('#orders-count-past').textContent = pastOrders.length;

    const liveDot = $('#nav-orders-live-dot');
    if (liveDot) liveDot.style.display = activeOrders.length > 0 ? 'inline-block' : 'none';

    const dropBadge = $('#dropdown-orders-badge');
    if (dropBadge) {
      dropBadge.textContent = activeOrders.length;
      dropBadge.style.display = activeOrders.length > 0 ? 'inline-block' : 'none';
    }
  }

  function renderMyOrdersList() {
    const listEl = $('#my-orders-list');
    const emptyEl = $('#orders-empty');
    if (!listEl || !emptyEl) return;

    const authBanner = $('#orders-auth-banner');
    if (authBanner) {
      authBanner.style.display = state.token ? 'none' : 'flex';
    }

    const allOrders = state.orders || [];
    let filtered = allOrders;
    if (state.ordersFilter === 'active') {
      filtered = allOrders.filter(isOrderActive);
    } else if (state.ordersFilter === 'past') {
      filtered = allOrders.filter((o) => !isOrderActive(o));
    }

    if (filtered.length === 0) {
      listEl.innerHTML = '';
      emptyEl.style.display = 'block';
      const emptyDesc = $('#orders-empty-desc');
      if (emptyDesc) {
        emptyDesc.textContent =
          state.ordersFilter === 'active'
            ? 'No active deliveries right now. Check Completed orders or explore new restaurants!'
            : state.ordersFilter === 'past'
              ? 'No completed orders yet.'
              : "Looks like you haven't placed an order yet. Explore delicious restaurants near you!";
      }
      return;
    }

    emptyEl.style.display = 'none';

    listEl.innerHTML = filtered.map((order) => {
      const orderId = order.orderId || order._id;
      const rest = order.restaurantId || {};
      const restName = rest.name || order.restaurantName || 'Restaurant';
      const restSlug = rest.slug || order.restaurantSlug || '';
      const coverImg = getRestaurantCover(rest);
      const grandTotal = order.pricing?.grandTotal ?? order.totalAmount ?? 0;
      const status = order.orderStatus || 'placed';
      const statusLabel = (ORDER_STATUS_META[status]?.label || status.replace(/_/g, ' '));
      const active = isOrderActive(order);
      const isHighlighted = state.highlightedOrderId && state.highlightedOrderId === orderId;
      const eta = calculateETA(order);
      const payMethod = order.paymentDetails?.method || 'UPI';
      const payStatus = order.paymentDetails?.status === 'completed' ? 'Paid' : payMethod === 'COD' ? 'Pay on Delivery' : (order.paymentDetails?.status || 'Pending');
      const addr = order.deliveryLocation?.addressText || '';
      const pricing = order.pricing || {};

      return `
        <article class="order-card ${active ? 'is-active' : ''} ${isHighlighted ? 'is-highlighted' : ''}" data-order-card="${orderId}">
          <div class="order-card-head">
            <div class="order-rest-info">
              <img src="${coverImg}" alt="${restName}" class="order-rest-thumb" />
              <div>
                <h3 class="order-rest-name" ${restSlug ? `data-open-rest="${restSlug}"` : ''}>${restName}</h3>
                <div class="order-meta-line">
                  <span class="order-id-chip">#${orderId}</span>
                  <span>•</span>
                  <span>${formatOrderDate(order.createdAt || order.statusTimestamps?.placedAt)}</span>
                  ${rest.city ? `<span>• 📍 ${rest.city}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="order-head-right">
              <div class="order-total-price">${formatPrice(grandTotal)}</div>
              <span class="order-status-pill status-${status}">${statusLabel}</span>
            </div>
          </div>

          ${active ? `
            <div class="order-eta-banner">
              <div class="order-eta-left">
                <span class="order-eta-icon">${status === 'out_for_delivery' ? '🛵' : status === 'preparing' ? '👨‍🍳' : '⏱️'}</span>
                <div>
                  <div class="order-eta-title" data-eta-title="${orderId}">${eta.title}</div>
                  <div class="order-eta-sub">${eta.sub}</div>
                </div>
              </div>
              <div class="order-eta-timer-pill" data-eta-timer="${orderId}">${eta.timerBadge}</div>
            </div>
          ` : ''}

          ${renderOrderStepper(status, order.statusTimestamps)}
          ${status === 'cancelled' ? `
            <div class="order-delivery-note-alert is-issue" style="margin-top: 8px;">
              <span>❌</span>
              <span>
                <strong>Cancelled${order.cancelledBy ? ` (${escapeHtml(order.cancelledBy)})` : ''}:</strong> ${escapeHtml(order.cancellationReason || 'Cancelled by customer')}
                ${order.refundStatus && order.refundStatus !== 'None' ? `<span class="order-refund-pill">${escapeHtml(order.refundStatus)}</span>` : ''}
              </span>
            </div>
          ` : ''}
          ${(active || order.assignedRiderName) ? `
            <div class="order-rider-pin-card">
              <div class="order-rider-left">
                <div class="order-rider-avatar">🛵</div>
                <div>
                  <div class="order-rider-name">
                    <span>${escapeHtml(order.assignedRiderName || 'Assigning Delivery Partner…')}</span>
                    ${order.assignedRiderName ? `<span class="order-rider-rating">★ ${Number(order.assignedRiderRating || 4.9).toFixed(1)}</span>` : ''}
                  </div>
                  <div class="order-rider-vehicle">
                    ${order.assignedRiderVehicle ? escapeHtml(order.assignedRiderVehicle) : 'Nearest online rider will accept shortly'}
                  </div>
                </div>
              </div>
              <div class="order-rider-right">
                ${order.assignedRiderPhone ? `<a href="tel:${escapeHtml(order.assignedRiderPhone)}" class="order-rider-call-btn">📞 Call Rider</a>` : ''}
                ${active ? `
                  <div class="order-pin-badge" title="Share this 4-digit PIN with your delivery partner at handover">
                    <span>🔐 Delivery PIN</span>
                    <span class="order-pin-digits">${escapeHtml((() => { const d = String(order.deliveryPin || '').trim().replace(/\D/g, ''); if (d) return d.slice(-4).padStart(4, '0'); const s = String(order._id || order.orderId || '').trim(); if (!s) return '0000'; let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 10000; return String(h).padStart(4, '0'); })())}</span>
                  </div>
                ` : ''}
              </div>
            </div>
          ` : ''}
          ${order.deliveryNote ? `
            <div class="order-delivery-note-alert ${status === 'delivery_issue' ? 'is-issue' : ''}">
              <span>${status === 'delivery_issue' ? '⚠️' : '🚚'}</span>
              <span><strong>Delivery Update:</strong> ${escapeHtml(order.deliveryNote)}</span>
            </div>
          ` : ''}

          <div class="order-items-box">
            <div class="order-items-pills">
              ${(order.items || []).map((item) => `
                <span class="order-item-pill">
                  <span class="ps-item-veg ${item.isVeg === false ? 'nonveg' : 'veg'}"></span>
                  <span>${item.name} × ${item.quantity}</span>
                </span>
              `).join('')}
            </div>
            <div class="order-delivery-meta">
              <span>💳 <strong>${payMethod}</strong> (${payStatus})</span>
              ${addr ? `<span>📍 ${addr}</span>` : ''}
            </div>
          </div>

          <div class="order-bill-drawer" id="bill-drawer-${orderId}" style="display: none;">
            <div class="order-bill-line"><span>Item Total</span><span>${formatPrice(pricing.itemTotal ?? grandTotal)}</span></div>
            <div class="order-bill-line"><span>Delivery Fee</span><span>${pricing.deliveryFee === 0 ? 'FREE' : formatPrice(pricing.deliveryFee || 0)}</span></div>
            <div class="order-bill-line"><span>Platform Fee + GST</span><span>${formatPrice((pricing.platformFee || 0) + (pricing.taxes || 0))}</span></div>
            ${pricing.discount > 0 ? `<div class="order-bill-line" style="color:var(--veg-green)"><span>Discount</span><span>−${formatPrice(pricing.discount)}</span></div>` : ''}
            ${order.paymentDetails?.transactionId ? `<div class="order-bill-line"><span>Transaction ID</span><span style="font-family:monospace;">${order.paymentDetails.transactionId}</span></div>` : ''}
            ${order.specialInstructions ? `<div class="order-bill-line"><span>Instructions</span><span>${order.specialInstructions}</span></div>` : ''}
            <div class="order-bill-line grand"><span>Grand Total</span><span>${formatPrice(grandTotal)}</span></div>
          </div>

          <div class="order-card-footer">
            <div class="order-footer-left">
              <button type="button" class="order-secondary-btn order-bill-toggle-btn" data-bill-target="${orderId}">
                🧾 View Bill Details
              </button>
              ${restSlug ? `
                <button type="button" class="order-secondary-btn" data-open-rest="${restSlug}">
                  🍽️ Visit Restaurant
                </button>
              ` : ''}
              ${['placed', 'confirmed', 'preparing', 'ready_for_pickup', 'accepted'].includes(status) ? `
                <button type="button" class="order-cancel-btn" data-cancel-id="${order._id}" data-cancel-num="${orderId}" data-cancel-pay="${payMethod}">
                  ✕ Cancel Order
                </button>
              ` : ''}
            </div>
            <button type="button" class="reorder-btn" data-reorder-id="${orderId}">
              🔄 1-Click Reorder
            </button>
          </div>
        </article>
      `;
    }).join('');

    // Wire events
    listEl.querySelectorAll('[data-open-rest]').forEach((el) => {
      el.addEventListener('click', () => {
        const slug = el.dataset.openRest;
        if (slug) openRestaurant(slug);
      });
    });

    listEl.querySelectorAll('.order-bill-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const drawer = $(`#bill-drawer-${btn.dataset.billTarget}`);
        if (!drawer) return;
        const isOpen = drawer.style.display !== 'none';
        drawer.style.display = isOpen ? 'none' : 'flex';
        btn.textContent = isOpen ? '🧾 View Bill Details' : '🧾 Hide Bill Details';
      });
    });

    listEl.querySelectorAll('.reorder-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleReorder(btn.dataset.reorderId));
    });

    listEl.querySelectorAll('[data-cancel-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openCancelOrderModal(btn.dataset.cancelId, btn.dataset.cancelNum, btn.dataset.cancelPay);
      });
    });

    if (state.highlightedOrderId) {
      const targetCard = listEl.querySelector(`[data-order-card="${state.highlightedOrderId}"]`);
      if (targetCard) {
        setTimeout(() => {
          const rect = targetCard.getBoundingClientRect();
          if (rect.top < 80 || rect.bottom > window.innerHeight) {
            targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 150);
      }
      state.highlightedOrderId = '';
    }
  }

  function updateLiveEtaCountdowns() {
    if (state.currentPage !== 'orders') return;
    (state.orders || []).forEach((order) => {
      if (!isOrderActive(order)) return;
      const orderId = order.orderId || order._id;
      const eta = calculateETA(order);
      const timerEl = document.querySelector(`[data-eta-timer="${orderId}"]`);
      const titleEl = document.querySelector(`[data-eta-title="${orderId}"]`);
      if (timerEl) timerEl.textContent = eta.timerBadge;
      if (titleEl) titleEl.textContent = eta.title;
    });
  }

  async function fetchCustomerOrders({ showLoader = true } = {}) {
    const loaderEl = $('#orders-loading');
    const emptyEl = $('#orders-empty');

    if (!isUserSignedIn()) {
      state.orders = [];
      if (loaderEl) loaderEl.style.display = 'none';
      updateOrdersCountBadges();
      renderMyOrdersList();
      return;
    }

    if (showLoader && loaderEl) {
      loaderEl.style.display = 'flex';
      if (emptyEl) emptyEl.style.display = 'none';
    }

    const tokenAtFetch = state.token;
    const currentUid = String(state.user?.id || state.user?._id || '');
    let serverOrders = [];
    try {
      const res = await apiFetch('/orders');
      serverOrders = Array.isArray(res?.data) ? res.data : [];
    } catch (_) {
      serverOrders = [];
    }

    if (state.token !== tokenAtFetch) return;

    const offlineOrders = getOfflineOrders().filter(
      (lo) =>
        currentUid &&
        String(lo.customerId || '') === currentUid &&
        !serverOrders.some((so) => so.orderId === lo.orderId)
    );
    state.orders = [...serverOrders, ...offlineOrders].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

    if (loaderEl) loaderEl.style.display = 'none';
    updateOrdersCountBadges();
    renderMyOrdersList();

    const syncEl = $('#orders-sync-meta');
    if (syncEl) {
      syncEl.textContent = `Last synced at ${formatShortTime(new Date())}`;
    }
  }

  async function refreshActiveOrdersBadge() {
    if (!isUserSignedIn()) {
      state.orders = [];
      updateOrdersCountBadges();
      return;
    }
    const tokenAtFetch = state.token;
    try {
      const res = await apiFetch('/orders');
      if (state.token !== tokenAtFetch) return;
      if (Array.isArray(res?.data)) {
        state.orders = res.data;
        updateOrdersCountBadges();
      }
    } catch (_) {
      // ignore background badge refresh failure
    }
  }

  function handleReorder(orderId) {
    if (!isUserSignedIn()) {
      showToast('🔒 Please sign in to reorder', 'error');
      openAuthModal('login');
      return;
    }

    const order = (state.orders || []).find((o) => (o.orderId || o._id) === orderId);
    if (!order || !Array.isArray(order.items) || order.items.length === 0) {
      showToast('Could not find items to reorder', 'error');
      return;
    }

    const rest = order.restaurantId || {};
    const targetRestId = rest._id || (typeof rest === 'string' ? rest : '') || order.restaurantId || '';
    const targetRestName = rest.name || order.restaurantName || 'Restaurant';
    const targetRestSlug = rest.slug || order.restaurantSlug || '';

    if (
      state.cart.items.length > 0 &&
      state.cart.restaurantId &&
      targetRestId &&
      state.cart.restaurantId !== targetRestId
    ) {
      if (!confirm(`Your cart has items from "${state.cart.restaurantName}". Replace cart with items from "${targetRestName}"?`)) {
        return;
      }
    }

    state.cart = {
      restaurantId: targetRestId,
      restaurantName: targetRestName,
      restaurantSlug: targetRestSlug,
      items: order.items.map((item, idx) => ({
        _id: item.menuItemId?._id || item.menuItemId || item._id || `reorder_${idx}_${Date.now()}`,
        name: item.name,
        price: Number(item.unitPrice ?? item.price ?? 0),
        isVeg: item.isVeg !== false,
        quantity: Number(item.quantity || 1),
      })),
    };

    saveCart({ immediate: true });
    renderCartDrawer();
    rerenderMenuItems();
    toggleCart(true);
    const totalQty = state.cart.items.reduce((sum, i) => sum + i.quantity, 0);
    showToast(`🛒 Added ${totalQty} item${totalQty > 1 ? 's' : ''} from ${targetRestName} to cart!`);
  }

  async function trackOrderById(rawOrderId) {
    if (!isUserSignedIn()) {
      showToast('🔒 Please sign in to track your orders', 'error');
      openAuthModal('login');
      return;
    }

    const cleanId = (rawOrderId || '').trim().toUpperCase();
    if (!cleanId) {
      showToast('Enter an Order ID (e.g. KH-261111-XXXXXX)', 'error');
      return;
    }
    const tokenAtFetch = state.token;
    try {
      const res = await apiFetch(`/orders/${encodeURIComponent(cleanId)}`);
      if (state.token !== tokenAtFetch) return;
      const found = res?.data;
      if (found) {
        state.ordersFilter = 'all';
        $$('.orders-filter-tab').forEach((t) =>
          t.classList.toggle('active', t.dataset.orderFilter === 'all')
        );
        state.highlightedOrderId = found.orderId || cleanId;
        await fetchCustomerOrders({ showLoader: false });
        if (!state.orders.some((o) => o.orderId === found.orderId)) {
          state.orders.unshift(found);
          updateOrdersCountBadges();
          renderMyOrdersList();
        }
        showToast(`📍 Tracking order #${found.orderId}`);
      }
    } catch (err) {
      showToast(`Order "${cleanId}" not found`, 'error');
    }
  }

  function startOrdersLiveTimers() {
    stopOrdersLiveTimers();
    state.ordersEtaTimer = setInterval(updateLiveEtaCountdowns, 1000);
    state.ordersPollTimer = setInterval(() => {
      if (state.currentPage === 'orders') {
        fetchCustomerOrders({ showLoader: false });
      }
    }, 3500);
  }

  function stopOrdersLiveTimers() {
    if (state.ordersEtaTimer) {
      clearInterval(state.ordersEtaTimer);
      state.ordersEtaTimer = null;
    }
    if (state.ordersPollTimer) {
      clearInterval(state.ordersPollTimer);
      state.ordersPollTimer = null;
    }
  }

  function openMyOrdersPage(options = {}) {
    if (!isUserSignedIn()) {
      $('#user-menu-wrap')?.classList.remove('open');
      toggleCart(false);
      state.pendingPostLogin = 'orders';
      showToast('🔒 Please sign in to view your orders', 'error');
      openAuthModal('login');
      if (state.currentPage === 'orders' || state.currentPage === 'payment') {
        showPage('home', { skipHistory: true });
      }
      return;
    }

    $('#user-menu-wrap')?.classList.remove('open');
    toggleCart(false);
    if (options.highlightOrderId) {
      state.highlightedOrderId = options.highlightOrderId;
    }
    showPage('orders', { skipHistory: options.skipHistory });
    fetchCustomerOrders({ showLoader: state.orders.length === 0 });
    startOrdersLiveTimers();
  }

  let pendingCancelOrder = { id: '', orderNum: '', payMethod: 'UPI' };

  function openCancelOrderModal(id, orderNum, payMethod = 'UPI') {
    pendingCancelOrder = { id, orderNum, payMethod };
    if ($('#cancel-order-id-label')) $('#cancel-order-id-label').textContent = `#${orderNum}`;
    const noteEl = $('#cancel-refund-note');
    if (noteEl) {
      noteEl.textContent = String(payMethod).toUpperCase() === 'COD'
        ? '💵 Cash on Delivery order — No Charge will be applied.'
        : `💳 Prepaid (${payMethod}) order — Refund will be initiated automatically.`;
    }
    const firstRadio = document.querySelector('#cancel-reasons-list input[type="radio"]');
    if (firstRadio) firstRadio.checked = true;
    $('#cancel-order-overlay')?.classList.add('open');
    $('#cancel-order-modal')?.classList.add('open');
  }

  function closeCancelOrderModal() {
    $('#cancel-order-overlay')?.classList.remove('open');
    $('#cancel-order-modal')?.classList.remove('open');
    pendingCancelOrder = { id: '', orderNum: '', payMethod: 'UPI' };
  }

  function initMyOrdersPage() {
    $('#my-orders-btn')?.addEventListener('click', () => openMyOrdersPage());
    $('#nav-orders-btn')?.addEventListener('click', () => openMyOrdersPage());

    $('#cancel-order-close')?.addEventListener('click', closeCancelOrderModal);
    $('#cancel-order-overlay')?.addEventListener('click', closeCancelOrderModal);
    $('#cancel-modal-keep-btn')?.addEventListener('click', closeCancelOrderModal);
    $('#cancel-modal-confirm-btn')?.addEventListener('click', async () => {
      if (!pendingCancelOrder.id) return;
      const reason = document.querySelector('#cancel-reasons-list input[name="cancel-reason"]:checked')?.value || 'Ordered by mistake';
      const btn = $('#cancel-modal-confirm-btn');
      if (btn) { btn.disabled = true; btn.textContent = 'Cancelling…'; }
      try {
        const res = await apiFetch(`/orders/${pendingCancelOrder.id}/cancel`, {
          method: 'PATCH',
          body: JSON.stringify({ reason }),
        });
        if (res.promoRestored && res.restoredPromoCode && state.user) {
          const restored = String(res.restoredPromoCode).trim().toUpperCase();
          state.user.usedPromoCodes = (state.user.usedPromoCodes || []).filter(
            (c) => String(c || '').trim().toUpperCase() !== restored
          );
          localStorage.setItem('kh_user', JSON.stringify(state.user));
          renderPromoChipsState();
        }
        closeCancelOrderModal();
        showToast(`✅ ${res.message || 'Order cancelled!'}`);
        await fetchCustomerOrders({ showLoader: false });
        refreshActiveOrdersBadge();
      } catch (err) {
        showToast(`❌ ${err.message || 'Could not cancel order'}`, 'error');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Confirm Cancellation'; }
      }
    });

    $('#orders-browse-btn')?.addEventListener('click', () => showPage('home'));
    $('#orders-signin-cta')?.addEventListener('click', () => openAuthModal('login'));

    $('#orders-refresh-btn')?.addEventListener('click', async () => {
      const btn = $('#orders-refresh-btn');
      btn?.classList.add('spinning');
      await fetchCustomerOrders({ showLoader: false });
      setTimeout(() => btn?.classList.remove('spinning'), 400);
      showToast('🔄 Live order status refreshed');
    });

    $('#track-order-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      trackOrderById($('#track-order-id-input')?.value || '');
    });

    $$('.orders-filter-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.ordersFilter = tab.dataset.orderFilter || 'all';
        $$('.orders-filter-tab').forEach((t) => t.classList.toggle('active', t === tab));
        renderMyOrdersList();
      });
    });

    refreshActiveOrdersBadge();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CUSTOMER PROFILE VIEW PAGE
  // ═══════════════════════════════════════════════════════════════════════════

  function formatProfileDate(dateInput) {
    if (!dateInput) return 'Recently';
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return 'Recently';
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function renderProfilePage() {
    if (!isUserSignedIn()) return;
    const u = state.user || {};
    const name = (u.name || 'Customer').trim();
    const email = (u.email || '—').trim();
    const phone = String(u.phone || '—').trim();
    const role = (u.role || 'customer').toLowerCase();
    const isAdmin = role === 'admin';
    const initial = name.charAt(0).toUpperCase() || 'U';
    const addresses = Array.isArray(u.addresses) ? u.addresses : [];
    const orders = Array.isArray(state.orders) ? state.orders : [];
    const activeOrdersCount = orders.filter((o) => !['delivered', 'cancelled'].includes(o.orderStatus)).length;
    const cartItemsCount = (state.cart?.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

    if ($('#profile-avatar-lg')) $('#profile-avatar-lg').textContent = isAdmin ? '🛡️' : initial;
    if ($('#profile-role-badge')) {
      $('#profile-role-badge').textContent = isAdmin ? 'PLATFORM ADMIN' : 'CUSTOMER';
      $('#profile-role-badge').classList.toggle('is-admin', isAdmin);
    }
    if ($('#profile-hero-name')) $('#profile-hero-name').textContent = name;
    if ($('#profile-hero-email')) $('#profile-hero-email').textContent = email;
    if ($('#profile-hero-phone')) $('#profile-hero-phone').textContent = phone && phone !== '—' ? `+91 ${phone}` : 'No mobile added';
    if ($('#profile-member-since')) $('#profile-member-since').textContent = formatProfileDate(u.createdAt);
    if ($('#profile-last-login')) $('#profile-last-login').textContent = u.lastLoginAt ? formatProfileDate(u.lastLoginAt) : 'Current session';

    if ($('#profile-stat-orders')) $('#profile-stat-orders').textContent = orders.length;
    if ($('#profile-stat-active-orders')) $('#profile-stat-active-orders').textContent = activeOrdersCount;
    if ($('#profile-stat-cart')) $('#profile-stat-cart').textContent = cartItemsCount;
    if ($('#profile-stat-addresses')) $('#profile-stat-addresses').textContent = addresses.length;

    if ($('#profile-info-name')) $('#profile-info-name').textContent = name;
    if ($('#profile-info-email')) $('#profile-info-email').textContent = email;
    if ($('#profile-info-phone')) $('#profile-info-phone').textContent = phone && phone !== '—' ? `+91 ${phone}` : 'Not provided';
    if ($('#profile-info-role')) $('#profile-info-role').textContent = isAdmin ? 'Platform Administrator' : 'Customer (Order Food)';
    if ($('#profile-info-city')) $('#profile-info-city').textContent = state.currentCity || 'Delhi NCR';
    if ($('#profile-info-id')) $('#profile-info-id').textContent = String(u.id || u._id || '—');

    // Customer View: Gold VIP Membership Card
    const goldCard = $('#profile-gold-card');
    if (goldCard) {
      if (isAdmin) {
        goldCard.style.display = 'none';
      } else {
        goldCard.style.display = 'flex';
        const isGold = Boolean(u.isGoldVip);
        goldCard.classList.toggle('is-active', isGold);
        const statusBadge = $('#profile-gold-status-badge');
        const planBadge = $('#profile-gold-plan-badge');
        const titleEl = $('#profile-gold-title');
        const descEl = $('#profile-gold-desc');
        const priceMain = $('#profile-gold-price-main');
        const priceSub = $('#profile-gold-price-sub');
        const actionBtn = $('#profile-gold-action-btn');

        if (isGold) {
          const expText = u.goldVipExpiresAt ? formatProfileDate(u.goldVipExpiresAt) : '6 Months';
          if (statusBadge) {
            statusBadge.textContent = 'ACTIVE MEMBER';
            statusBadge.classList.add('is-active');
          }
          if (planBadge) planBadge.textContent = '6-Month Plan Active';
          if (titleEl) titleEl.textContent = '👑 You are a KhaanaGold VIP Member';
          if (descEl) descEl.textContent = `Unlimited Free Delivery and VIP Kitchen Priority active on all your orders until ${expText}.`;
          if (priceMain) priceMain.textContent = '₹199 Paid';
          if (priceSub) priceSub.textContent = `Valid till ${expText}`;
          if (actionBtn) {
            actionBtn.textContent = '✓ VIP Active';
            actionBtn.classList.add('is-active');
            actionBtn.disabled = true;
          }
        } else {
          if (statusBadge) {
            statusBadge.textContent = '₹199 / 6 MONTHS';
            statusBadge.classList.remove('is-active');
          }
          if (planBadge) planBadge.textContent = 'KhaanaGold VIP Membership';
          if (titleEl) titleEl.textContent = 'KhaanaGold VIP — ₹199 for 6 Months';
          if (descEl) descEl.textContent = 'Enjoy 6 months of Unlimited Free Delivery on orders above ₹149, VIP Kitchen Priority, and up to 30% extra discounts across 500+ restaurants.';
          if (priceMain) priceMain.textContent = '₹199';
          if (priceSub) priceSub.textContent = 'for 6 months (₹33/mo)';
          if (actionBtn) {
            actionBtn.textContent = '👑 Upgrade to Gold (₹199)';
            actionBtn.classList.remove('is-active');
            actionBtn.disabled = false;
          }
        }
      }
    }

    renderProfileAddresses(addresses);
  }

  function renderProfileAddresses(addresses) {
    const listEl = $('#profile-addresses-list');
    if (!listEl) return;

    if (!Array.isArray(addresses) || addresses.length === 0) {
      listEl.innerHTML = `
        <div class="profile-addr-empty">
          📍 No saved delivery addresses yet. Click <strong>➕ Add Address</strong> above to save your Home or Work address with PIN code.
        </div>
      `;
      return;
    }

    const labelIcons = { Home: '🏠', Work: '🏢', Other: '📍' };
    listEl.innerHTML = addresses.map((addr) => {
      const addrId = addr._id || addr.id || '';
      const label = addr.label || 'Home';
      const icon = labelIcons[label] || '📍';
      const fullLine = [addr.street, addr.landmark, addr.city, addr.state].filter(Boolean).map(escapeHtml).join(', ');
      const pin = escapeHtml(addr.postalCode || addr.pincode || '');
      return `
        <div class="profile-address-item ${addr.isDefault ? 'is-default' : ''}">
          <div class="profile-addr-top">
            <span class="profile-addr-label">${icon} ${escapeHtml(label)}</span>
            ${addr.isDefault ? '<span class="profile-addr-default-pill">✓ Default</span>' : ''}
          </div>
          <div class="profile-addr-text">
            ${fullLine}${pin ? ` — <strong>PIN: ${pin}</strong>` : ''}
          </div>
          <div class="profile-addr-actions">
            ${!addr.isDefault ? `<button type="button" class="profile-addr-mini-btn" data-addr-default="${addrId}">Set as Default</button>` : ''}
            <button type="button" class="profile-addr-mini-btn delete" data-addr-delete="${addrId}">🗑️ Remove</button>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-addr-default]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const addrId = btn.dataset.addrDefault;
        try {
          const res = await apiFetch(`/auth/addresses/${encodeURIComponent(addrId)}/default`, { method: 'PATCH' });
          if (res?.user) {
            state.user = res.user;
            localStorage.setItem('kh_user', JSON.stringify(res.user));
            renderProfilePage();
          }
          showToast('✅ Default delivery address updated');
        } catch (err) {
          showToast(`❌ ${err.message || 'Could not update address'}`, 'error');
        }
      });
    });

    listEl.querySelectorAll('[data-addr-delete]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const addrId = btn.dataset.addrDelete;
        try {
          const res = await apiFetch(`/auth/addresses/${encodeURIComponent(addrId)}`, { method: 'DELETE' });
          if (res?.user) {
            state.user = res.user;
            localStorage.setItem('kh_user', JSON.stringify(res.user));
            renderProfilePage();
          }
          showToast('🗑️ Saved address removed');
        } catch (err) {
          showToast(`❌ ${err.message || 'Could not remove address'}`, 'error');
        }
      });
    });
  }

  async function refreshProfileData() {
    if (!isUserSignedIn()) return;
    const tokenAtFetch = state.token;
    try {
      const [meRes, ordRes] = await Promise.allSettled([
        apiFetch('/auth/me'),
        apiFetch('/orders'),
      ]);
      if (state.token !== tokenAtFetch) return;
      if (meRes.status === 'fulfilled' && meRes.value?.user) {
        state.user = meRes.value.user;
        localStorage.setItem('kh_user', JSON.stringify(meRes.value.user));
        updateAuthUI();
      }
      if (ordRes.status === 'fulfilled' && Array.isArray(ordRes.value?.data)) {
        state.orders = ordRes.value.data;
        updateOrdersCountBadges();
      }
      if (state.currentPage === 'profile') {
        renderProfilePage();
      }
    } catch (_) {
      // Retain cached profile state on transient failure
    }
  }

  function toggleProfileEditMode(editing) {
    const viewEl = $('#profile-info-view');
    const formEl = $('#profile-edit-form');
    const toggleBtn = $('#profile-edit-toggle-btn');
    if (!viewEl || !formEl) return;

    if (editing) {
      if ($('#profile-edit-name')) $('#profile-edit-name').value = state.user?.name || '';
      const phoneEl = $('#profile-edit-phone');
      if (phoneEl) {
        phoneEl.value = String(state.user?.phone || '').replace(/\D/g, '').slice(0, 10);
        phoneEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if ($('#profile-edit-email-ro')) $('#profile-edit-email-ro').value = state.user?.email || '';
      viewEl.style.display = 'none';
      formEl.style.display = 'flex';
      if (toggleBtn) toggleBtn.style.display = 'none';
      $('#profile-edit-name')?.focus();
    } else {
      formEl.style.display = 'none';
      viewEl.style.display = 'flex';
      if (toggleBtn) toggleBtn.style.display = '';
    }
  }

  function openProfilePage(options = {}) {
    if (!isUserSignedIn()) {
      $('#user-menu-wrap')?.classList.remove('open');
      toggleCart(false);
      state.pendingPostLogin = 'profile';
      showToast('🔒 Please sign in to view your profile', 'error');
      openAuthModal('login');
      if (state.currentPage === 'profile' || state.currentPage === 'orders' || state.currentPage === 'payment') {
        showPage('home', { skipHistory: true });
      }
      return;
    }

    $('#user-menu-wrap')?.classList.remove('open');
    toggleCart(false);
    toggleProfileEditMode(false);
    if ($('#profile-add-address-form')) $('#profile-add-address-form').style.display = 'none';
    showPage('profile', { skipHistory: options.skipHistory });
    renderProfilePage();
    refreshProfileData();
  }

  function initProfilePage() {
    $('#my-profile-btn')?.addEventListener('click', () => openProfilePage());
    $('#profile-view-orders-btn')?.addEventListener('click', () => openMyOrdersPage());
    $('#profile-browse-btn')?.addEventListener('click', () => showPage('home'));
    $('#profile-signout-btn')?.addEventListener('click', handleLogout);
    $('#profile-gold-action-btn')?.addEventListener('click', () => {
      if (state.user?.isGoldVip) return;
      openGoldModal('payment');
    });

    bindDigitsOnlyPhone($('#profile-edit-phone'), $('#profile-edit-phone-hint'));
    bindDigitsOnlyPin($('#addr-pincode'), $('#addr-pincode-hint'));

    $('#profile-edit-toggle-btn')?.addEventListener('click', () => toggleProfileEditMode(true));
    $('#profile-edit-cancel-btn')?.addEventListener('click', () => toggleProfileEditMode(false));

    $('#profile-edit-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = ($('#profile-edit-name')?.value || '').trim();
      const phone = ($('#profile-edit-phone')?.value || '').replace(/\D/g, '').trim();
      const saveBtn = $('#profile-edit-save-btn');

      if (name.length < 2) {
        showToast('Name must be at least 2 characters', 'error');
        $('#profile-edit-name')?.focus();
        return;
      }
      if (!PHONE_10_REGEX.test(phone)) {
        showToast('Mobile number must be exactly 10 digits', 'error');
        $('#profile-edit-phone')?.focus();
        return;
      }

      try {
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = 'Saving…';
        }
        const res = await apiFetch('/auth/profile', {
          method: 'PATCH',
          body: JSON.stringify({ name, phone }),
        });
        if (res?.user) {
          state.user = res.user;
          localStorage.setItem('kh_user', JSON.stringify(res.user));
        }
        if (res?.token) {
          state.token = res.token;
          localStorage.setItem('kh_token', res.token);
        }
        updateAuthUI();
        toggleProfileEditMode(false);
        renderProfilePage();
        showToast('✅ Personal information updated!');
      } catch (err) {
        showToast(`❌ ${err.message || 'Could not update profile'}`, 'error');
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Changes';
        }
      }
    });

    const addrForm = $('#profile-add-address-form');
    $('#profile-add-addr-toggle-btn')?.addEventListener('click', () => {
      if (!addrForm) return;
      const isOpen = addrForm.style.display !== 'none';
      addrForm.style.display = isOpen ? 'none' : 'flex';
      if (!isOpen) {
        if ($('#addr-city') && !$('#addr-city').value) {
          $('#addr-city').value = state.currentCity && state.currentCity !== 'All India' ? state.currentCity : '';
        }
        $('#addr-pincode')?.focus();
      }
    });
    $('#profile-add-addr-cancel-btn')?.addEventListener('click', () => {
      if (addrForm) addrForm.style.display = 'none';
    });

    addrForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const label = $('#addr-label')?.value || 'Home';
      const postalCode = ($('#addr-pincode')?.value || '').replace(/\D/g, '').trim();
      const street = ($('#addr-street')?.value || '').trim();
      const landmark = ($('#addr-landmark')?.value || '').trim();
      const city = ($('#addr-city')?.value || '').trim();
      const stateName = ($('#addr-state')?.value || '').trim();
      const isDefault = Boolean($('#addr-is-default')?.checked);
      const saveBtn = $('#profile-add-addr-save-btn');

      if (!PIN_6_REGEX.test(postalCode)) {
        showToast('Delivery PIN code must be exactly 6 digits', 'error');
        $('#addr-pincode')?.focus();
        return;
      }
      if (!street || !city || !stateName) {
        showToast('Please enter street address, city, and state', 'error');
        return;
      }

      try {
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = 'Saving…';
        }
        const res = await apiFetch('/auth/addresses', {
          method: 'POST',
          body: JSON.stringify({ label, street, landmark, city, state: stateName, postalCode, isDefault }),
        });
        if (res?.user) {
          state.user = res.user;
          localStorage.setItem('kh_user', JSON.stringify(res.user));
        }
        addrForm.reset();
        const pinHint = $('#addr-pincode-hint');
        if (pinHint) {
          pinHint.textContent = 'Enter 6-digit delivery PIN code';
          pinHint.className = 'form-hint';
        }
        addrForm.style.display = 'none';
        renderProfilePage();
        showToast('📍 Delivery address saved to profile!');
      } catch (err) {
        showToast(`❌ ${err.message || 'Could not save address'}`, 'error');
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Address';
        }
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  FOOTER INFO PAGES (About Us, Help Centre, Terms, Privacy, Cookie Policy)
  // ═══════════════════════════════════════════════════════════════════════════

  function initInfoPages() {
    $$('[data-info-page]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = link.dataset.infoPage;
        if (INFO_PAGES.includes(target)) {
          showPage(target);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });

    $$('[data-go-home]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showPage(isDeliveryRole() ? 'partner-dashboard' : 'home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // Help Centre FAQ Category Filter
    $$('#help-faq-cats .faq-cat-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        const cat = pill.dataset.faqCat || 'all';
        $$('#help-faq-cats .faq-cat-pill').forEach((p) => p.classList.toggle('active', p === pill));
        $$('#help-faq-list .faq-item').forEach((item) => {
          item.style.display = (cat === 'all' || item.dataset.faqItem === cat) ? 'block' : 'none';
        });
      });
    });

    // Help Centre FAQ Accordion
    $$('#help-faq-list .faq-question').forEach((qBtn) => {
      qBtn.addEventListener('click', () => {
        qBtn.closest('.faq-item')?.classList.toggle('open');
      });
    });

    // Help Centre Support Ticket Form
    $('#help-ticket-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const ticketId = `KH-SUP-${Math.floor(10000 + Math.random() * 90000)}`;
      const statusEl = $('#help-ticket-status');
      if (statusEl) {
        statusEl.textContent = `✅ Ticket ${ticketId} created! Our 24/7 team will reply shortly.`;
      }
      e.target.reset();
      showToast(`🎫 Support ticket ${ticketId} submitted!`);
    });

    // Cookie Policy Preferences
    try {
      const savedPrefs = JSON.parse(localStorage.getItem('kh_cookie_prefs') || 'null');
      if (savedPrefs) {
        if ($('#pref-city-cart')) $('#pref-city-cart').checked = savedPrefs.cityCart !== false;
        if ($('#pref-ai-memory')) $('#pref-ai-memory').checked = savedPrefs.aiMemory !== false;
      }
    } catch (_) {}

    $('#save-cookie-prefs-btn')?.addEventListener('click', () => {
      const prefs = {
        cityCart: $('#pref-city-cart')?.checked !== false,
        aiMemory: $('#pref-ai-memory')?.checked !== false,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem('kh_cookie_prefs', JSON.stringify(prefs));
      showToast('🍪 Cookie & storage preferences saved!');
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  INIT
  // ═══════════════════════════════════════════════════════════════════════════

  async function init() {
    updateCartBadge();
    renderCuisineCarousel();
    initAuth();
    initAdminPortal();
    initDeliveryPortal();
    initInfoPages();
    initNavFeatures();
    initFilterModal();
    initPaymentPage();
    initMyOrdersPage();
    initProfilePage();
    updateFilterUI();

    const cartSyncPromise = isUserSignedIn() ? fetchPersonalCart() : null;
    window.addEventListener('beforeunload', () => {
      flushPendingCartSync();
    });

    if (!state.currentCity || state.currentCity === 'All India') {
      state.currentCity = 'Delhi NCR';
      localStorage.setItem('kh_city', 'Delhi NCR');
    }

    $('#current-city-label').textContent = state.currentCity;

    await Promise.all([
      loadCities(),
      loadAllRestaurants(),
    ]);

    if (cartSyncPromise) {
      await cartSyncPromise;
    }

    $$('.city-card').forEach((c) => c.classList.toggle('active', c.dataset.city === state.currentCity));
    $$('.city-dropdown-item').forEach((c) => c.classList.toggle('active', c.dataset.city === state.currentCity));
    $$('.state-city-chip').forEach((c) => c.classList.toggle('active', c.dataset.city === state.currentCity));

    loadStates();

    // Initialize SPA History State & Handle Deep Hash / Path
    const initialPath = window.location.pathname || '';
    const initialHash = window.location.hash || '';

    if (isDeliveryRole()) {
      const targetPage = (initialHash === '#partner/profile' || initialPath === '/partner/profile')
        ? 'partner-profile'
        : 'partner-dashboard';
      window.history.replaceState({ page: targetPage, idx: 0 }, '', `#${targetPage.replace('partner-', 'partner/')}`);
      showPage(targetPage, { skipHistory: true });
      window.dispatchEvent(new CustomEvent('kh:refresh-delivery-workspace'));
      return;
    }

    if (initialHash === '#partner/dashboard' || initialHash === '#partner/profile' || initialPath === '/partner/dashboard' || initialPath === '/partner/profile') {
      window.history.replaceState({ page: 'home', idx: 0 }, '', window.location.pathname + window.location.search);
      openAuthModal('login');
      document.querySelector('.auth-role-pill[data-login-role="delivery"]')?.click();
      return;
    }
    const hashPage = initialHash.replace(/^#/, '');
    if (INFO_PAGES.includes(hashPage)) {
      window.history.replaceState({ page: hashPage, idx: 0 }, '', `#${hashPage}`);
      showPage(hashPage, { skipHistory: true });
      return;
    }

    if (initialHash.startsWith('#restaurant/')) {
      const slug = decodeURIComponent(initialHash.replace('#restaurant/', ''));
      if (slug) {
        window.history.replaceState({ page: 'restaurant', slug, idx: 0 }, '', initialHash);
        openRestaurant(slug, { skipHistory: true });
      }
    } else if (initialHash === '#profile') {
      if (isUserSignedIn()) {
        window.history.replaceState({ page: 'profile', prev: 'home', idx: 0 }, '', '#profile');
        openProfilePage({ skipHistory: true });
      } else {
        window.history.replaceState({ page: 'home', idx: 0 }, '', window.location.pathname + window.location.search);
        state.pendingPostLogin = 'profile';
        openAuthModal('login');
      }
    } else if (initialHash === '#orders') {
      if (isUserSignedIn()) {
        window.history.replaceState({ page: 'orders', prev: 'home', idx: 0 }, '', '#orders');
        openMyOrdersPage({ skipHistory: true });
      } else {
        window.history.replaceState({ page: 'home', idx: 0 }, '', window.location.pathname + window.location.search);
        state.pendingPostLogin = 'orders';
        openAuthModal('login');
      }
    } else if (initialHash === '#payment' && state.cart.items.length > 0) {
      if (isUserSignedIn()) {
        window.history.replaceState({ page: 'payment', prev: 'home', idx: 0 }, '', '#payment');
        openPaymentPage({ skipHistory: true });
      } else {
        window.history.replaceState({ page: 'home', idx: 0 }, '', window.location.pathname + window.location.search);
        state.pendingPostLogin = 'payment';
        openAuthModal('login');
      }
    } else {
      window.history.replaceState({ page: 'home', idx: 0 }, '', window.location.pathname + window.location.search);
    }
  }

  init();
})();
