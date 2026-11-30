const crypto = require('node:crypto');
const express = require('express');
const { queryAll, queryOne, runSql } = require('../db/database');
const {
  getRouteWithStops,
  buildLiveTripSnapshot,
  getAllActiveTripSnapshots,
  getFleetOverview,
  buildRouteTimetable,
  planJourney,
  getNearbyStopsWithArrivals,
} = require('../services/transit.engine');

function createPassengerRouter(io) {
  const router = express.Router();

  // Home BFF — single lightweight call for Kota Passenger Home Screen
  router.get('/home', (req, res) => {
    const lat = parseFloat(req.query.lat) || 25.1536; // Default: Talwandi / Allen Sangyan, Kota
    const lng = parseFloat(req.query.lng) || 75.8475;
    const nearbyStops = getNearbyStopsWithArrivals(lat, lng, 4500);
    const activeBuses = getAllActiveTripSnapshots().map((t) => ({
      tripId: t.tripId,
      busId: t.busId,
      busNumber: t.busNumber,
      regNo: t.regNo,
      busType: t.busType,
      batteryPct: t.batteryPct,
      vehicleState: t.vehicleState,
      routeId: t.routeId,
      routeCode: t.routeCode,
      routeNameEn: t.routeNameEn,
      routeNameHi: t.routeNameHi,
      routeColor: t.routeColor,
      lat: t.lat,
      lng: t.lng,
      bearing: t.bearing,
      speedKmh: t.speedKmh,
      freshness: t.freshness,
      occupancy: t.occupancy,
      delayMinutes: t.delayMinutes,
      busStatusLabel: t.busStatusLabel,
      nextStop: t.nextStop,
      currentLocationLabel: t.currentLocationLabel,
    }));
    const fleet = getFleetOverview();
    const alerts = queryAll(`SELECT * FROM service_alerts WHERE is_active = 1 ORDER BY created_at DESC LIMIT 5`);

    res.json({
      success: true,
      data: {
        city: 'Kota, Rajasthan',
        pocNotice: 'Illustrative Kota Electric Bus Routes & Live Simulation Data (POC)',
        userCenter: { lat, lng },
        nearbyStops,
        activeBuses,
        activeBusCount: activeBuses.length,
        fleetBuses: fleet.fleetBuses,
        fleetCounts: fleet.fleetCounts,
        alerts,
      },
    });
  });

  // All Kota Fleet Live Telemetry (Moving / Idle / Charging / Offline)
  router.get('/fleet', (req, res) => {
    const stateFilter = (req.query.state || '').trim().toUpperCase();
    const overview = getFleetOverview();
    const fleetBuses =
      stateFilter && ['MOVING', 'IDLE', 'CHARGING', 'OFFLINE'].includes(stateFilter)
        ? overview.fleetBuses.filter((b) => b.vehicleState === stateFilter)
        : overview.fleetBuses;
    res.json({
      success: true,
      data: {
        fleetBuses,
        fleetCounts: overview.fleetCounts,
        updatedAt: overview.updatedAt,
      },
    });
  });

  // All Kota stops (for dropdowns & autocomplete)
  router.get('/stops', (req, res) => {
    const q = (req.query.q || '').trim().toLowerCase();
    let stops = queryAll('SELECT * FROM stops ORDER BY is_major_hub DESC, name_en ASC');
    if (q) {
      stops = stops.filter(
        (s) =>
          s.name_en.toLowerCase().includes(q) ||
          s.name_hi.toLowerCase().includes(q) ||
          s.aliases.toLowerCase().includes(q) ||
          s.area.toLowerCase().includes(q)
      );
    }
    res.json({ success: true, data: stops });
  });

  // Nearby stops with live arrivals
  router.get('/stops/nearby', (req, res) => {
    const lat = parseFloat(req.query.lat) || 25.1536;
    const lng = parseFloat(req.query.lng) || 75.8475;
    const radius = parseInt(req.query.radius, 10) || 4000;
    res.json({ success: true, data: getNearbyStopsWithArrivals(lat, lng, radius) });
  });

  // Stop departure board
  router.get('/stops/:stopId/board', (req, res) => {
    const stop = queryOne('SELECT * FROM stops WHERE id = ?', [req.params.stopId]);
    if (!stop) return res.status(404).json({ success: false, error: 'Stop not found' });

    const servingRoutes = queryAll(
      `SELECT r.id, r.code, r.bus_number, r.name_en, r.name_hi, r.color, r.frequency_min, r.first_bus, r.last_bus
       FROM route_stops rs JOIN routes r ON r.id = rs.route_id
       WHERE rs.stop_id = ? AND r.is_active = 1`,
      [stop.id]
    );

    const liveArrivals = getAllActiveTripSnapshots()
      .map((t) => {
        const entry = t.timeline.find((x) => x.stopId === stop.id);
        if (!entry || entry.status === 'DEPARTED') return null;
        return {
          tripId: t.tripId,
          busNumber: t.busNumber,
          busType: t.busType,
          routeId: t.routeId,
          routeNameEn: t.routeNameEn,
          routeColor: t.routeColor,
          etaMinutes: entry.status === 'AT_STOP' ? 0 : entry.etaMinutes,
          expectedArrivalIso: entry.expectedArrivalIso,
          status: entry.status,
          freshness: t.freshness,
          occupancy: t.occupancy,
          delayMinutes: t.delayMinutes,
          currentLocationLabel: t.currentLocationLabel,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.etaMinutes - b.etaMinutes);

    res.json({ success: true, data: { stop, servingRoutes, liveArrivals } });
  });

  // List all Kota routes
  router.get('/routes', (req, res) => {
    const routes = queryAll('SELECT * FROM routes WHERE is_active = 1 ORDER BY bus_number ASC, direction DESC');
    const activeTrips = getAllActiveTripSnapshots();
    const enriched = routes.map((r) => ({
      ...r,
      polyline: JSON.parse(r.polyline_json),
      activeTrips: activeTrips
        .filter((t) => t.routeId === r.id)
        .map((t) => ({
          tripId: t.tripId,
          busNumber: t.busNumber,
          freshness: t.freshness,
          nextStop: t.nextStop,
          occupancy: t.occupancy,
        })),
    }));
    res.json({ success: true, data: enriched });
  });

  // Route details + active trips on route
  router.get('/routes/:routeId', (req, res) => {
    const route = getRouteWithStops(req.params.routeId);
    if (!route) return res.status(404).json({ success: false, error: 'Route not found' });
    const activeTrips = getAllActiveTripSnapshots().filter((t) => t.routeId === route.id);
    res.json({ success: true, data: { route, activeTrips } });
  });

  // Route Bus Timetable / Stop-wise Schedule (useful when live bus unavailable)
  router.get('/routes/:routeId/timetable', (req, res) => {
    const tt = buildRouteTimetable(req.params.routeId);
    if (!tt) return res.status(404).json({ success: false, error: 'Route not found' });
    res.json({ success: true, data: tt });
  });

  // From -> To Search (Direct + 1-Transfer Interchange)
  router.post('/plan', (req, res) => {
    const { fromStopId, toStopId } = req.body || {};
    if (!fromStopId || !toStopId) {
      return res.status(400).json({ success: false, error: 'fromStopId and toStopId are required' });
    }
    if (fromStopId === toStopId) {
      return res.status(400).json({ success: false, error: 'Origin and destination stops must differ' });
    }
    const plan = planJourney(fromStopId, toStopId);
    res.json({ success: true, data: plan });
  });

  // Live Trip Details & Complete Stop Timeline
  router.get('/trips/:tripId/live', (req, res) => {
    const snap = buildLiveTripSnapshot(req.params.tripId);
    if (!snap) return res.status(404).json({ success: false, error: 'Trip not found' });
    const siblingBuses = getAllActiveTripSnapshots()
      .filter((t) => t.routeId === snap.routeId)
      .map((t) => ({
        tripId: t.tripId,
        busNumber: t.busNumber,
        regNo: t.regNo,
        nextStopName: t.nextStop?.nameEn || '',
        nextStopEtaMin: t.nextStop?.etaMinutes ?? 0,
        freshness: t.freshness,
      }));
    res.json({ success: true, data: { ...snap, siblingBuses } });
  });

  // Favorites (client-scoped for frictionless Guest POC)
  router.get('/favorites', (req, res) => {
    const clientId = req.query.clientId || 'kota_guest';
    const items = queryAll('SELECT * FROM favorites WHERE client_id = ? ORDER BY created_at DESC', [clientId]);
    res.json({ success: true, data: items });
  });

  router.post('/favorites', (req, res) => {
    const { clientId = 'kota_guest', favType, refId, label } = req.body || {};
    if (!favType || !refId || !label) {
      return res.status(400).json({ success: false, error: 'favType, refId, and label are required' });
    }
    const existing = queryOne(
      'SELECT * FROM favorites WHERE client_id = ? AND fav_type = ? AND ref_id = ?',
      [clientId, favType, refId]
    );
    if (existing) return res.json({ success: true, data: existing });

    const id = `fav_${crypto.randomBytes(4).toString('hex')}`;
    runSql(
      'INSERT INTO favorites (id, client_id, fav_type, ref_id, label, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, clientId, favType, refId, label, new Date().toISOString()]
    );
    res.status(201).json({ success: true, data: queryOne('SELECT * FROM favorites WHERE id = ?', [id]) });
  });

  router.delete('/favorites/:id', (req, res) => {
    runSql('DELETE FROM favorites WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  });

  // Arrival Alerts ("Notify when bus is X min away")
  router.get('/alerts/arrival', (req, res) => {
    const clientId = req.query.clientId || 'kota_guest';
    const alerts = queryAll(
      `SELECT a.*, s.name_en AS stop_name, r.bus_number, r.name_en AS route_name
       FROM arrival_alerts a
       JOIN stops s ON s.id = a.stop_id
       JOIN routes r ON r.id = a.route_id
       WHERE a.client_id = ?
       ORDER BY a.created_at DESC`,
      [clientId]
    );
    res.json({ success: true, data: alerts });
  });

  router.post('/alerts/arrival', (req, res) => {
    const { clientId = 'kota_guest', tripId = null, routeId, stopId, leadMinutes = 10 } = req.body || {};
    if (!routeId || !stopId) {
      return res.status(400).json({ success: false, error: 'routeId and stopId are required' });
    }
    const id = `aa_${crypto.randomBytes(4).toString('hex')}`;
    runSql(
      `INSERT INTO arrival_alerts (id, client_id, trip_id, route_id, stop_id, lead_minutes, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'ARMED', ?)`,
      [id, clientId, tripId, routeId, stopId, Number(leadMinutes), new Date().toISOString()]
    );
    res.status(201).json({ success: true, data: queryOne('SELECT * FROM arrival_alerts WHERE id = ?', [id]) });
  });

  router.delete('/alerts/arrival/:id', (req, res) => {
    runSql('DELETE FROM arrival_alerts WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  });

  // Complaints / Feedback
  router.post('/complaints', (req, res) => {
    const { busId = null, busNumber = '', routeId = null, category = 'OTHER', description, passengerName = 'Kota Commuter' } = req.body || {};
    if (!description || !description.trim()) {
      return res.status(400).json({ success: false, error: 'Complaint description is required' });
    }

    let busLat = null;
    let busLng = null;
    if (busId) {
      const liveTrip = queryOne(`SELECT current_lat, current_lng FROM trips WHERE bus_id = ? AND status = 'IN_PROGRESS'`, [busId]);
      if (liveTrip) {
        busLat = liveTrip.current_lat;
        busLng = liveTrip.current_lng;
      }
    }

    const id = `cmp_${crypto.randomBytes(4).toString('hex')}`;
    const ticketNo = `KBT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    runSql(
      `INSERT INTO complaints (id, ticket_no, bus_id, bus_number, route_id, category, description, passenger_name, bus_lat, bus_lng, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)`,
      [id, ticketNo, busId, busNumber, routeId, category, description.trim(), passengerName, busLat, busLng, new Date().toISOString()]
    );
    const created = queryOne('SELECT * FROM complaints WHERE id = ?', [id]);
    io.to('kota:admin').emit('admin:complaint_new', created);
    res.status(201).json({ success: true, data: created });
  });

  // Active Service Alerts
  router.get('/service-alerts', (req, res) => {
    const alerts = queryAll(`SELECT * FROM service_alerts WHERE is_active = 1 ORDER BY created_at DESC`);
    res.json({ success: true, data: alerts });
  });

  // Unified Notifications Feed (Service Announcements, Diversions, Delays + Client Arrival Alerts)
  router.get('/notifications', (req, res) => {
    const clientId = req.query.clientId || 'kota_guest';
    const serviceAlerts = queryAll(`SELECT * FROM service_alerts WHERE is_active = 1 ORDER BY created_at DESC`);
    const arrivalAlerts = queryAll(
      `SELECT a.*, s.name_en AS stop_name, s.name_hi AS stop_name_hi, r.bus_number, r.name_en AS route_name
       FROM arrival_alerts a
       JOIN stops s ON s.id = a.stop_id
       JOIN routes r ON r.id = a.route_id
       WHERE a.client_id = ?
       ORDER BY a.created_at DESC`,
      [clientId]
    );
    const delayedTrips = getAllActiveTripSnapshots().filter((t) => t.delayMinutes >= 4 || t.status === 'BREAKDOWN');

    const items = [];

    for (const dt of delayedTrips) {
      items.push({
        id: `delay_${dt.tripId}`,
        category: 'DELAY',
        severity: dt.status === 'BREAKDOWN' ? 'CRITICAL' : 'WARNING',
        titleEn: `Bus ${dt.busNumber} — ${dt.busStatusLabel}`,
        titleHi: `बस ${dt.busNumber} — ${dt.delayMinutes} मिनट देरी`,
        messageEn: `${dt.routeNameEn} near ${dt.currentLocationLabel}. Expect minor delay.`,
        messageHi: `${dt.routeNameHi || dt.routeNameEn} • ${dt.currentLocationLabel} के पास।`,
        tripId: dt.tripId,
        routeId: dt.routeId,
        createdAt: dt.lastPingAt || new Date().toISOString(),
      });
    }

    for (const a of arrivalAlerts) {
      items.push({
        id: `arr_${a.id}`,
        category: 'ARRIVAL',
        severity: a.status === 'TRIGGERED' ? 'INFO' : 'INFO',
        titleEn:
          a.status === 'TRIGGERED'
            ? `Bus ${a.bus_number} Arriving Soon at ${a.stop_name}`
            : `Arrival Alert Armed — Bus ${a.bus_number}`,
        titleHi:
          a.status === 'TRIGGERED'
            ? `बस ${a.bus_number} जल्द ही ${a.stop_name_hi || a.stop_name} पहुंच रही है`
            : `आगमन अलर्ट सक्रिय — बस ${a.bus_number}`,
        messageEn: `Notify ${a.lead_minutes} min before arrival at ${a.stop_name} (${a.route_name}). Status: ${a.status}.`,
        messageHi: `${a.stop_name_hi || a.stop_name} से ${a.lead_minutes} मिनट पहले सूचना। स्थिति: ${a.status}।`,
        tripId: a.trip_id,
        routeId: a.route_id,
        createdAt: a.triggered_at || a.created_at,
      });
    }

    for (const s of serviceAlerts) {
      const lower = `${s.title_en} ${s.message_en}`.toLowerCase();
      const category = lower.includes('divert') || lower.includes('diversion')
        ? 'DIVERSION'
        : lower.includes('delay') || lower.includes('traffic')
        ? 'DELAY'
        : 'SERVICE';
      items.push({
        id: s.id,
        category,
        severity: s.severity,
        titleEn: s.title_en,
        titleHi: s.title_hi || s.title_en,
        messageEn: s.message_en,
        messageHi: s.message_hi || s.message_en,
        tripId: null,
        routeId: s.route_id,
        createdAt: s.created_at,
      });
    }

    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ success: true, data: items });
  });

  // Recent passenger complaints (for Help & Feedback ticket tracking)
  router.get('/complaints', (req, res) => {
    const rows = queryAll(`SELECT * FROM complaints ORDER BY created_at DESC LIMIT 12`);
    res.json({ success: true, data: rows });
  });

  // Journey Completed rating & feedback submission
  router.post('/feedback/journey', (req, res) => {
    const {
      clientId = 'kota_guest',
      tripId = null,
      busNumber = '',
      routeId = null,
      boardingStopName = '',
      destinationStopName = '',
      durationMin = 0,
      rating,
      tags = [],
      comment = '',
    } = req.body || {};

    const numRating = Number(rating);
    if (!numRating || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, error: 'Rating between 1 and 5 is required' });
    }

    const id = `jfb_${crypto.randomBytes(4).toString('hex')}`;
    const tagStr = Array.isArray(tags) ? tags.join(',') : String(tags || '');
    runSql(
      `INSERT INTO journey_feedback (id, client_id, trip_id, bus_number, route_id, boarding_stop_name, destination_stop_name, duration_min, rating, tags, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        clientId,
        tripId,
        busNumber,
        routeId,
        boardingStopName,
        destinationStopName,
        Number(durationMin) || 0,
        numRating,
        tagStr,
        String(comment || '').trim(),
        new Date().toISOString(),
      ]
    );
    res.status(201).json({ success: true, data: queryOne('SELECT * FROM journey_feedback WHERE id = ?', [id]) });
  });

  return router;
}

module.exports = { createPassengerRouter };
