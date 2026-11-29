const fs = require('fs');
const path = require('path');

const map = {
  // Mumbai
  'saffron-spice-mumbai': '/images/restaurants/16-indian-boho-restaurant.jpg',
  'bombay-burger-co-mumbai': '/images/restaurants/08-modern-cafe.jpg',
  'chinese-wok-mumbai': '/images/restaurants/05-asian-lantern-restaurant.jpg',

  // Delhi NCR
  'biryani-blues-delhi': '/images/restaurants/12-royal-mughlai-dining.jpg',
  'pizza-planet-delhi': '/images/restaurants/17-pizza-house-interior.jpg',
  'delhi-rolls-company': '/images/restaurants/10-contemporary-bistro.jpg',

  // Bengaluru
  'meghana-foods-bengaluru': '/images/restaurants/03-modern-family-dining.jpg',
  'green-leaf-bengaluru': '/images/restaurants/07-green-botanical-cafe.jpg',
  'dessertz-factory-bengaluru': '/images/restaurants/14-cozy-cafe.jpg',

  // Hyderabad
  'paradise-biryani-hyderabad': '/images/restaurants/11-hotel-fine-dining.jpg',
  'shah-ghouse-hyderabad': '/images/restaurants/02-rooftop-dining.jpg',
  'chutneys-hyderabad': '/images/restaurants/15-elegant-dining.jpg',

  // Kolkata
  'arsalan-kolkata': '/images/restaurants/12-royal-mughlai-dining.jpg',
  'peter-cat-kolkata': '/images/restaurants/09-woodland-dining.jpg',
  'flurys-kolkata': '/images/restaurants/14-cozy-cafe.jpg',

  // Chennai
  'murugan-idli-chennai': '/images/restaurants/03-modern-family-dining.jpg',
  'anjappar-chennai': '/images/restaurants/16-indian-boho-restaurant.jpg',
  'the-cascade-chennai': '/images/restaurants/18-sushi-restaurant.jpg',

  // Pune
  'goodluck-cafe-pune': '/images/restaurants/08-modern-cafe.jpg',
  'vaishali-pune': '/images/restaurants/20-garden-restaurant.jpg',
  'george-restaurant-pune': '/images/restaurants/10-contemporary-bistro.jpg',

  // Jaipur
  'lmb-jaipur': '/images/restaurants/15-elegant-dining.jpg',
  'handi-jaipur': '/images/restaurants/12-royal-mughlai-dining.jpg',
  'rawat-jaipur': '/images/restaurants/07-green-botanical-cafe.jpg',

  // Ahmedabad
  'agashiye-ahmedabad': '/images/restaurants/02-rooftop-dining.jpg',
  'gordhan-thal-ahmedabad': '/images/restaurants/03-modern-family-dining.jpg',
  'manek-chowk-ahmedabad': '/images/restaurants/04-urban-terrace.jpg',

  // Chandigarh
  'pal-dhaba-chandigarh': '/images/restaurants/09-woodland-dining.jpg',
  'nik-bakers-chandigarh': '/images/restaurants/14-cozy-cafe.jpg',
  'gopal-sweets-chandigarh': '/images/restaurants/10-contemporary-bistro.jpg',

  // Lucknow
  'tunday-kababi-lucknow': '/images/restaurants/12-royal-mughlai-dining.jpg',
  'dastarkhwan-lucknow': '/images/restaurants/16-indian-boho-restaurant.jpg',
  'chhappan-bhog-lucknow': '/images/restaurants/07-green-botanical-cafe.jpg',

  // Kochi
  'paragon-kochi': '/images/restaurants/11-hotel-fine-dining.jpg',
  'kashi-cafe-kochi': '/images/restaurants/01-garden-bistro.jpg',
  'dhe-puttu-kochi': '/images/restaurants/20-garden-restaurant.jpg',

  // Goa
  'fishermans-wharf-goa': '/images/restaurants/06-sunset-rooftop.jpg',
  'martins-corner-goa': '/images/restaurants/20-garden-restaurant.jpg',
  'infantaria-goa': '/images/restaurants/13-italian-brick-bistro.jpg',
};

// 1. Update src/config/seedData.js
const seedPath = path.join(__dirname, '..', 'src', 'config', 'seedData.js');
let seedContent = fs.readFileSync(seedPath, 'utf8');

let seedCount = 0;
for (const [slug, img] of Object.entries(map)) {
  const regex = new RegExp(`(slug:\\s*'${slug}'[\\s\\S]*?images:\\s*{\\s*cover:\\s*)'[^']*'`, 'm');
  if (regex.test(seedContent)) {
    seedContent = seedContent.replace(regex, `$1'${img}'`);
    seedCount++;
  } else {
    console.log('Missed in seedData:', slug);
  }
}
fs.writeFileSync(seedPath, seedContent, 'utf8');
console.log(`Updated ${seedCount} restaurants in seedData.js`);

// 2. Update src/routes/mock.js
const mockPath = path.join(__dirname, '..', 'src', 'routes', 'mock.js');
let mockContent = fs.readFileSync(mockPath, 'utf8');

let mockCount = 0;
for (const [slug, img] of Object.entries(map)) {
  const regex = new RegExp(`(slug:\\s*'${slug}'[\\s\\S]*?images:\\s*{\\s*cover:\\s*)'[^']*'`, 'm');
  if (regex.test(mockContent)) {
    mockContent = mockContent.replace(regex, `$1'${img}'`);
    mockCount++;
  }
}
// Also update admin default fallback in mock.js
mockContent = mockContent.replace(
  "images: { cover: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80', logo: '' }",
  "images: { cover: '/images/restaurants/01-garden-bistro.jpg', logo: '' }"
);
fs.writeFileSync(mockPath, mockContent, 'utf8');
console.log(`Updated ${mockCount} restaurants in mock.js`);

