#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Standalone Database Diagnostics Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Usage:
 *   node scripts/test-db.js
 *
 * What it does:
 *   1. Reads MONGO_URI from .env
 *   2. Validates URI format & encoding
 *   3. Performs a raw TCP socket probe (5 s timeout)
 *   4. Opens a Mongoose connection
 *   5. Runs `db.admin().ping()` and measures RTT
 *   6. Prints comprehensive telemetry
 */

const net = require('net');
const { URL } = require('url');
const dns = require('dns').promises;
const mongoose = require('mongoose');
require('dotenv').config();

// ─── ANSI helpers (works on most terminals) ──────────────────────────────────
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const DIM = '\x1b[2m';

const ok = (msg) => console.log(`  ${GREEN}✔${RESET}  ${msg}`);
const fail = (msg) => console.log(`  ${RED}✘${RESET}  ${msg}`);
const info = (msg) => console.log(`  ${CYAN}ℹ${RESET}  ${msg}`);
const warn = (msg) => console.log(`  ${YELLOW}⚠${RESET}  ${msg}`);
const divider = () => console.log(`${DIM}${'─'.repeat(72)}${RESET}`);

// ─── URI Parser ──────────────────────────────────────────────────────────────

function parseMongoUri(raw) {
  const isSRV = raw.startsWith('mongodb+srv://');
  // Convert SRV to standard scheme so URL() can parse it
  const sanitized = isSRV ? raw.replace('mongodb+srv://', 'https://') : raw.replace('mongodb://', 'https://');
  const parsed = new URL(sanitized);

  return {
    isSRV,
    username: decodeURIComponent(parsed.username),
    password: parsed.password ? '****' : '(none)',
    host: parsed.hostname,
    port: parsed.port || (isSRV ? '27017 (SRV lookup)' : '27017'),
    database: parsed.pathname.replace('/', '') || '(default)',
    params: parsed.search || '(none)',
  };
}

// ─── DNS Check ───────────────────────────────────────────────────────────────

async function dnsCheck(host, isSRV) {
  try {
    if (isSRV) {
      const srvRecords = await dns.resolveSrv(`_mongodb._tcp.${host}`);
      ok(`SRV lookup resolved ${srvRecords.length} record(s):`);
      srvRecords.forEach((r) => info(`  → ${r.name}:${r.port} (priority ${r.priority})`));
      return { host: srvRecords[0].name, port: srvRecords[0].port };
    }
    const addresses = await dns.resolve4(host);
    ok(`DNS A-record resolved: ${addresses.join(', ')}`);
    return { host, port: 27017 };
  } catch (err) {
    fail(`DNS resolution failed for "${host}": ${err.code || err.message}`);
    warn('Possible causes: no internet, wrong cluster hostname, or firewall blocking DNS.');
    return null;
  }
}

// ─── Raw TCP Socket Probe ────────────────────────────────────────────────────

function tcpProbe(host, port, timeoutMs = 5000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();

    socket.setTimeout(timeoutMs);

    socket.on('connect', () => {
      const latency = Date.now() - start;
      socket.destroy();
      resolve({ success: true, latency });
    });

    socket.on('timeout', () => {
      socket.destroy();
      resolve({ success: false, error: `TCP timeout after ${timeoutMs}ms` });
    });

    socket.on('error', (err) => {
      socket.destroy();
      resolve({ success: false, error: `${err.code || err.message}` });
    });

    socket.connect(port, host);
  });
}

// ─── Mongoose Connection + Ping ──────────────────────────────────────────────

async function mongoosePing(uri) {
  const start = Date.now();
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 10000,
      maxPoolSize: 1,
    });
    const pingStart = Date.now();
    await mongoose.connection.db.admin().command({ ping: 1 });
    const pingMs = Date.now() - pingStart;
    const connMs = Date.now() - start;

    const conn = mongoose.connection;

    return {
      success: true,
      host: conn.host,
      port: conn.port,
      dbName: conn.name,
      readyState: conn.readyState, // 0=disconnected,1=connected,2=connecting,3=disconnecting
      pingMs,
      connMs,
    };
  } catch (err) {
    return {
      success: false,
      code: err.code || err.name,
      message: err.message,
      reason: err.reason?.servers ? Object.fromEntries(
        [...err.reason.servers].map(([addr, desc]) => [addr, desc.error?.message || 'unknown'])
      ) : undefined,
    };
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────

(async () => {
  console.log(`\n${BOLD}  KhaanaHub — Database Diagnostics${RESET}\n`);
  divider();

  // Step 1: Validate MONGO_URI exists
  const uri = process.env.MONGO_URI;
  if (!uri) {
    fail('MONGO_URI is not set in .env — cannot proceed.');
    process.exit(1);
  }
  ok('MONGO_URI found in environment.');

  // ── In-memory mode shortcut ──────────────────────────────────────────────
  if (uri === 'memory') {
    info('MONGO_URI is "memory" — testing in-memory MongoDB (mongodb-memory-server).');
    divider();

    try {
      const { connectDB } = require('../src/config/database');
      const start = Date.now();
      await connectDB();
      const connMs = Date.now() - start;

      const pingStart = Date.now();
      await mongoose.connection.db.admin().command({ ping: 1 });
      const pingMs = Date.now() - pingStart;

      ok(`In-memory MongoDB connected in ${connMs}ms.`);
      ok(`Server ping RTT: ${pingMs}ms`);
      info(`  Host       : ${mongoose.connection.host}`);
      info(`  Port       : ${mongoose.connection.port}`);
      info(`  Database   : ${mongoose.connection.name}`);
      info(`  ReadyState : ${mongoose.connection.readyState} (1 = connected)`);

      divider();
      console.log();
      console.log(`  ${GREEN}${BOLD}▶  IN-MEMORY DATABASE IS HEALTHY.${RESET}\n`);
    } catch (err) {
      fail(`In-memory connection failed: ${err.message}`);
      divider();
      console.log(`  ${RED}${BOLD}▶  IN-MEMORY DATABASE FAILED. See error above.${RESET}\n`);
    }

    try { await mongoose.disconnect(); } catch (_) { /* swallow */ }
    process.exit(0);
  }

  // ── Standard URI mode (Atlas / local) ────────────────────────────────────

  // Step 2: Parse URI
  let parsed;
  try {
    parsed = parseMongoUri(uri);
    ok(`URI parsed successfully.`);
    info(`  Protocol : ${parsed.isSRV ? 'mongodb+srv' : 'mongodb'}`);
    info(`  Host     : ${parsed.host}`);
    info(`  Port     : ${parsed.port}`);
    info(`  Database : ${parsed.database}`);
    info(`  User     : ${parsed.username}`);
    info(`  Password : ${parsed.password}`);
    info(`  Params   : ${parsed.params}`);
  } catch (err) {
    fail(`URI parsing failed: ${err.message}`);
    warn('Ensure your MONGO_URI is correctly formatted. See .env.example for guidance.');
    process.exit(1);
  }

  divider();

  // Step 3: DNS resolution
  info('Running DNS check…');
  const resolved = await dnsCheck(parsed.host, parsed.isSRV);

  divider();

  // Step 4: TCP socket probe
  if (resolved) {
    info(`Probing TCP socket → ${resolved.host}:${resolved.port} (5 s timeout)…`);
    const probe = await tcpProbe(resolved.host, resolved.port, 5000);
    if (probe.success) {
      ok(`TCP handshake succeeded in ${probe.latency}ms.`);
    } else {
      fail(`TCP probe failed: ${probe.error}`);
      warn('Your IP may not be whitelisted on MongoDB Atlas.');
      warn('Go to Atlas → Network Access → Add 0.0.0.0/0 (development only) or your current IP.');
    }
  } else {
    warn('Skipping TCP probe — DNS resolution failed.');
  }

  divider();

  // Step 5: Mongoose connection + ping
  info('Connecting via Mongoose and running db.admin().ping()…');
  const result = await mongoosePing(uri);

  if (result.success) {
    ok(`Mongoose connected in ${result.connMs}ms.`);
    ok(`Server ping RTT: ${result.pingMs}ms`);
    info(`  Host       : ${result.host}`);
    info(`  Port       : ${result.port}`);
    info(`  Database   : ${result.dbName}`);
    info(`  ReadyState : ${result.readyState} (1 = connected)`);
  } else {
    fail(`Mongoose connection failed.`);
    info(`  Error code : ${result.code}`);
    info(`  Message    : ${result.message}`);
    if (result.reason) {
      info('  Server-level errors:');
      for (const [addr, msg] of Object.entries(result.reason)) {
        info(`    ${addr}: ${msg}`);
      }
    }
    console.log();
    warn('Common fixes:');
    warn('  1. Whitelist your IP in Atlas → Network Access');
    warn('  2. URI-encode special chars in your password (@ → %40, # → %23, $ → %24)');
    warn('  3. Verify cluster hostname — copy fresh from Atlas → Connect → Drivers');
    warn('  4. Check if local mongod is running: net start MongoDB (Windows) / systemctl status mongod (Linux)');
  }

  divider();

  // Summary
  console.log();
  if (result.success) {
    console.log(`  ${GREEN}${BOLD}▶  DATABASE IS REACHABLE AND HEALTHY.${RESET}\n`);
  } else {
    console.log(`  ${RED}${BOLD}▶  DATABASE IS UNREACHABLE. See diagnostics above.${RESET}\n`);
  }

  // Cleanup
  try { await mongoose.disconnect(); } catch (_) { /* swallow */ }
  process.exit(result.success ? 0 : 1);
})();

