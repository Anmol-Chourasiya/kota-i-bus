const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

const PORT = 3099;
const BASE = `http://127.0.0.1:${PORT}`;

async function run() {
  const srv = spawn('node', ['--no-warnings', path.join(__dirname, '..', 'src', 'index.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'pipe',
  });

  srv.stderr.on('data', (d) => process.stderr.write(d));

  // Wait until Express server is ready (up to 10s)
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }

  try {
    // 1. Static Single-Server Monolith Checks (All 3 Separate Apps!)
    const rootHtml = await fetch(`${BASE}/`).then((r) => { assert.equal(r.status, 200); return r.text(); });
    assert.ok(rootHtml.includes('/app/') && rootHtml.includes('/driver/') && rootHtml.includes('/admin/'), 'Launcher must link built /app/, /driver/, and /admin/');

    const appHtml = await fetch(`${BASE}/app/`).then((r) => { assert.equal(r.status, 200); return r.text(); });
    assert.ok(appHtml.includes('Kota Live Bus Tracker'), 'Built Ionic Passenger App must load at /app/');

    const cfg = await fetch(`${BASE}/api/config`).then((r) => r.json());
    assert.equal(cfg.success, true);
    assert.ok(['google', 'fallback'].includes(cfg.data.mapProvider));

    const driverHtml = await fetch(`${BASE}/driver/`).then((r) => { assert.equal(r.status, 200); return r.text(); });
    assert.ok(driverHtml.includes('KotaBus Driver'), 'Built Ionic Driver App must load at /driver/');

    const adminHtml = await fetch(`${BASE}/admin/`).then((r) => { assert.equal(r.status, 200); return r.text(); });
    assert.ok(adminHtml.includes('Admin Command Center'), 'Built Angular Admin Portal must load at /admin/');

    // 2. Health & Passenger APIs
    const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
    assert.equal(health.status, 'ok');
    assert.ok(health.simulator.activeSimulatedBuses >= 4);

    const home = await fetch(`${BASE}/api/passenger/home`).then((r) => r.json());
    assert.equal(home.success, true);
    assert.ok(home.data.nearbyStops.length >= 5);
    assert.ok(home.data.activeBusCount >= 4);

    // 3. Journey Planner (Direct + Interchange)
    const direct = await fetch(`${BASE}/api/passenger/plan`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fromStopId: 'stp_talwandi', toStopId: 'stp_railway_stn' }),
    }).then((r) => r.json());
    assert.ok(direct.data.direct.length >= 1, 'Expected direct Talwandi -> Railway Station route');

    const inter = await fetch(`${BASE}/api/passenger/plan`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fromStopId: 'stp_coral_park', toStopId: 'stp_landmark_city' }),
    }).then((r) => r.json());
    assert.ok(inter.data.interchanges.length >= 1, 'Expected 1-transfer interchange Coral Park -> Landmark City');

    // 4. Driver Login -> Start Trip -> Step Simulate -> Occupancy -> End Trip
    const drv = await fetch(`${BASE}/api/driver/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ phone: '9829000101', pin: '1234' }),
    }).then((r) => r.json());
    assert.equal(drv.success, true);

    const started = await fetch(`${BASE}/api/driver/trips/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ busId: 'bus_105b', routeId: 'rt_105_down', driverId: drv.data.driver.id }),
    }).then((r) => r.json());
    assert.equal(started.success, true);
    const tripId = started.data.tripId;

    const stepped = await fetch(`${BASE}/api/driver/trips/${tripId}/step-simulate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ stepMeters: 400 }),
    }).then((r) => r.json());
    assert.ok(stepped.data.distanceAlongM >= 350);

    const occ = await fetch(`${BASE}/api/driver/trips/${tripId}/occupancy`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ occupancy: 'HIGH' }),
    }).then((r) => r.json());
    assert.equal(occ.data.occupancy, 'HIGH');

    await fetch(`${BASE}/api/driver/trips/${tripId}/end`, { method: 'POST' });

    // 5. Admin Dashboard, Simulator & Live OTA Hot Update Engine
    const adm = await fetch(`${BASE}/api/admin/dashboard`).then((r) => r.json());
    assert.equal(adm.success, true);
    assert.ok(adm.data.kpis.totalStops >= 15);

    const otaCheck = await fetch(`${BASE}/api/ota/check?app=passenger&version=0.9.0`).then((r) => r.json());
    assert.equal(otaCheck.success, true);
    assert.equal(otaCheck.data.updateAvailable, true);
    assert.ok(otaCheck.data.bundleUrl, 'Expected packed OTA bundleUrl for Capacitor native updates');

    const bundleRes = await fetch(otaCheck.data.bundleUrl);
    assert.equal(bundleRes.status, 200, 'Expected OTA zip bundle to download with HTTP 200');

    console.log('\n✅ ALL KOTA POC E2E CHECKS PASSED!');
    console.log('   - Launcher (/), Passenger App (/app/), Separate Driver App (/driver/), Admin Portal (/admin/): HTTP 200');
    console.log(`   - Nearby Stops: ${home.data.nearbyStops.length} | Live Buses: ${home.data.activeBusCount}`);
    console.log(`   - Direct Route (Talwandi->Station): Bus ${direct.data.direct[0].busNumber}`);
    console.log(`   - 1-Transfer Interchange (Coral Park->Landmark): via ${inter.data.interchanges[0].transferStop.name_en}`);
    console.log('   - Driver Trip Lifecycle (Login -> Start -> Step GPS -> Occupancy -> End): PASSED');
    console.log(`   - Live OTA Hot Update Check & Bundle ZIP (${otaCheck.data.latestVersion}): PASSED`);
    console.log('   - Admin Command Center KPIs & Simulator: PASSED\n');
  } finally {
    srv.kill();
  }
}

run().catch((err) => {
  console.error('❌ E2E FAILED:', err);
  process.exit(1);
});
