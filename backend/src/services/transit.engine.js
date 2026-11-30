const crypto = require('node:crypto');
const { queryAll, queryOne, runSql } = require('../db/database');
const { haversineMeters, snapPointToPolyline } = require('./geo');

const AVG_CITY_SPEED_MPS = 6.2; // ~22.3 km/h realistic Kota electric bus average

function getRouteWithStops(routeId) {
  const route = queryOne('SELECT * FROM routes WHERE id = ?', [routeId]);
  if (!route) return null;
  const stops = queryAll(
    `SELECT rs.stop_sequence, rs.distance_from_start_m, rs.expected_offset_min,
            s.id, s.code, s.name_en, s.name_hi, s.aliases, s.area, s.lat, s.lng, s.is_major_hub, s.dwell_sec
     FROM route_stops rs
     JOIN stops s ON s.id = rs.stop_id
     WHERE rs.route_id = ?
     ORDER BY rs.stop_sequence ASC`,
    [routeId]
  );
  return {
    ...route,
    polyline: JSON.parse(route.polyline_json),
    stops,
  };
}

function getFreshness(lastPingAt, manualOverrideNote) {
  if (manualOverrideNote) return { state: 'MANUAL', ageSec: 0 };
  if (!lastPingAt) return { state: 'STALE', ageSec: 999 };
  const ageSec = Math.max(0, Math.round((Date.now() - new Date(lastPingAt).getTime()) / 1000));
  if (ageSec <= 30) return { state: 'LIVE', ageSec };
  if (ageSec <= 90) return { state: 'LAGGING', ageSec };
  if (ageSec <= 300) return { state: 'STALE', ageSec };
  return { state: 'OFFLINE', ageSec };
}

function buildLiveTripSnapshot(tripId) {
  const trip = queryOne(
    `SELECT t.*, b.bus_number, b.reg_no, b.bus_type, b.capacity, b.battery_pct, b.depot_name,
            r.code AS route_code, r.name_en AS route_name_en, r.name_hi AS route_name_hi,
            r.color AS route_color, r.total_distance_m, r.pair_route_id, r.direction,
            r.first_bus, r.last_bus, r.frequency_min, r.avg_duration_min,
            d.name AS driver_name, d.phone AS driver_phone
     FROM trips t
     JOIN buses b ON b.id = t.bus_id
     JOIN routes r ON r.id = t.route_id
     LEFT JOIN drivers d ON d.id = t.driver_id
     WHERE t.id = ?`,
    [tripId]
  );
  if (!trip) return null;

  const route = getRouteWithStops(trip.route_id);
  const events = queryAll(
    'SELECT * FROM trip_stop_events WHERE trip_id = ? ORDER BY stop_sequence ASC',
    [trip.id]
  );
  const eventBySeq = new Map(events.map((e) => [e.stop_sequence, e]));

  const freshness = getFreshness(trip.last_ping_at, trip.manual_override_note);
  const speedMps = Math.max(3.2, Math.min(13.5, (trip.speed_kmh || 22) / 3.6));
  const blendedSpeedMps = 0.45 * speedMps + 0.55 * AVG_CITY_SPEED_MPS;
  const nowMs = Date.now();

  let cumulativeExtraDwell = 0;
  let nextStop = null;
  let lastDepartedStop = null;
  let currentStop = null;

  const timeline = route.stops.map((stop) => {
    const ev = eventBySeq.get(stop.stop_sequence);
    const distDiff = stop.distance_from_start_m - (trip.distance_along_m || 0);
    let status = ev ? ev.status : 'UPCOMING';

    if (distDiff < -55) {
      status = 'DEPARTED';
    } else if (Math.abs(distDiff) <= 55) {
      status = 'AT_STOP';
    } else if (status !== 'DEPARTED') {
      status = 'UPCOMING';
    }

    let etaSec = 0;
    let etaMinutes = 0;
    let expectedArrivalIso = ev?.actual_time || null;

    if (status === 'DEPARTED') {
      lastDepartedStop = stop;
    } else if (status === 'AT_STOP') {
      currentStop = stop;
      if (!nextStop) nextStop = stop;
      expectedArrivalIso = new Date(nowMs).toISOString();
    } else {
      const rawSec = Math.max(20, Math.round(distDiff / blendedSpeedMps)) + cumulativeExtraDwell + (trip.delay_minutes || 0) * 18;
      etaSec = rawSec;
      etaMinutes = Math.max(1, Math.round(rawSec / 60));
      expectedArrivalIso = new Date(nowMs + rawSec * 1000).toISOString();
      cumulativeExtraDwell += stop.dwell_sec || 25;
      if (!nextStop) nextStop = stop;
    }

    return {
      stopId: stop.id,
      code: stop.code,
      nameEn: stop.name_en,
      nameHi: stop.name_hi,
      area: stop.area,
      lat: stop.lat,
      lng: stop.lng,
      sequence: stop.stop_sequence,
      distanceFromStartM: stop.distance_from_start_m,
      status,
      actualTime: ev?.actual_time || null,
      etaSec,
      etaMinutes,
      expectedArrivalIso,
    };
  });

  const finalStop = timeline[timeline.length - 1];
  const originStop = timeline[0];
  const delayMin = trip.delay_minutes || 0;
  let busStatusLabel = 'On Time';
  if (trip.status === 'BREAKDOWN') busStatusLabel = 'Breakdown Reported';
  else if (trip.incident_type === 'DIVERTED') busStatusLabel = 'Route Diverted';
  else if (delayMin >= 8) busStatusLabel = `Running ${delayMin} min late`;
  else if (delayMin >= 4) busStatusLabel = `Slight Delay (+${delayMin}m)`;

  const roundedSpeed = Math.round(trip.speed_kmh || 0);
  let vehicleState = 'MOVING';
  if (freshness.state === 'OFFLINE') {
    vehicleState = 'OFFLINE';
  } else if (trip.status === 'PAUSED' || trip.status === 'BREAKDOWN' || roundedSpeed <= 2) {
    vehicleState = 'IDLE';
  }

  return {
    tripId: trip.id,
    busId: trip.bus_id,
    busNumber: trip.bus_number,
    regNo: trip.reg_no,
    busType: trip.bus_type,
    capacity: trip.capacity,
    batteryPct: trip.battery_pct ?? 82,
    depotName: trip.depot_name || 'Kota EV Depot',
    vehicleState,
    routeId: trip.route_id,
    routeCode: trip.route_code,
    direction: trip.direction,
    pairRouteId: trip.pair_route_id,
    routeNameEn: trip.route_name_en,
    routeNameHi: trip.route_name_hi,
    routeColor: trip.route_color,
    firstBus: trip.first_bus || '06:00',
    lastBus: trip.last_bus || '22:00',
    frequencyMin: trip.frequency_min || 15,
    avgDurationMin: trip.avg_duration_min || 28,
    originName: originStop?.nameEn || '',
    destinationName: finalStop?.nameEn || '',
    status: trip.status,
    busStatusLabel,
    source: trip.source,
    freshness: freshness.state,
    lastPingAgeSec: freshness.ageSec,
    lastPingAt: trip.last_ping_at,
    driverName: trip.driver_name || 'KCTSL Pilot Driver',
    driverPhone: trip.driver_phone || '',
    lat: trip.current_lat,
    lng: trip.current_lng,
    bearing: Math.round(trip.bearing || 0),
    speedKmh: roundedSpeed,
    distanceAlongM: Math.round(trip.distance_along_m || 0),
    totalDistanceM: trip.total_distance_m,
    progressPct: trip.total_distance_m > 0 ? Math.min(100, Math.round(((trip.distance_along_m || 0) / trip.total_distance_m) * 100)) : 0,
    occupancy: trip.occupancy || 'LOW',
    delayMinutes: delayMin,
    incidentType: trip.incident_type || null,
    manualOverrideNote: trip.manual_override_note || null,
    currentLocationLabel: currentStop
      ? `At ${currentStop.name_en}`
      : lastDepartedStop && nextStop
      ? `Between ${lastDepartedStop.name_en} & ${nextStop.name_en}`
      : originStop?.nameEn || 'Kota',
    nextStop: nextStop
      ? {
          stopId: nextStop.id,
          nameEn: nextStop.name_en,
          nameHi: nextStop.name_hi,
          etaMinutes: timeline.find((t) => t.stopId === nextStop.id)?.etaMinutes ?? 1,
          etaSec: timeline.find((t) => t.stopId === nextStop.id)?.etaSec ?? 60,
        }
      : null,
    finalArrivalMinutes: finalStop ? finalStop.etaMinutes : 0,
    polyline: route.polyline,
    timeline,
  };
}

function getAllActiveTripSnapshots() {
  const rows = queryAll(
    `SELECT id FROM trips WHERE status IN ('IN_PROGRESS', 'PAUSED', 'BREAKDOWN') ORDER BY started_at DESC`
  );
  return rows.map((r) => buildLiveTripSnapshot(r.id)).filter(Boolean);
}

function startNewTrip({ busId, routeId, driverId = null, source = 'DRIVER_APP', initialDistanceM = 0 }) {
  // Enforce BR-02: end any prior active trip for this physical bus
  runSql(
    `UPDATE trips SET status = 'COMPLETED', ended_at = ? WHERE bus_id = ? AND status IN ('IN_PROGRESS', 'PAUSED', 'BREAKDOWN')`,
    [new Date().toISOString(), busId]
  );

  const route = getRouteWithStops(routeId);
  if (!route) throw new Error('Route not found');

  const firstStop = route.stops[0];
  const tripId = `trp_${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();

  runSql(
    `INSERT INTO trips (id, bus_id, route_id, driver_id, status, source, started_at, occupancy, delay_minutes, current_lat, current_lng, bearing, speed_kmh, distance_along_m, last_departed_seq, next_stop_id, last_ping_at)
     VALUES (?, ?, ?, ?, 'IN_PROGRESS', ?, ?, 'LOW', 0, ?, ?, 0, 22, ?, 1, ?, ?)`,
    [
      tripId,
      busId,
      routeId,
      driverId,
      source,
      now,
      firstStop.lat,
      firstStop.lng,
      initialDistanceM,
      route.stops[1]?.id || firstStop.id,
      now,
    ]
  );

  for (const s of route.stops) {
    const status = s.distance_from_start_m <= initialDistanceM ? 'DEPARTED' : 'UPCOMING';
    runSql(
      `INSERT INTO trip_stop_events (trip_id, stop_id, stop_sequence, status, actual_time)
       VALUES (?, ?, ?, ?, ?)`,
      [tripId, s.id, s.stop_sequence, status, status === 'DEPARTED' ? now : null]
    );
  }

  return buildLiveTripSnapshot(tripId);
}

function updateTripPosition(tripId, { lat, lng, bearing, speedKmh, distanceAlongM, manualOverrideNote = null }, io = null) {
  const trip = queryOne('SELECT * FROM trips WHERE id = ?', [tripId]);
  if (!trip) return null;

  const route = getRouteWithStops(trip.route_id);
  let snappedLat = lat;
  let snappedLng = lng;
  let distM = distanceAlongM;
  let computedBearing = bearing;

  if (distM === undefined || distM === null) {
    const snapped = snapPointToPolyline(lat, lng, route.polyline);
    snappedLat = snapped.snappedLat;
    snappedLng = snapped.snappedLng;
    distM = snapped.distanceAlongM;
    if (computedBearing === undefined || computedBearing === null) {
      computedBearing = snapped.bearing;
    }
  }

  const now = new Date().toISOString();
  let lastDepartedSeq = 1;
  let nextStopId = route.stops[route.stops.length - 1]?.id || null;

  for (const s of route.stops) {
    const diff = s.distance_from_start_m - distM;
    if (diff < -55) {
      lastDepartedSeq = Math.max(lastDepartedSeq, s.stop_sequence);
      runSql(
        `UPDATE trip_stop_events
         SET status = 'DEPARTED', actual_time = COALESCE(actual_time, ?)
         WHERE trip_id = ? AND stop_sequence = ?`,
        [now, tripId, s.stop_sequence]
      );
    } else if (Math.abs(diff) <= 55) {
      nextStopId = s.id;
      runSql(
        `UPDATE trip_stop_events
         SET status = 'AT_STOP', actual_time = COALESCE(actual_time, ?)
         WHERE trip_id = ? AND stop_sequence = ?`,
        [now, tripId, s.stop_sequence]
      );
    } else {
      if (nextStopId === route.stops[route.stops.length - 1]?.id && s.stop_sequence > lastDepartedSeq) {
        nextStopId = s.id;
      }
    }
  }

  runSql(
    `UPDATE trips
     SET current_lat = ?, current_lng = ?, bearing = ?, speed_kmh = ?,
         distance_along_m = ?, last_departed_seq = ?, next_stop_id = ?,
         last_ping_at = ?, manual_override_note = ?
     WHERE id = ?`,
    [
      snappedLat,
      snappedLng,
      computedBearing || 0,
      speedKmh ?? trip.speed_kmh ?? 22,
      distM,
      lastDepartedSeq,
      nextStopId,
      now,
      manualOverrideNote,
      tripId,
    ]
  );

  const snapshot = buildLiveTripSnapshot(tripId);
  if (io && snapshot) {
    broadcastTripSnapshot(io, snapshot);
    evaluateArrivalAlerts(io, snapshot);
  }
  return snapshot;
}

function broadcastTripSnapshot(io, snapshot) {
  io.to(`trip:${snapshot.tripId}`).emit('trip:update', snapshot);
  io.to(`route:${snapshot.routeId}`).emit('route:bus_update', snapshot);
  io.to('kota:radar').emit('radar:bus_update', {
    tripId: snapshot.tripId,
    busId: snapshot.busId,
    busNumber: snapshot.busNumber,
    regNo: snapshot.regNo,
    busType: snapshot.busType,
    batteryPct: snapshot.batteryPct,
    vehicleState: snapshot.vehicleState,
    depotName: snapshot.depotName,
    routeId: snapshot.routeId,
    routeCode: snapshot.routeCode,
    routeNameEn: snapshot.routeNameEn,
    routeNameHi: snapshot.routeNameHi,
    routeColor: snapshot.routeColor,
    lat: snapshot.lat,
    lng: snapshot.lng,
    bearing: snapshot.bearing,
    speedKmh: snapshot.speedKmh,
    freshness: snapshot.freshness,
    status: snapshot.status,
    busStatusLabel: snapshot.busStatusLabel,
    occupancy: snapshot.occupancy,
    delayMinutes: snapshot.delayMinutes,
    nextStop: snapshot.nextStop,
    currentLocationLabel: snapshot.currentLocationLabel,
    progressPct: snapshot.progressPct,
    source: snapshot.source,
    driverName: snapshot.driverName,
    lastPingAt: snapshot.lastPingAt,
  });
}

function evaluateArrivalAlerts(io, snapshot) {
  const armed = queryAll(
    `SELECT * FROM arrival_alerts
     WHERE status = 'ARMED' AND route_id = ? AND (trip_id IS NULL OR trip_id = ?)`,
    [snapshot.routeId, snapshot.tripId]
  );
  if (!armed.length) return;

  for (const alert of armed) {
    const stopEntry = snapshot.timeline.find((s) => s.stopId === alert.stop_id);
    if (!stopEntry) continue;
    if (stopEntry.status === 'UPCOMING' && stopEntry.etaMinutes <= alert.lead_minutes) {
      const now = new Date().toISOString();
      runSql(`UPDATE arrival_alerts SET status = 'TRIGGERED', triggered_at = ? WHERE id = ?`, [now, alert.id]);
      io.to(`client:${alert.client_id}`).emit('alert:triggered', {
        alertId: alert.id,
        tripId: snapshot.tripId,
        busNumber: snapshot.busNumber,
        routeName: snapshot.routeNameEn,
        stopName: stopEntry.nameEn,
        etaMinutes: stopEntry.etaMinutes,
        message: `Bus ${snapshot.busNumber} is ${stopEntry.etaMinutes} min away from ${stopEntry.nameEn}!`,
      });
    }
  }
}

function planJourney(fromStopId, toStopId) {
  const activeTrips = getAllActiveTripSnapshots();
  const routes = queryAll('SELECT * FROM routes WHERE is_active = 1');
  const allStops = new Map(queryAll('SELECT * FROM stops').map((s) => [s.id, s]));

  const routeStopsMap = new Map();
  for (const r of routes) {
    const stops = queryAll(
      `SELECT rs.*, s.name_en, s.name_hi, s.lat, s.lng
       FROM route_stops rs JOIN stops s ON s.id = rs.stop_id
       WHERE rs.route_id = ? ORDER BY rs.stop_sequence ASC`,
      [r.id]
    );
    routeStopsMap.set(r.id, stops);
  }

  // 1. Direct Routes
  const direct = [];
  for (const r of routes) {
    const stops = routeStopsMap.get(r.id) || [];
    const fromEntry = stops.find((s) => s.stop_id === fromStopId);
    const toEntry = stops.find((s) => s.stop_id === toStopId);
    if (!fromEntry || !toEntry || fromEntry.stop_sequence >= toEntry.stop_sequence) continue;

    const matchingLiveBuses = activeTrips
      .filter((t) => t.routeId === r.id)
      .map((t) => {
        const boardStop = t.timeline.find((s) => s.stopId === fromStopId);
        const dropStop = t.timeline.find((s) => s.stopId === toStopId);
        if (!boardStop || boardStop.status === 'DEPARTED') return null;
        return {
          tripId: t.tripId,
          busNumber: t.busNumber,
          regNo: t.regNo,
          busType: t.busType,
          freshness: t.freshness,
          occupancy: t.occupancy,
          delayMinutes: t.delayMinutes,
          busStatusLabel: t.busStatusLabel,
          currentLocationLabel: t.currentLocationLabel,
          etaToBoardMin: boardStop.status === 'AT_STOP' ? 0 : boardStop.etaMinutes,
          etaToDropMin: dropStop ? dropStop.etaMinutes : Math.max(1, toEntry.expected_offset_min - fromEntry.expected_offset_min),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.etaToBoardMin - b.etaToBoardMin);

    direct.push({
      type: 'DIRECT',
      routeId: r.id,
      routeCode: r.code,
      busNumber: r.bus_number,
      routeNameEn: r.name_en,
      routeNameHi: r.name_hi,
      routeColor: r.color,
      boardingStop: allStops.get(fromStopId),
      dropStop: allStops.get(toStopId),
      stopsCount: toEntry.stop_sequence - fromEntry.stop_sequence,
      rideMinutes: Math.max(4, toEntry.expected_offset_min - fromEntry.expected_offset_min),
      frequencyMin: r.frequency_min,
      liveBuses: matchingLiveBuses,
      nextEtaMin: matchingLiveBuses.length > 0 ? matchingLiveBuses[0].etaToBoardMin : r.frequency_min,
      isLive: matchingLiveBuses.length > 0,
    });
  }

  direct.sort((a, b) => a.nextEtaMin - b.nextEtaMin);

  // 2. 1-Transfer Interchange Options (when no direct route or as extra options)
  const interchanges = [];
  const seenPairs = new Set();
  for (const r1 of routes) {
    const s1 = routeStopsMap.get(r1.id) || [];
    const from1 = s1.find((s) => s.stop_id === fromStopId);
    if (!from1) continue;

    for (const r2 of routes) {
      if (r1.id === r2.id || r1.bus_number === r2.bus_number) continue;
      const s2 = routeStopsMap.get(r2.id) || [];
      const to2 = s2.find((s) => s.stop_id === toStopId);
      if (!to2) continue;

      // Look for common interchange stop (e.g. Nayapura or Aerodrome Circle)
      for (const candidate of s1) {
        if (candidate.stop_sequence <= from1.stop_sequence) continue;
        const match2 = s2.find((x) => x.stop_id === candidate.stop_id && x.stop_sequence < to2.stop_sequence);
        if (!match2) continue;

        const pairKey = `${r1.id}:${candidate.stop_id}:${r2.id}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const leg1Ride = Math.max(4, candidate.expected_offset_min - from1.expected_offset_min);
        const leg2Ride = Math.max(4, to2.expected_offset_min - match2.expected_offset_min);
        const liveLeg1 = activeTrips.find((t) => t.routeId === r1.id && t.timeline.find((x) => x.stopId === fromStopId && x.status !== 'DEPARTED'));
        const leg1Wait = liveLeg1 ? liveLeg1.timeline.find((x) => x.stopId === fromStopId)?.etaMinutes ?? 8 : r1.frequency_min;

        interchanges.push({
          type: 'INTERCHANGE',
          transferStop: allStops.get(candidate.stop_id),
          totalEstimatedMin: leg1Wait + leg1Ride + 5 + leg2Ride,
          transferWaitMin: 5,
          leg1: {
            routeId: r1.id,
            busNumber: r1.bus_number,
            routeNameEn: r1.name_en,
            routeColor: r1.color,
            fromStop: allStops.get(fromStopId)?.name_en,
            toStop: allStops.get(candidate.stop_id)?.name_en,
            waitMin: leg1Wait,
            rideMin: leg1Ride,
            liveTripId: liveLeg1?.tripId || null,
          },
          leg2: {
            routeId: r2.id,
            busNumber: r2.bus_number,
            routeNameEn: r2.name_en,
            routeColor: r2.color,
            fromStop: allStops.get(candidate.stop_id)?.name_en,
            toStop: allStops.get(toStopId)?.name_en,
            rideMin: leg2Ride,
          },
        });
      }
    }
  }

  interchanges.sort((a, b) => a.totalEstimatedMin - b.totalEstimatedMin);

  return {
    fromStop: allStops.get(fromStopId) || null,
    toStop: allStops.get(toStopId) || null,
    direct,
    interchanges: interchanges.slice(0, 3),
  };
}

function getNearbyStopsWithArrivals(lat, lng, radiusM = 3500) {
  const stops = queryAll('SELECT * FROM stops');
  const activeTrips = getAllActiveTripSnapshots();

  const enriched = stops
    .map((s) => {
      const distM = Math.round(haversineMeters(lat, lng, s.lat, s.lng));
      const walkMin = Math.max(1, Math.round(distM / 75));
      const incoming = activeTrips
        .map((t) => {
          const entry = t.timeline.find((x) => x.stopId === s.id);
          if (!entry || entry.status === 'DEPARTED') return null;
          return {
            tripId: t.tripId,
            busNumber: t.busNumber,
            routeId: t.routeId,
            routeNameEn: t.routeNameEn,
            routeColor: t.routeColor,
            etaMinutes: entry.status === 'AT_STOP' ? 0 : entry.etaMinutes,
            freshness: t.freshness,
            occupancy: t.occupancy,
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.etaMinutes - b.etaMinutes);

      const servingRoutes = queryAll(
        `SELECT r.id, r.bus_number, r.code, r.name_en, r.color
         FROM route_stops rs JOIN routes r ON r.id = rs.route_id
         WHERE rs.stop_id = ? AND r.is_active = 1`,
        [s.id]
      );

      return {
        ...s,
        distanceM: distM,
        walkMin,
        servingRoutes,
        incomingBuses: incoming,
      };
    })
    .sort((a, b) => a.distanceM - b.distanceM);

  const within = enriched.filter((s) => s.distanceM <= radiusM);
  return within.length > 0 ? within.slice(0, 8) : enriched.slice(0, 6);
}

// Unified All-Fleet Telemetry (Moving / Idle / Charging / Offline) — swap-ready adapter for live GPS feeds
function getFleetOverview() {
  const activeTrips = getAllActiveTripSnapshots();
  const activeByBusId = new Map(activeTrips.map((t) => [t.busId, t]));
  const routesById = new Map(queryAll('SELECT * FROM routes').map((r) => [r.id, r]));
  const allBuses = queryAll('SELECT * FROM buses ORDER BY bus_number ASC, reg_no ASC');

  const fleetBuses = allBuses.map((b) => {
    const live = activeByBusId.get(b.id);
    if (live) {
      return {
        tripId: live.tripId,
        busId: live.busId,
        busNumber: live.busNumber,
        regNo: live.regNo,
        busType: live.busType,
        capacity: live.capacity,
        batteryPct: live.batteryPct ?? b.battery_pct ?? 82,
        vehicleState: live.vehicleState,
        routeId: live.routeId,
        routeCode: live.routeCode,
        routeNameEn: live.routeNameEn,
        routeNameHi: live.routeNameHi,
        routeColor: live.routeColor,
        lat: live.lat,
        lng: live.lng,
        bearing: live.bearing,
        speedKmh: live.speedKmh,
        freshness: live.freshness,
        status: live.status,
        busStatusLabel: live.busStatusLabel,
        occupancy: live.occupancy,
        delayMinutes: live.delayMinutes,
        currentLocationLabel: live.currentLocationLabel,
        nextStop: live.nextStop,
        progressPct: live.progressPct,
        depotName: b.depot_name || 'Kota EV Depot',
        lastUpdatedAt: live.lastPingAt || new Date().toISOString(),
        source: live.source,
        driverName: live.driverName,
        isLiveTrip: true,
      };
    }

    const defRoute = b.default_route_id ? routesById.get(b.default_route_id) : null;
    const state = ['MOVING', 'IDLE', 'CHARGING', 'OFFLINE'].includes(b.fleet_status)
      ? b.fleet_status
      : (b.status === 'MAINTENANCE' ? 'OFFLINE' : 'IDLE');

    const statusLabelMap = {
      MOVING: 'In Service',
      IDLE: 'Halted / Idle',
      CHARGING: `Charging (${b.battery_pct ?? 60}%)`,
      OFFLINE: 'GPS Offline',
    };

    return {
      tripId: null,
      busId: b.id,
      busNumber: b.bus_number,
      regNo: b.reg_no,
      busType: b.bus_type,
      capacity: b.capacity,
      batteryPct: b.battery_pct ?? 60,
      vehicleState: state,
      routeId: defRoute?.id || null,
      routeCode: defRoute?.code || `${b.bus_number}-DEPOT`,
      routeNameEn: defRoute?.name_en || (b.depot_name || 'Kota City Bus Depot'),
      routeNameHi: defRoute?.name_hi || 'कोटा सिटी बस डिपो',
      routeColor: defRoute?.color || '#007554',
      lat: b.last_lat || 25.1868,
      lng: b.last_lng || 75.8435,
      bearing: 0,
      speedKmh: 0,
      freshness: state === 'OFFLINE' ? 'OFFLINE' : 'LIVE',
      status: b.status,
      busStatusLabel: statusLabelMap[state],
      occupancy: 'LOW',
      delayMinutes: 0,
      currentLocationLabel: b.last_location_label || b.depot_name || 'Kota EV Depot',
      nextStop: null,
      progressPct: 0,
      depotName: b.depot_name || 'Kota EV Depot',
      lastUpdatedAt: b.last_updated_at || new Date().toISOString(),
      source: 'TELEMETRY',
      driverName: 'Depot Assignment',
      isLiveTrip: false,
    };
  });

  const fleetCounts = {
    total: fleetBuses.length,
    moving: fleetBuses.filter((b) => b.vehicleState === 'MOVING').length,
    idle: fleetBuses.filter((b) => b.vehicleState === 'IDLE').length,
    charging: fleetBuses.filter((b) => b.vehicleState === 'CHARGING').length,
    offline: fleetBuses.filter((b) => b.vehicleState === 'OFFLINE').length,
  };

  return { fleetBuses, fleetCounts, updatedAt: new Date().toISOString() };
}

function parseHmToMinutes(hm) {
  const [h, m] = String(hm || '06:00').split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
}

function formatMinutesToHm(totalMin) {
  const normalized = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return {
    time24: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    time12: `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`,
  };
}

function buildRouteTimetable(routeId) {
  const route = getRouteWithStops(routeId);
  if (!route) return null;

  const startMin = parseHmToMinutes(route.first_bus || '06:00');
  const endMin = parseHmToMinutes(route.last_bus || '22:00');
  const freq = Math.max(5, Number(route.frequency_min) || 15);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const departures = [];
  let nextIdx = -1;
  for (let m = startMin; m <= endMin; m += freq) {
    const f = formatMinutesToHm(m);
    const period = m < 720 ? 'MORNING' : m < 1020 ? 'AFTERNOON' : 'EVENING';
    const isPast = m < nowMin;
    if (!isPast && nextIdx === -1) nextIdx = departures.length;
    departures.push({
      minutesFromMidnight: m,
      time24: f.time24,
      time12: f.time12,
      period,
      isPast,
      isNext: false,
    });
  }
  if (nextIdx >= 0 && departures[nextIdx]) {
    departures[nextIdx].isNext = true;
  } else if (departures.length > 0) {
    departures[0].isNext = true;
    nextIdx = 0;
  }

  const upcomingBase = departures.slice(nextIdx, nextIdx + 4);
  const stopTimetable = route.stops.map((s) => {
    const offset = Number(s.expected_offset_min) || 0;
    const firstAtStop = formatMinutesToHm(startMin + offset).time12;
    const lastAtStop = formatMinutesToHm(endMin + offset).time12;
    const nextTimes = upcomingBase.map((dep) => formatMinutesToHm(dep.minutesFromMidnight + offset).time12);
    return {
      stopId: s.id,
      code: s.code,
      nameEn: s.name_en,
      nameHi: s.name_hi,
      area: s.area,
      sequence: s.stop_sequence,
      offsetMin: offset,
      firstBusAtStop: firstAtStop,
      lastBusAtStop: lastAtStop,
      nextTimes,
    };
  });

  return {
    route: {
      id: route.id,
      code: route.code,
      busNumber: route.bus_number,
      direction: route.direction,
      pairRouteId: route.pair_route_id,
      nameEn: route.name_en,
      nameHi: route.name_hi,
      color: route.color,
      firstBus: formatMinutesToHm(startMin).time12,
      lastBus: formatMinutesToHm(endMin).time12,
      firstBus24: route.first_bus || '06:00',
      lastBus24: route.last_bus || '22:00',
      frequencyMin: freq,
      avgDurationMin: route.avg_duration_min || 28,
      totalTripsPerDay: departures.length,
    },
    nextDeparture: departures[nextIdx] || departures[0] || null,
    departures,
    stopTimetable,
  };
}

module.exports = {
  getRouteWithStops,
  buildLiveTripSnapshot,
  getAllActiveTripSnapshots,
  getFleetOverview,
  buildRouteTimetable,
  startNewTrip,
  updateTripPosition,
  broadcastTripSnapshot,
  planJourney,
  getNearbyStopsWithArrivals,
};
