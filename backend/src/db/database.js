const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'kota-ibus.sqlite');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stops (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      aliases TEXT NOT NULL DEFAULT '',
      area TEXT NOT NULL DEFAULT 'Kota',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      is_major_hub INTEGER NOT NULL DEFAULT 0,
      dwell_sec INTEGER NOT NULL DEFAULT 25
    );

    CREATE TABLE IF NOT EXISTS routes (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      bus_number TEXT NOT NULL,
      direction TEXT NOT NULL,
      pair_route_id TEXT,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      origin_stop_id TEXT NOT NULL,
      dest_stop_id TEXT NOT NULL,
      avg_duration_min INTEGER NOT NULL DEFAULT 28,
      frequency_min INTEGER NOT NULL DEFAULT 15,
      first_bus TEXT NOT NULL DEFAULT '06:00',
      last_bus TEXT NOT NULL DEFAULT '22:00',
      color TEXT NOT NULL DEFAULT '#0ea5e9',
      polyline_json TEXT NOT NULL,
      total_distance_m INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS route_stops (
      route_id TEXT NOT NULL,
      stop_id TEXT NOT NULL,
      stop_sequence INTEGER NOT NULL,
      distance_from_start_m INTEGER NOT NULL,
      expected_offset_min INTEGER NOT NULL,
      PRIMARY KEY (route_id, stop_sequence),
      FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
      FOREIGN KEY (stop_id) REFERENCES stops(id)
    );

    CREATE TABLE IF NOT EXISTS buses (
      id TEXT PRIMARY KEY,
      bus_number TEXT NOT NULL,
      reg_no TEXT UNIQUE NOT NULL,
      bus_type TEXT NOT NULL DEFAULT 'Electric AC',
      capacity INTEGER NOT NULL DEFAULT 42,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      default_route_id TEXT
    );

    CREATE TABLE IF NOT EXISTS drivers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      pin TEXT NOT NULL,
      assigned_bus_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY,
      bus_id TEXT NOT NULL,
      route_id TEXT NOT NULL,
      driver_id TEXT,
      status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
      source TEXT NOT NULL DEFAULT 'SIMULATOR',
      started_at TEXT NOT NULL,
      ended_at TEXT,
      occupancy TEXT NOT NULL DEFAULT 'LOW',
      delay_minutes INTEGER NOT NULL DEFAULT 0,
      current_lat REAL,
      current_lng REAL,
      bearing REAL NOT NULL DEFAULT 0,
      speed_kmh REAL NOT NULL DEFAULT 0,
      distance_along_m REAL NOT NULL DEFAULT 0,
      last_departed_seq INTEGER NOT NULL DEFAULT 1,
      next_stop_id TEXT,
      last_ping_at TEXT,
      manual_override_note TEXT,
      incident_type TEXT
    );

    CREATE TABLE IF NOT EXISTS trip_stop_events (
      trip_id TEXT NOT NULL,
      stop_id TEXT NOT NULL,
      stop_sequence INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'UPCOMING',
      actual_time TEXT,
      PRIMARY KEY (trip_id, stop_sequence),
      FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS service_alerts (
      id TEXT PRIMARY KEY,
      scope TEXT NOT NULL DEFAULT 'CITY',
      route_id TEXT,
      severity TEXT NOT NULL DEFAULT 'WARNING',
      title_en TEXT NOT NULL,
      title_hi TEXT NOT NULL DEFAULT '',
      message_en TEXT NOT NULL,
      message_hi TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      ticket_no TEXT UNIQUE NOT NULL,
      bus_id TEXT,
      bus_number TEXT,
      route_id TEXT,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      passenger_name TEXT NOT NULL DEFAULT 'Kota Commuter',
      bus_lat REAL,
      bus_lng REAL,
      status TEXT NOT NULL DEFAULT 'OPEN',
      resolution_note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS arrival_alerts (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      trip_id TEXT,
      route_id TEXT NOT NULL,
      stop_id TEXT NOT NULL,
      lead_minutes INTEGER NOT NULL DEFAULT 10,
      status TEXT NOT NULL DEFAULT 'ARMED',
      triggered_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      fav_type TEXT NOT NULL,
      ref_id TEXT NOT NULL,
      label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ota_releases (
      id TEXT PRIMARY KEY,
      app_name TEXT NOT NULL,
      version TEXT NOT NULL,
      build_hash TEXT NOT NULL,
      release_notes TEXT NOT NULL DEFAULT '',
      mandatory INTEGER NOT NULL DEFAULT 0,
      bundle_file TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      published_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE,
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'STUDENT',
      coaching_or_area TEXT DEFAULT 'Talwandi, Kota',
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'SUPER_ADMIN',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      phone TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS journey_feedback (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      trip_id TEXT,
      bus_number TEXT,
      route_id TEXT,
      boarding_stop_name TEXT,
      destination_stop_name TEXT,
      duration_min INTEGER DEFAULT 0,
      rating INTEGER NOT NULL,
      tags TEXT DEFAULT '',
      comment TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);

  // Non-destructive column migrations for live fleet telemetry (Moving / Idle / Charging / Offline)
  const busCols = new Set(queryAll('PRAGMA table_info(buses)').map((c) => c.name));
  const addBusCol = (colName, colDef) => {
    if (!busCols.has(colName)) {
      db.exec(`ALTER TABLE buses ADD COLUMN ${colName} ${colDef}`);
    }
  };
  addBusCol('fleet_status', `TEXT NOT NULL DEFAULT 'MOVING'`);
  addBusCol('battery_pct', `INTEGER NOT NULL DEFAULT 84`);
  addBusCol('last_lat', `REAL`);
  addBusCol('last_lng', `REAL`);
  addBusCol('last_location_label', `TEXT NOT NULL DEFAULT 'Kota EV Depot'`);
  addBusCol('depot_name', `TEXT DEFAULT ''`);
  addBusCol('last_updated_at', `TEXT`);
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

function queryOne(sql, params = []) {
  const stmt = db.prepare(sql);
  return stmt.get(...params);
}

function runSql(sql, params = []) {
  const stmt = db.prepare(sql);
  return stmt.run(...params);
}

module.exports = {
  db,
  DB_PATH,
  initSchema,
  queryAll,
  queryOne,
  runSql,
};
