/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Express Server Entry Point
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Security & Parsing Middleware ───────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Logging ─────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ─── Static Files (Frontend) ─────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '..', 'public'), {
  setHeaders: (res, filePath) => {
    if (/\.(html|js|css)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  },
}));

// ─── Start Server ────────────────────────────────────────────────────────────
async function start() {
  let dbConnected = false;

  // Try to connect to MongoDB — if it fails, fall back to mock data
  try {
    const { connectDB } = require('./config/database');
    await connectDB();
    dbConnected = true;
  } catch (err) {
    // connectDB calls process.exit on failure — override that behavior here
  }

  if (dbConnected) {
    // ── Real database-backed routes ──────────────────────────────────────
    console.log('📦  Loading database-backed API routes…');
    app.use('/api/auth', require('./routes/auth'));
    app.use('/api/cart', require('./routes/cart'));
    app.use('/api/restaurants', require('./routes/restaurants'));
    app.use('/api/menu-items', require('./routes/menuItems'));
    app.use('/api/orders', require('./routes/orders'));
    app.use('/api/admin', require('./routes/admin'));
    const deliveryRoutes = require('./routes/delivery');
    app.use('/api/delivery', deliveryRoutes);
    app.use('/api/partner', deliveryRoutes);
    app.use('/api/assistant', require('./routes/assistant'));
    const citiesRoute = require('./routes/cities');
    app.use('/api/cities', citiesRoute);
    app.get('/api/states', citiesRoute.statesHandler);

    // ── Auto-seed if database is empty ──────────────────────────────────
    try {
      const Restaurant = require('./models/Restaurant');
      const count = await Restaurant.countDocuments();
      if (count === 0) {
        console.log('🌱  Database is empty — auto-seeding initial restaurants & menu items…');
        const { seedDatabase } = require('./config/seedData');
        await seedDatabase();
      } else {
        console.log(`ℹ️   Database already contains ${count} restaurants.`);
        const MenuItem = require('./models/MenuItem');
        const { getDishImage } = require('./config/dishImages');
        const { ensureChineseEnrichmentInDB } = require('./config/chineseEnrichment');
        await ensureChineseEnrichmentInDB(Restaurant, MenuItem);
        const missingImgItems = await MenuItem.find({ $or: [{ image: '' }, { image: null }, { image: { $exists: false } }] });
        if (missingImgItems.length > 0) {
          for (const item of missingImgItems) {
            item.image = getDishImage(item.name, item.category);
            await item.save();
          }
          console.log(`🖼️   Backfilled dish images for ${missingImgItems.length} menu items.`);
        }
      }
    } catch (seedErr) {
      console.warn('⚠️   Auto-seed check failed:', seedErr.message);
    }

    app.get('/api/health', (req, res) => {
      res.json({ status: 'ok', mode: 'database', uptime: process.uptime(), timestamp: new Date().toISOString() });
    });

    app.get('/api/config/maps', (req, res) => {
      res.json({ apiKey: process.env.GOOGLE_MAPS_API_KEY || '' });
    });
  } else {
    // ── Mock in-memory routes (no DB needed) ─────────────────────────────
    console.log('\n⚠️   MongoDB unavailable — starting in MOCK MODE with in-memory data.');
    console.log('    The app will work fully, but data is not persisted.');
    console.log('    Connect MongoDB Atlas to switch to production mode.\n');

    const mockRoutes = require('./routes/mock');
    app.use('/api', mockRoutes);
  }

  // ─── SPA Fallback ──────────────────────────────────────────────────────────
  app.get('{*path}', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found' });
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
  });

  // ─── Global Error Handler ──────────────────────────────────────────────────
  app.use((err, req, res, _next) => {
    console.error('🔥 Unhandled Error:', err.stack || err.message);
    res.status(err.status || 500).json({
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    });
  });

  app.listen(PORT, () => {
    console.log('═'.repeat(60));
    console.log(`🚀  KhaanaHub server running at http://localhost:${PORT}`);
    console.log(`📡  API base: http://localhost:${PORT}/api`);
    console.log(`🌐  Frontend: http://localhost:${PORT}`);
    console.log(`📦  Mode: ${dbConnected ? 'DATABASE' : 'MOCK (in-memory)'}`);
    console.log('═'.repeat(60));
    console.log();
  });
}

start();
