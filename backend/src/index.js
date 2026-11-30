const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { Server } = require('socket.io');

const { initSchema, DB_PATH } = require('./db/database');
const { seedKotaData } = require('./db/seed-kota');
const { buildLiveTripSnapshot, getAllActiveTripSnapshots, getFleetOverview } = require('./services/transit.engine');
const simulator = require('./services/simulator');
const { createPassengerRouter } = require('./routes/passenger.routes');
const { createDriverRouter } = require('./routes/driver.routes');
const { createAdminRouter } = require('./routes/admin.routes');
const { createOtaRouter } = require('./routes/ota.routes');
const { createAuthRouter } = require('./routes/auth.routes');
const { requireAdminAuth } = require('./services/auth.service');

const PORT = Number(process.env.PORT) || 3000;

// Load optional root .env file cleanly (zero extra dependency)
const rootEnvPath = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(rootEnvPath)) {
  const lines = fs.readFileSync(rootEnvPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const k = trimmed.slice(0, eqIdx).trim();
      const v = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      if (k && !process.env[k]) process.env[k] = v;
    }
  }
}

// 1. Initialize Built-In SQLite Schema & Kota Seed Data
initSchema();
seedKotaData();

// 2. Initialize Monolithic Express + Socket.IO Server
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PATCH', 'DELETE'] },
});

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

// Public Frontend Config (exposes Google Maps JS key if configured in .env)
app.get('/api/config', (req, res) => {
  const googleMapsApiKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  res.json({
    success: true,
    data: {
      city: 'Kota, Rajasthan',
      mapProvider: googleMapsApiKey ? 'google' : 'fallback',
      googleMapsApiKey,
    },
  });
});

// Health & POC Metadata Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Kota Live Bus Tracker — Lightweight Monolithic POC',
    city: 'Kota, Rajasthan',
    database: DB_PATH,
    simulator: simulator.getStatus(),
    timestamp: new Date().toISOString(),
  });
});

// Mount Monolithic Domain API Routers
app.use('/api/auth', createAuthRouter());
app.use('/api/passenger', createPassengerRouter(io));
app.use('/api/driver', createDriverRouter(io));
app.use('/api/admin', requireAdminAuth, createAdminRouter(io));
app.use('/api/ota', createOtaRouter(io));

// Socket.IO Real-Time Room Subscriptions
io.on('connection', (socket) => {
  const clientId = socket.handshake.query?.clientId;
  if (clientId) {
    socket.join(`client:${clientId}`);
  }

  socket.on('subscribe:radar', () => {
    socket.join('kota:radar');
    socket.emit('radar:initial', getAllActiveTripSnapshots());
    socket.emit('radar:fleet_overview', getFleetOverview());
  });

  socket.on('unsubscribe:radar', () => {
    socket.leave('kota:radar');
  });

  socket.on('subscribe:trip', ({ tripId }) => {
    if (!tripId) return;
    socket.join(`trip:${tripId}`);
    const snap = buildLiveTripSnapshot(tripId);
    if (snap) socket.emit('trip:update', snap);
  });

  socket.on('unsubscribe:trip', ({ tripId }) => {
    if (tripId) socket.leave(`trip:${tripId}`);
  });

  socket.on('subscribe:admin', () => {
    socket.join('kota:admin');
    socket.join('kota:radar');
  });
});

// Smart Cache-Control middleware for instant Hot Updates (index.html & version.json never stale; hashed chunks cached 1yr)
function staticCacheHeaders(res, filePath) {
  if (filePath.endsWith('index.html') || filePath.endsWith('version.json')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
}

// Single-Server Monolithic Production Hosting for Built Passenger, Driver & Admin Bundles
const mobileDist = path.join(__dirname, '..', '..', 'mobile-app', 'www', 'browser');
const mobileDistFallback = path.join(__dirname, '..', '..', 'mobile-app', 'www');
const driverDist = path.join(__dirname, '..', '..', 'driver-app', 'www', 'browser');
const driverDistFallback = path.join(__dirname, '..', '..', 'driver-app', 'www');
const adminDist = path.join(__dirname, '..', '..', 'admin-portal', 'dist', 'admin-portal', 'browser');

const resolvedMobileDir = fs.existsSync(mobileDist) ? mobileDist : mobileDistFallback;
if (fs.existsSync(path.join(resolvedMobileDir, 'index.html'))) {
  app.use('/app', express.static(resolvedMobileDir, { setHeaders: staticCacheHeaders }));
  app.get('/app/*', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(resolvedMobileDir, 'index.html'));
  });
}

const resolvedDriverDir = fs.existsSync(driverDist) ? driverDist : driverDistFallback;
if (fs.existsSync(path.join(resolvedDriverDir, 'index.html'))) {
  app.use('/driver', express.static(resolvedDriverDir, { setHeaders: staticCacheHeaders }));
  app.get('/driver/*', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(resolvedDriverDir, 'index.html'));
  });
}

if (fs.existsSync(path.join(adminDist, 'index.html'))) {
  app.use('/admin', express.static(adminDist, { setHeaders: staticCacheHeaders }));
  app.get('/admin/*', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(adminDist, 'index.html'));
  });
}

// Root POC Submission Launcher Page
app.get('/', (req, res) => {
  const hasBuiltMobile = fs.existsSync(path.join(resolvedMobileDir, 'index.html'));
  const hasBuiltDriver = fs.existsSync(path.join(resolvedDriverDir, 'index.html'));
  const hasBuiltAdmin = fs.existsSync(path.join(adminDist, 'index.html'));
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>KotaBus — Live City Bus Tracker POC</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b1120; color: #f8fafc; margin: 0; padding: 40px 20px; display: flex; justify-content: center; }
    .wrap { max-width: 880px; width: 100%; }
    .badge { display: inline-block; background: #facc15; color: #0f172a; padding: 5px 13px; border-radius: 999px; font-size: 12px; font-weight: 800; letter-spacing: 0.04em; }
    h1 { font-size: 34px; margin: 14px 0 8px; letter-spacing: -0.02em; }
    p { color: #94a3b8; line-height: 1.6; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-top: 28px; }
    .card { background: #111827; border: 1.5px solid #1f2937; border-radius: 18px; padding: 22px; text-decoration: none; color: inherit; transition: transform .15s, border-color .15s; }
    .card:hover { transform: translateY(-3px); border-color: #facc15; }
    .card h3 { margin: 0 0 8px; color: #facc15; font-size: 17px; }
    .card p { margin: 0; font-size: 13px; }
    .cred { margin-top: 28px; background: #111827; border-left: 4px solid #10b981; padding: 14px 18px; border-radius: 10px; font-size: 14px; color: #cbd5e1; }
    code { background: #0f172a; padding: 2px 6px; border-radius: 4px; color: #38bdf8; }
  </style>
</head>
<body>
  <div class="wrap">
    <span class="badge">KOTA, RAJASTHAN • MONOLITHIC POC (3 SEPARATE APPS)</span>
    <h1>KotaBus — Live City Bus Tracker</h1>
    <p>Lightweight single-server Proof of Concept built with <strong>Node.js + Express + Socket.IO + Built-in SQLite</strong> powering three separate frontend apps tailored for Kota coaching students, bus drivers, and fleet operators.</p>
    <div class="grid">
      <a class="card" href="${hasBuiltMobile ? '/app/' : 'http://localhost:4200'}">
        <h3>📱 Student / Passenger App</h3>
        <p>Rapido/Uber-inspired Ionic + Angular commuter UI: live Kota map, dual-pin search, 1-change routing, stop timeline & arrival alerts.</p>
      </a>
      <a class="card" href="${hasBuiltDriver ? '/driver/' : 'http://localhost:4400'}">
        <h3>🚍 Separate Driver App</h3>
        <p>Dedicated high-contrast Ionic + Angular Captain App: 1-tap Start Trip, live GPS / indoor step stream, crowd & incident controls.</p>
      </a>
      <a class="card" href="${hasBuiltAdmin ? '/admin/' : 'http://localhost:4300'}">
        <h3>🖥️ Admin Command Center</h3>
        <p>Angular fleet radar, live bus simulator controls (1x/2x/5x), manual GPS overrides, buses/stops CRUD & complaints queue.</p>
      </a>
    </div>
    <div class="cred">
      <strong>Admin Command Center Login:</strong> Email <code>admin@kotabus.in</code> &nbsp;|&nbsp; Password <code>kota@2026</code> (Dispatcher: <code>ops@kotabus.in</code>)<br/>
      <strong>Student / User Login:</strong> Phone <code>9829111222</code> &nbsp;|&nbsp; Password <code>student123</code> (or any 10-digit phone with Demo OTP <code>123456</code>)<br/>
      <strong>Driver Captain Login:</strong> Phone <code>9829000101</code> &nbsp;|&nbsp; PIN <code>1234</code> (Rajesh Sharma — Bus 101)<br/>
      <strong>Health Check:</strong> <a href="/api/health" style="color:#38bdf8;">/api/health</a> &nbsp;•&nbsp; Illustrative Kota routes running with live GPS simulator.
    </div>
  </div>
</body>
</html>`);
});

// 3. Boot Live Kota Bus Simulator & Start Listening
simulator.init(io);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚌 Kota Live Bus Tracker POC Backend running on http://0.0.0.0:${PORT}`);
  console.log(`   SQLite DB : ${DB_PATH}`);
  console.log(`   Simulator : Active (${simulator.getStatus().activeSimulatedBuses} live Kota e-buses moving)\n`);
});
