const express = require('express');
const { queryAll, queryOne, runSql } = require('../db/database');
const { interpolateAlongPolyline } = require('../services/geo');
const {
  getRouteWithStops,
  buildLiveTripSnapshot,
  startNewTrip,
  updateTripPosition,
  broadcastTripSnapshot,
} = require('../services/transit.engine');

function createDriverRouter(io) {
  const router = express.Router();

  // Simple POC Driver Login (Phone + PIN)
  router.post('/login', (req, res) => {
    const { phone, pin } = req.body || {};
    const driver = queryOne('SELECT * FROM drivers WHERE phone = ? AND pin = ? AND is_active = 1', [phone, pin]);
    if (!driver) {
      return res.status(401).json({ success: false, error: 'Invalid Driver phone or PIN (Demo: 9829000101 / 1234)' });
    }

    const buses = queryAll(`SELECT * FROM buses WHERE status = 'ACTIVE' ORDER BY bus_number ASC`);
    const routes = queryAll(`SELECT id, code, bus_number, direction, name_en, name_hi, pair_route_id FROM routes WHERE is_active = 1 ORDER BY bus_number ASC`);
    const activeTrip = queryOne(
      `SELECT id FROM trips WHERE driver_id = ? AND status IN ('IN_PROGRESS', 'PAUSED') AND source = 'DRIVER_APP'`,
      [driver.id]
    );

    res.json({
      success: true,
      data: {
        driver,
        buses,
        routes,
        activeTrip: activeTrip ? buildLiveTripSnapshot(activeTrip.id) : null,
      },
    });
  });

  // Start Driver Trip (takes over live tracking for the selected bus!)
  router.post('/trips/start', (req, res) => {
    const { busId, routeId, driverId } = req.body || {};
    if (!busId || !routeId) {
      return res.status(400).json({ success: false, error: 'busId and routeId are required' });
    }
    try {
      const snap = startNewTrip({ busId, routeId, driverId, source: 'DRIVER_APP', initialDistanceM: 0 });
      broadcastTripSnapshot(io, snap);
      io.to('kota:radar').emit('radar:fleet_refresh', { reason: 'driver_trip_started', tripId: snap.tripId });
      res.status(201).json({ success: true, data: snap });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Receive Real GPS Ping from Driver Phone
  router.post('/trips/:tripId/ping', (req, res) => {
    const { lat, lng, bearing, speedKmh } = req.body || {};
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.status(400).json({ success: false, error: 'Numeric lat and lng required' });
    }
    const snap = updateTripPosition(req.params.tripId, { lat, lng, bearing, speedKmh }, io);
    if (!snap) return res.status(404).json({ success: false, error: 'Trip not found' });
    res.json({ success: true, data: snap });
  });

  // POC Helper: Advance Driver Bus along Kota route by 350m (for indoor laptop/phone POC demos!)
  router.post('/trips/:tripId/step-simulate', (req, res) => {
    const trip = queryOne('SELECT * FROM trips WHERE id = ?', [req.params.tripId]);
    if (!trip) return res.status(404).json({ success: false, error: 'Trip not found' });
    const route = getRouteWithStops(trip.route_id);
    const stepM = Number(req.body?.stepMeters) || 350;
    const nextDist = Math.min(route.total_distance_m, (trip.distance_along_m || 0) + stepM);
    const pt = interpolateAlongPolyline(route.polyline, nextDist);

    const snap = updateTripPosition(
      trip.id,
      {
        lat: pt.lat,
        lng: pt.lng,
        bearing: pt.bearing,
        speedKmh: 26,
        distanceAlongM: pt.distanceM,
      },
      io
    );
    res.json({ success: true, data: snap });
  });

  // Driver 1-Tap Occupancy Update
  router.post('/trips/:tripId/occupancy', (req, res) => {
    const { occupancy } = req.body || {};
    if (!['LOW', 'MODERATE', 'HIGH'].includes(occupancy)) {
      return res.status(400).json({ success: false, error: 'occupancy must be LOW, MODERATE, or HIGH' });
    }
    runSql(`UPDATE trips SET occupancy = ? WHERE id = ?`, [occupancy, req.params.tripId]);
    const snap = buildLiveTripSnapshot(req.params.tripId);
    if (!snap) return res.status(404).json({ success: false, error: 'Trip not found' });
    broadcastTripSnapshot(io, snap);
    res.json({ success: true, data: snap });
  });

  // Driver 1-Tap Incident / Delay / Breakdown Report
  router.post('/trips/:tripId/incident', (req, res) => {
    const { incidentType } = req.body || {};
    const trip = queryOne('SELECT * FROM trips WHERE id = ?', [req.params.tripId]);
    if (!trip) return res.status(404).json({ success: false, error: 'Trip not found' });

    if (incidentType === 'BREAKDOWN') {
      runSql(`UPDATE trips SET status = 'BREAKDOWN', incident_type = 'BREAKDOWN', speed_kmh = 0 WHERE id = ?`, [trip.id]);
    } else if (incidentType === 'HEAVY_TRAFFIC') {
      runSql(`UPDATE trips SET incident_type = 'HEAVY_TRAFFIC', delay_minutes = delay_minutes + 8 WHERE id = ?`, [trip.id]);
    } else if (incidentType === 'CLEAR') {
      runSql(`UPDATE trips SET status = 'IN_PROGRESS', incident_type = NULL, delay_minutes = 0 WHERE id = ?`, [trip.id]);
    } else {
      runSql(`UPDATE trips SET incident_type = ? WHERE id = ?`, [incidentType || 'DIVERTED', trip.id]);
    }

    const snap = buildLiveTripSnapshot(trip.id);
    broadcastTripSnapshot(io, snap);
    io.to('kota:admin').emit('admin:incident_alert', {
      tripId: snap.tripId,
      busNumber: snap.busNumber,
      routeName: snap.routeNameEn,
      incidentType,
    });
    res.json({ success: true, data: snap });
  });

  // End Driver Trip
  router.post('/trips/:tripId/end', (req, res) => {
    const trip = queryOne('SELECT * FROM trips WHERE id = ?', [req.params.tripId]);
    if (!trip) return res.status(404).json({ success: false, error: 'Trip not found' });
    const route = queryOne('SELECT pair_route_id FROM routes WHERE id = ?', [trip.route_id]);
    runSql(`UPDATE trips SET status = 'COMPLETED', ended_at = ? WHERE id = ?`, [new Date().toISOString(), trip.id]);
    io.to(`trip:${trip.id}`).emit('trip:ended', { tripId: trip.id });
    io.to('kota:radar').emit('radar:fleet_refresh', { reason: 'driver_trip_ended', tripId: trip.id });
    res.json({ success: true, data: { endedTripId: trip.id, pairRouteId: route?.pair_route_id || null } });
  });

  return router;
}

module.exports = { createDriverRouter };
