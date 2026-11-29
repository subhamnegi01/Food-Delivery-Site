/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — MongoDB Connection Layer
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Supports two modes:
 *  1. In-Memory (mongodb-memory-server) — no external DB needed, perfect for dev
 *  2. Atlas / Remote URI — set MONGO_URI in .env to a full connection string
 *
 * Usage:
 *   const { connectDB } = require('./src/config/database');
 *   await connectDB();
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

// ─── Configuration Defaults ──────────────────────────────────────────────────
const MAX_RETRIES = parseInt(process.env.DB_MAX_RETRIES) || 2;
const BASE_DELAY_MS = 1000;

const MONGOOSE_OPTIONS = {
  maxPoolSize: 10,
  minPoolSize: 1,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 0,
  heartbeatFrequencyMS: 30000,
  retryWrites: true,
  retryReads: true,
  autoIndex: process.env.NODE_ENV !== 'production',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Mask the URI so passwords are never logged in plain text. */
function maskUri(uri) {
  if (!uri) return '(empty)';
  return uri.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:****@');
}

/** Calculate delay: BASE × 2^attempt — capped at 30 s */
function backoffDelay(attempt) {
  return Math.min(BASE_DELAY_MS * 2 ** attempt, 30000);
}

/** Async sleep utility */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── In-Memory MongoDB Server ────────────────────────────────────────────────

let mongoServer = null; // keep reference for graceful shutdown

/**
 * Start an in-memory MongoDB server and return the connection URI.
 */
async function startMemoryServer() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const dbPath = path.join(__dirname, '..', '..', '.data', 'mongodb');
  fs.mkdirSync(dbPath, { recursive: true });

  try {
    mongoServer = await MongoMemoryServer.create({
      instance: {
        dbPath,
        storageEngine: 'wiredTiger',
      },
    });
    const uri = mongoServer.getUri();
    console.log(`🧠  [DB] Persistent local MongoDB server started (${dbPath}).`);
    return uri;
  } catch (err) {
    console.warn(`⚠️   [DB] Persistent storage init failed (${err.message}); falling back to ephemeral in-memory MongoDB.`);
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    console.log('🧠  [DB] In-memory MongoDB server started.');
    return uri;
  }
}

// ─── Connection Lifecycle Events ─────────────────────────────────────────────

function registerConnectionEvents() {
  const conn = mongoose.connection;

  conn.on('connected', () => {
    console.log(`\n✅  [DB] Connected to MongoDB — host: ${conn.host}, port: ${conn.port}, db: ${conn.name}`);
  });

  conn.on('error', (err) => {
    console.error(`❌  [DB] Mongoose connection error: ${err.message}`);
  });

  conn.on('disconnected', () => {
    console.warn('⚠️   [DB] MongoDB connection lost — the driver will attempt auto-reconnect.');
  });

  conn.on('reconnected', () => {
    console.log('🔄  [DB] Successfully reconnected to MongoDB.');
  });
}

// ─── Graceful Shutdown ───────────────────────────────────────────────────────

function registerShutdownHooks() {
  const shutdown = async (signal) => {
    console.log(`\n🛑  [DB] Received ${signal}. Closing MongoDB connection…`);
    try {
      await mongoose.connection.close();
      if (mongoServer) {
        await mongoServer.stop();
        console.log('🧠  [DB] In-memory server stopped.');
      }
      console.log('🔒  [DB] Connection closed cleanly. Exiting.');
    } catch (err) {
      console.error(`❌  [DB] Error during shutdown: ${err.message}`);
    }
    process.exit(0);
  };

  // Remove previous listeners to prevent duplicates during tests
  process.removeAllListeners('SIGINT');
  process.removeAllListeners('SIGTERM');

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  process.on('unhandledRejection', (reason) => {
    console.error('🔥  [PROCESS] Unhandled promise rejection:', reason);
  });
}

// ─── Main Connection Function ────────────────────────────────────────────────

/**
 * Connects to MongoDB with exponential-backoff retry.
 *
 * If MONGO_URI is 'memory' or not set, spins up an in-memory MongoDB instance.
 * Otherwise connects to the provided URI (Atlas, local, etc.)
 *
 * @returns {Promise<import('mongoose').Connection>}
 */
async function connectDB() {
  let uri = process.env.MONGO_URI;

  // ── Determine mode ─────────────────────────────────────────────────────────
  const useMemory = !uri || uri === 'memory';

  if (useMemory) {
    console.log('🧠  [DB] MONGO_URI is "memory" — starting in-memory MongoDB…');
    uri = await startMemoryServer();
  }

  // If using Atlas SRV, set Google DNS to avoid local DNS issues
  if (uri.startsWith('mongodb+srv://')) {
    const dns = require('dns');
    dns.setServers(['8.8.8.8', '8.8.4.4']);
  }

  console.log(`🔌  [DB] Attempting connection to: ${useMemory ? '(in-memory)' : maskUri(uri)}`);

  registerConnectionEvents();
  registerShutdownHooks();

  // ── Retry loop ─────────────────────────────────────────────────────────────
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      await mongoose.connect(uri, MONGOOSE_OPTIONS);
      return mongoose.connection;
    } catch (err) {
      const delay = backoffDelay(attempt);
      console.error(
        `❌  [DB] Attempt ${attempt + 1}/${MAX_RETRIES} failed: ${err.message}`
      );
      if (attempt + 1 < MAX_RETRIES) {
        console.log(`⏳  [DB] Retrying in ${delay / 1000}s…`);
        await sleep(delay);
      }
    }
  }

  // All retries exhausted — throw so caller can decide what to do
  console.error('💀  [DB] All connection attempts exhausted.');
  throw new Error('MongoDB connection failed after all retries');
}

module.exports = { connectDB, mongoose };
