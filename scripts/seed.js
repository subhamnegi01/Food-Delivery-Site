#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Idempotent Database Seeder
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Usage:
 *   node scripts/seed.js
 *
 * Behaviour:
 *   1. Connects to MongoDB using MONGO_URI from .env
 *   2. Drops existing Restaurant & MenuItem collections (idempotent)
 *   3. Seeds 12 realistic Indian restaurants across 4 cities
 *   4. Seeds 4-6 menu items per restaurant with accurate pricing
 *   5. Closes connection cleanly on success or error
 */

const mongoose = require('mongoose');
require('dotenv').config();

const Restaurant = require('../src/models/Restaurant');
const MenuItem = require('../src/models/MenuItem');
const { restaurants, menuItemsBySlug } = require('../src/config/seedData');

// ─── ANSI helpers ────────────────────────────────────────────────────────────
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const YELLOW = '\x1b[33m';

const ok = (msg) => console.log(`  ${GREEN}✔${RESET}  ${msg}`);
const fail = (msg) => console.log(`  ${RED}✘${RESET}  ${msg}`);
const info = (msg) => console.log(`  ${CYAN}ℹ${RESET}  ${msg}`);

// ═══════════════════════════════════════════════════════════════════════════════
// SEEDER EXECUTION (uses shared data from src/config/seedData.js)
// ═══════════════════════════════════════════════════════════════════════════════


async function seed() {
  console.log(`\n${BOLD}  KhaanaHub — Database Seeder${RESET}\n`);
  console.log(`${'─'.repeat(60)}`);

  const uri = process.env.MONGO_URI;
  if (!uri) {
    fail('MONGO_URI is not set in .env — cannot seed.');
    process.exit(1);
  }

  try {
    // ── Connect ────────────────────────────────────────────────────────────
    info('Connecting to MongoDB…');
    const { connectDB } = require('../src/config/database');
    await connectDB();
    ok(`Connected to database: ${mongoose.connection.name}`);

    // ── Clean existing data ────────────────────────────────────────────────
    info('Wiping existing Restaurant & MenuItem collections…');
    await Restaurant.deleteMany({});
    await MenuItem.deleteMany({});
    ok('Collections cleared.');

    // ── Insert Restaurants ─────────────────────────────────────────────────
    info('Inserting restaurants…');
    const insertedRestaurants = await Restaurant.insertMany(restaurants);
    ok(`${insertedRestaurants.length} restaurants inserted.`);

    // Build a slug → _id map for menu item linking
    const slugToId = {};
    insertedRestaurants.forEach((r) => { slugToId[r.slug] = r._id; });

    // ── Insert Menu Items ──────────────────────────────────────────────────
    info('Inserting menu items…');
    const allMenuItems = [];
    for (const [slug, items] of Object.entries(menuItemsBySlug)) {
      const restaurantId = slugToId[slug];
      if (!restaurantId) {
        fail(`No matching restaurant for slug "${slug}" — skipping.`);
        continue;
      }
      items.forEach((item) => {
        allMenuItems.push({ ...item, restaurantId });
      });
    }

    const insertedItems = await MenuItem.insertMany(allMenuItems);
    ok(`${insertedItems.length} menu items inserted.`);

    // ── Summary ────────────────────────────────────────────────────────────
    console.log(`\n${'─'.repeat(60)}`);
    console.log(`\n${BOLD}  Summary${RESET}`);
    const cityCounts = {};
    insertedRestaurants.forEach((r) => {
      cityCounts[r.city] = (cityCounts[r.city] || 0) + 1;
    });
    for (const [city, count] of Object.entries(cityCounts)) {
      info(`${city}: ${count} restaurant(s)`);
    }
    info(`Total menu items: ${insertedItems.length}`);

    console.log(`\n  ${GREEN}${BOLD}▶  Seeding complete!${RESET}\n`);

  } catch (err) {
    fail(`Seeding failed: ${err.message}`);
    console.error(err);
    process.exitCode = 1;
  } finally {
    // ── Always close the connection ────────────────────────────────────────
    try {
      await mongoose.disconnect();
      info('Database connection closed.');
    } catch (_) { /* swallow */ }
  }
}

seed();
