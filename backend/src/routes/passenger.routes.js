const crypto = require('node:crypto');
const express = require('express');
const { queryAll, queryOne, runSql } = require('../db/database');
const {
  getRouteWithStops,
  buildLiveTripSnapshot,
  getAllActiveTripSnapshots,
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
      busType: t.busType,
      routeId: t.routeId,
      routeCode: t.routeCode,
      routeNameEn: t.routeNameEn,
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
        alerts,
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

  return router;
}

module.exports = { createPassengerRouter };
