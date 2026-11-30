const crypto = require('node:crypto');
const express = require('express');
const { queryAll, queryOne, runSql } = require('../db/database');
const { polylineMetrics, snapPointToPolyline } = require('../services/geo');
const {
  getRouteWithStops,
  buildLiveTripSnapshot,
  getAllActiveTripSnapshots,
  getFleetOverview,
  updateTripPosition,
  broadcastTripSnapshot,
} = require('../services/transit.engine');
const simulator = require('../services/simulator');

function createAdminRouter(io) {
  const router = express.Router();

  // Dashboard Summary + Live Kota Fleet
  router.get('/dashboard', (req, res) => {
    const totalBuses = queryOne('SELECT COUNT(*) AS cnt FROM buses')?.cnt || 0;
    const activeBusesReg = queryOne(`SELECT COUNT(*) AS cnt FROM buses WHERE status = 'ACTIVE'`)?.cnt || 0;
    const totalRoutes = queryOne(`SELECT COUNT(*) AS cnt FROM routes WHERE is_active = 1`)?.cnt || 0;
    const totalStops = queryOne('SELECT COUNT(*) AS cnt FROM stops')?.cnt || 0;
    const openComplaints = queryOne(`SELECT COUNT(*) AS cnt FROM complaints WHERE status IN ('OPEN', 'IN_REVIEW')`)?.cnt || 0;
    const activeAlerts = queryOne(`SELECT COUNT(*) AS cnt FROM service_alerts WHERE is_active = 1`)?.cnt || 0;
    const activeTrips = getAllActiveTripSnapshots();
    const fleet = getFleetOverview();

    res.json({
      success: true,
      data: {
        kpis: {
          totalBuses,
          activeBusesReg,
          activeTripsCount: activeTrips.length,
          delayedTripsCount: activeTrips.filter((t) => t.delayMinutes >= 4 || t.status === 'BREAKDOWN').length,
          totalRoutes,
          totalStops,
          openComplaints,
          activeAlerts,
        },
        simulator: simulator.getStatus(),
        activeTrips,
        fleetBuses: fleet.fleetBuses,
        fleetCounts: fleet.fleetCounts,
      },
    });
  });

  // Simulator Controls (POC Hero Feature!)
  router.post('/simulator', (req, res) => {
    const { action, running, speedMultiplier } = req.body || {};
    if (action === 'reset') {
      return res.json({ success: true, data: simulator.resetFleet() });
    }
    const status = simulator.setConfig({ running, speedMultiplier });
    res.json({ success: true, data: status });
  });

  // Manual Admin Override on an Active Trip (if GPS fails / breakdown / manual stop)
  router.post('/trips/:tripId/override', (req, res) => {
    const { stopId, delayMinutes, status, note } = req.body || {};
    const trip = queryOne('SELECT * FROM trips WHERE id = ?', [req.params.tripId]);
    if (!trip) return res.status(404).json({ success: false, error: 'Trip not found' });

    if (status === 'COMPLETED') {
      runSql(`UPDATE trips SET status = 'COMPLETED', ended_at = ?, manual_override_note = ? WHERE id = ?`, [
        new Date().toISOString(),
        note || 'Force ended by Admin',
        trip.id,
      ]);
      io.to('kota:radar').emit('radar:fleet_refresh', { reason: 'admin_force_end' });
      return res.json({ success: true, data: { ended: true } });
    }

    if (typeof delayMinutes === 'number') {
      runSql(`UPDATE trips SET delay_minutes = ? WHERE id = ?`, [delayMinutes, trip.id]);
    }
    if (status && ['IN_PROGRESS', 'BREAKDOWN', 'PAUSED'].includes(status)) {
      runSql(`UPDATE trips SET status = ? WHERE id = ?`, [status, trip.id]);
    }

    if (stopId) {
      const route = getRouteWithStops(trip.route_id);
      const stop = route?.stops.find((s) => s.id === stopId);
      if (stop) {
        const snap = updateTripPosition(
          trip.id,
          {
            lat: stop.lat,
            lng: stop.lng,
            speedKmh: 0,
            distanceAlongM: stop.distance_from_start_m,
            manualOverrideNote: note || `Manual Admin placement at ${stop.name_en}`,
          },
          io
        );
        return res.json({ success: true, data: snap });
      }
    } else if (note === '') {
      // Clear manual override to resume GPS / simulator
      runSql(`UPDATE trips SET manual_override_note = NULL WHERE id = ?`, [trip.id]);
    }

    const snap = buildLiveTripSnapshot(trip.id);
    broadcastTripSnapshot(io, snap);
    res.json({ success: true, data: snap });
  });

  // Buses CRUD
  router.get('/buses', (req, res) => {
    res.json({ success: true, data: queryAll('SELECT * FROM buses ORDER BY bus_number ASC') });
  });

  router.post('/buses', (req, res) => {
    const { busNumber, regNo, busType = 'Electric AC', capacity = 45, defaultRouteId = null } = req.body || {};
    if (!busNumber || !regNo) return res.status(400).json({ success: false, error: 'busNumber and regNo required' });
    const id = `bus_${crypto.randomBytes(4).toString('hex')}`;
    try {
      runSql(
        `INSERT INTO buses (id, bus_number, reg_no, bus_type, capacity, status, default_route_id) VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?)`,
        [id, busNumber, regNo.toUpperCase(), busType, Number(capacity), defaultRouteId]
      );
      res.status(201).json({ success: true, data: queryOne('SELECT * FROM buses WHERE id = ?', [id]) });
    } catch (err) {
      res.status(409).json({ success: false, error: 'Bus registration already exists' });
    }
  });

  router.patch('/buses/:id', (req, res) => {
    const { status, busType, capacity, fleetStatus, batteryPct, lastLocationLabel } = req.body || {};
    const existing = queryOne('SELECT * FROM buses WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ success: false, error: 'Bus not found' });
    const nextFleetStatus = fleetStatus && ['MOVING', 'IDLE', 'CHARGING', 'OFFLINE'].includes(fleetStatus)
      ? fleetStatus
      : existing.fleet_status;
    runSql(
      `UPDATE buses
       SET status = ?, bus_type = ?, capacity = ?, fleet_status = ?, battery_pct = ?, last_location_label = ?, last_updated_at = ?
       WHERE id = ?`,
      [
        status || existing.status,
        busType || existing.bus_type,
        capacity ? Number(capacity) : existing.capacity,
        nextFleetStatus,
        batteryPct !== undefined ? Number(batteryPct) : existing.battery_pct,
        lastLocationLabel || existing.last_location_label,
        new Date().toISOString(),
        req.params.id,
      ]
    );
    io.to('kota:radar').emit('radar:fleet_overview', getFleetOverview());
    res.json({ success: true, data: queryOne('SELECT * FROM buses WHERE id = ?', [req.params.id]) });
  });

  // Stops CRUD
  router.get('/stops', (req, res) => {
    res.json({ success: true, data: queryAll('SELECT * FROM stops ORDER BY name_en ASC') });
  });

  router.post('/stops', (req, res) => {
    const { nameEn, nameHi = '', area = 'Kota', aliases = '', lat, lng, isMajorHub = false } = req.body || {};
    if (!nameEn || lat === undefined || lng === undefined) {
      return res.status(400).json({ success: false, error: 'nameEn, lat, lng required' });
    }
    const id = `stp_${crypto.randomBytes(4).toString('hex')}`;
    const code = `KT-${nameEn.slice(0, 3).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
    runSql(
      `INSERT INTO stops (id, code, name_en, name_hi, aliases, area, lat, lng, is_major_hub) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, code, nameEn, nameHi || nameEn, aliases, area, Number(lat), Number(lng), isMajorHub ? 1 : 0]
    );
    res.status(201).json({ success: true, data: queryOne('SELECT * FROM stops WHERE id = ?', [id]) });
  });

  // Routes CRUD
  router.get('/routes', (req, res) => {
    const routes = queryAll('SELECT * FROM routes ORDER BY bus_number ASC, direction DESC');
    const detailed = routes.map((r) => getRouteWithStops(r.id));
    res.json({ success: true, data: detailed });
  });

  router.post('/routes', (req, res) => {
    const { busNumber, direction = 'UP', nameEn, nameHi = '', stopIds = [], color = '#0284c7', avgDurationMin = 25, frequencyMin = 15 } = req.body || {};
    if (!busNumber || !nameEn || !Array.isArray(stopIds) || stopIds.length < 2) {
      return res.status(400).json({ success: false, error: 'busNumber, nameEn and at least 2 stopIds are required' });
    }
    const stops = stopIds.map((sid) => queryOne('SELECT * FROM stops WHERE id = ?', [sid])).filter(Boolean);
    if (stops.length < 2) return res.status(400).json({ success: false, error: 'Valid stops not found' });

    const polyline = stops.map((s) => [s.lat, s.lng]);
    const { totalDistanceM } = polylineMetrics(polyline);
    const id = `rt_${crypto.randomBytes(4).toString('hex')}`;
    const code = `${busNumber}-${direction}-${Math.floor(10 + Math.random() * 89)}`;

    runSql(
      `INSERT INTO routes (id, code, bus_number, direction, name_en, name_hi, origin_stop_id, dest_stop_id, avg_duration_min, frequency_min, color, polyline_json, total_distance_m)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, code, busNumber, direction, nameEn, nameHi || nameEn,
        stops[0].id, stops[stops.length - 1].id, Number(avgDurationMin), Number(frequencyMin),
        color, JSON.stringify(polyline), totalDistanceM,
      ]
    );

    stops.forEach((s, idx) => {
      const snapped = snapPointToPolyline(s.lat, s.lng, polyline);
      const offsetMin = Math.round((idx / Math.max(1, stops.length - 1)) * Number(avgDurationMin));
      runSql(
        `INSERT INTO route_stops (route_id, stop_id, stop_sequence, distance_from_start_m, expected_offset_min) VALUES (?, ?, ?, ?, ?)`,
        [id, s.id, idx + 1, snapped.distanceAlongM, offsetMin]
      );
    });

    res.status(201).json({ success: true, data: getRouteWithStops(id) });
  });

  // Drivers List
  router.get('/drivers', (req, res) => {
    const drivers = queryAll(
      `SELECT d.*, b.bus_number, b.reg_no FROM drivers d LEFT JOIN buses b ON b.id = d.assigned_bus_id`
    );
    res.json({ success: true, data: drivers });
  });

  // Registered Commuter / Student Users List
  router.get('/users', (req, res) => {
    const users = queryAll(
      `SELECT id, name, phone, email, role, coaching_or_area AS area, created_at, last_login_at
       FROM users ORDER BY created_at DESC`
    );
    res.json({ success: true, data: users });
  });

  // Service Alerts Broadcast
  router.get('/service-alerts', (req, res) => {
    res.json({ success: true, data: queryAll('SELECT * FROM service_alerts ORDER BY created_at DESC') });
  });

  router.post('/service-alerts', (req, res) => {
    const { scope = 'CITY', routeId = null, severity = 'WARNING', titleEn, titleHi = '', messageEn, messageHi = '' } = req.body || {};
    if (!titleEn || !messageEn) return res.status(400).json({ success: false, error: 'titleEn and messageEn required' });
    const id = `alrt_${crypto.randomBytes(4).toString('hex')}`;
    runSql(
      `INSERT INTO service_alerts (id, scope, route_id, severity, title_en, title_hi, message_en, message_hi, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [id, scope, routeId, severity, titleEn, titleHi || titleEn, messageEn, messageHi || messageEn, new Date().toISOString()]
    );
    const created = queryOne('SELECT * FROM service_alerts WHERE id = ?', [id]);
    io.emit('service:alert', created);
    res.status(201).json({ success: true, data: created });
  });

  router.patch('/service-alerts/:id/toggle', (req, res) => {
    const existing = queryOne('SELECT * FROM service_alerts WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ success: false, error: 'Alert not found' });
    const nextState = existing.is_active ? 0 : 1;
    runSql('UPDATE service_alerts SET is_active = ? WHERE id = ?', [nextState, req.params.id]);
    res.json({ success: true, data: queryOne('SELECT * FROM service_alerts WHERE id = ?', [req.params.id]) });
  });

  // Complaints Queue & Resolution
  router.get('/complaints', (req, res) => {
    res.json({ success: true, data: queryAll('SELECT * FROM complaints ORDER BY created_at DESC') });
  });

  router.patch('/complaints/:id', (req, res) => {
    const { status, resolutionNote = '' } = req.body || {};
    const existing = queryOne('SELECT * FROM complaints WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ success: false, error: 'Complaint not found' });
    runSql('UPDATE complaints SET status = ?, resolution_note = ? WHERE id = ?', [
      status || existing.status,
      resolutionNote,
      req.params.id,
    ]);
    res.json({ success: true, data: queryOne('SELECT * FROM complaints WHERE id = ?', [req.params.id]) });
  });

  return router;
}

module.exports = { createAdminRouter };
