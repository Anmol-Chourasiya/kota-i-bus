const assert = require('node:assert/strict');
const crypto = require('node:crypto');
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
    assert.ok(Array.isArray(home.data.fleetBuses) && home.data.fleetBuses.length >= 5, 'Expected fleetBuses in /home');

    // 2b. New Fleet Telemetry, Timetable, Notifications & Journey Feedback APIs
    const fleet = await fetch(`${BASE}/api/passenger/fleet`).then((r) => r.json());
    assert.equal(fleet.success, true);
    assert.ok(fleet.data.fleetBuses.length >= 5, 'Expected live fleet telemetry buses');
    assert.ok(fleet.data.fleetCounts && typeof fleet.data.fleetCounts.total === 'number');

    const timetable = await fetch(`${BASE}/api/passenger/routes/rt_101_up/timetable`).then((r) => r.json());
    assert.equal(timetable.success, true);
    assert.ok(timetable.data.stopTimetable?.length >= 4, 'Expected stop-wise timetable schedule');
    assert.ok(timetable.data.departures?.length >= 10, 'Expected daily departures schedule');

    const notifs = await fetch(`${BASE}/api/passenger/notifications?clientId=kota_guest`).then((r) => r.json());
    assert.equal(notifs.success, true);
    assert.ok(Array.isArray(notifs.data), 'Expected unified notifications array');

    const complaints = await fetch(`${BASE}/api/passenger/complaints`).then((r) => r.json());
    assert.equal(complaints.success, true);
    assert.ok(Array.isArray(complaints.data));

    const jfb = await fetch(`${BASE}/api/passenger/feedback/journey`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        clientId: 'kota_guest',
        busNumber: '101',
        routeId: 'rt_101_up',
        boardingStopName: 'Talwandi Circle',
        destinationStopName: 'Kota Railway Station',
        durationMin: 24,
        rating: 5,
        tags: ['On Time', 'Clean AC'],
        comment: 'Smooth electric bus ride!',
      }),
    }).then((r) => r.json());
    assert.equal(jfb.success, true);
    assert.equal(jfb.data.rating, 5);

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

    // 5. User / Student Auth APIs (OTP + Password + Register + /me)
    const otpReq = await fetch(`${BASE}/api/auth/otp/request`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ phone: '9829111222' }),
    }).then((r) => r.json());
    assert.equal(otpReq.success, true);
    assert.equal(otpReq.data.demoOtp, '123456');

    const otpVerify = await fetch(`${BASE}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ phone: '9829111222', otp: '123456' }),
    }).then((r) => r.json());
    assert.equal(otpVerify.success, true);
    assert.ok(otpVerify.data.token, 'Expected user Bearer token from OTP verify');

    const pwdLogin = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: 'student@kotabus.in', password: 'student123' }),
    }).then((r) => r.json());
    assert.equal(pwdLogin.success, true);
    assert.ok(pwdLogin.data.token, 'Expected user Bearer token from password login');

    const meRes = await fetch(`${BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${pwdLogin.data.token}` },
    }).then((r) => r.json());
    assert.equal(meRes.success, true);
    assert.equal(meRes.data.user.phone, '9829111222');

    // 6. Protected Admin Auth, Dashboard, Registered Users & Live OTA Hot Update Engine
    const unauthAdm = await fetch(`${BASE}/api/admin/dashboard`);
    assert.equal(unauthAdm.status, 401, 'Admin dashboard must reject unauthenticated requests with 401');

    const unauthOtaList = await fetch(`${BASE}/api/ota/releases`);
    assert.equal(unauthOtaList.status, 401, 'OTA release listing must reject unauthenticated requests with 401');

    const admLogin = await fetch(`${BASE}/api/auth/admin/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@kotabus.in', password: 'kota@2026' }),
    }).then((r) => r.json());
    assert.equal(admLogin.success, true);
    const adminToken = admLogin.data.token;
    assert.ok(adminToken, 'Expected admin Bearer token');

    const admMe = await fetch(`${BASE}/api/auth/admin/me`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    assert.equal(admMe.success, true);
    assert.equal(admMe.data.admin.role, 'SUPER_ADMIN');

    const adm = await fetch(`${BASE}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    assert.equal(adm.success, true);
    assert.ok(adm.data.kpis.totalStops >= 15);

    const admUsers = await fetch(`${BASE}/api/admin/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    assert.equal(admUsers.success, true);
    assert.ok(admUsers.data.length >= 1, 'Expected at least 1 registered Kota student user');

    const otaList = await fetch(`${BASE}/api/ota/releases`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    assert.equal(otaList.success, true);

    const otaCheck = await fetch(`${BASE}/api/ota/check?app=passenger&version=1.0.0&buildHash=old-apk-hash`).then((r) => r.json());
    assert.equal(otaCheck.success, true);
    assert.equal(otaCheck.data.updateAvailable, true);
    assert.equal(otaCheck.data.autoApply, true);
    assert.ok(otaCheck.data.buildHash && otaCheck.data.buildHash !== 'initial-1.0.0', 'Expected auto-registered deterministic buildHash from manifest');
    assert.ok(otaCheck.data.bundleUrl, 'Expected packed OTA bundleUrl for Capacitor native updates');

    // Matching current buildHash must report up-to-date (no infinite reload loops!)
    const otaSame = await fetch(
      `${BASE}/api/ota/check?app=passenger&version=1.0.0&buildHash=${encodeURIComponent(otaCheck.data.buildHash)}`
    ).then((r) => r.json());
    assert.equal(otaSame.data.updateAvailable, false, 'Matching buildHash must NOT trigger redundant update');

    const bundleRes = await fetch(otaCheck.data.bundleUrl);
    assert.equal(bundleRes.status, 200, 'Expected passenger OTA zip bundle to download with HTTP 200');
    const zipBytes = Buffer.from(await bundleRes.arrayBuffer());
    assert.ok(zipBytes.length > 50_000, 'Expected non-empty passenger OTA zip bundle');
    assert.match(otaCheck.data.checksum || '', /^[a-f0-9]{64}$/, 'Expected 64-char SHA-256 checksum for @capgo/capacitor-updater');
    assert.equal(
      crypto.createHash('sha256').update(zipBytes).digest('hex'),
      otaCheck.data.checksum,
      'Passenger ZIP SHA-256 must match /api/ota/check checksum exactly'
    );

    const drvOta = await fetch(`${BASE}/api/ota/check?app=driver&version=1.0.0&buildHash=old-driver-hash`).then((r) => r.json());
    assert.equal(drvOta.success, true);
    assert.equal(drvOta.data.updateAvailable, true);
    assert.equal(drvOta.data.autoApply, true);
    const drvZip = await fetch(drvOta.data.bundleUrl);
    assert.equal(drvZip.status, 200, 'Expected driver OTA zip bundle to download with HTTP 200');
    const drvZipBytes = Buffer.from(await drvZip.arrayBuffer());
    assert.equal(
      crypto.createHash('sha256').update(drvZipBytes).digest('hex'),
      drvOta.data.checksum,
      'Driver ZIP SHA-256 must match /api/ota/check checksum exactly'
    );

    console.log('\n✅ ALL KOTA POC E2E CHECKS PASSED!');
    console.log('   - Launcher (/), Passenger App (/app/), Separate Driver App (/driver/), Admin Portal (/admin/): HTTP 200');
    console.log(`   - Nearby Stops: ${home.data.nearbyStops.length} | Live Buses: ${home.data.activeBusCount}`);
    console.log(`   - Direct Route (Talwandi->Station): Bus ${direct.data.direct[0].busNumber}`);
    console.log(`   - 1-Transfer Interchange (Coral Park->Landmark): via ${inter.data.interchanges[0].transferStop.name_en}`);
    console.log('   - Student Auth (OTP Request/Verify + Password Login + /api/auth/me): PASSED');
    console.log('   - Driver Trip Lifecycle (Login -> Start -> Step GPS -> Occupancy -> End): PASSED');
    console.log(`   - Admin Auth Guard (401 unauth -> Login -> Dashboard + ${admUsers.data.length} Registered User(s) + OTA): PASSED`);
    console.log(`   - Zero-Touch Automatic OTA (Passenger ${otaCheck.data.buildHash} + Driver ${drvOta.data.buildHash}): PASSED\n`);
  } finally {
    srv.kill();
  }
}

run().catch((err) => {
  console.error('❌ E2E FAILED:', err);
  process.exit(1);
});
