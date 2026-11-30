const { queryAll, queryOne, runSql } = require('../db/database');
const { interpolateAlongPolyline } = require('./geo');
const { getRouteWithStops, startNewTrip, updateTripPosition, getFleetOverview } = require('./transit.engine');

class KotaBusSimulator {
  constructor() {
    this.running = true;
    this.speedMultiplier = 1; // 1x, 2x, 5x
    this.timer = null;
    this.io = null;
    this.dwellTicks = new Map(); // tripId -> remaining ticks paused at major stop
    this.tickCounter = 0;
  }

  init(io) {
    this.io = io;
    this.ensureSeededSimTrips();
    this.startLoop();
  }

  ensureSeededSimTrips() {
    const active = queryAll(`SELECT * FROM trips WHERE status IN ('IN_PROGRESS', 'PAUSED')`);
    if (active.length >= 4) return;

    const presets = [
      { busId: 'bus_101c', routeId: 'rt_101_up', driverId: 'drv_01', initialDistanceM: 0, occ: 'LOW', delay: 0 },
      { busId: 'bus_101a', routeId: 'rt_101_up', driverId: 'drv_01', initialDistanceM: 1850, occ: 'MODERATE', delay: 0 },
      { busId: 'bus_101b', routeId: 'rt_101_down', driverId: 'drv_02', initialDistanceM: 2800, occ: 'LOW', delay: 4 },
      { busId: 'bus_105a', routeId: 'rt_105_up', driverId: 'drv_03', initialDistanceM: 0, occ: 'HIGH', delay: 0 },
      { busId: 'bus_108a', routeId: 'rt_108_up', driverId: 'drv_04', initialDistanceM: 0, occ: 'LOW', delay: 2 },
    ];

    for (const p of presets) {
      const existing = queryOne(
        `SELECT id FROM trips WHERE bus_id = ? AND status IN ('IN_PROGRESS', 'PAUSED')`,
        [p.busId]
      );
      if (!existing) {
        const snap = startNewTrip({
          busId: p.busId,
          routeId: p.routeId,
          driverId: p.driverId,
          source: 'SIMULATOR',
          initialDistanceM: p.initialDistanceM,
        });
        runSql(`UPDATE trips SET occupancy = ?, delay_minutes = ? WHERE id = ?`, [p.occ, p.delay, snap.tripId]);
        const route = getRouteWithStops(p.routeId);
        const pt = interpolateAlongPolyline(route.polyline, p.initialDistanceM);
        updateTripPosition(snap.tripId, {
          lat: pt.lat,
          lng: pt.lng,
          bearing: pt.bearing,
          speedKmh: 24,
          distanceAlongM: pt.distanceM,
        });
      }
    }
  }

  startLoop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (!this.running) return;
      this.tick();
    }, 2500);
  }

  tick() {
    const simTrips = queryAll(
      `SELECT * FROM trips WHERE status = 'IN_PROGRESS' AND source = 'SIMULATOR'`
    );

    for (const trip of simTrips) {
      if (trip.manual_override_note) continue; // Respect Dispatcher Manual Override

      const route = getRouteWithStops(trip.route_id);
      if (!route) continue;

      const remainingDwell = this.dwellTicks.get(trip.id) || 0;
      if (remainingDwell > 0) {
        this.dwellTicks.set(trip.id, remainingDwell - 1);
        updateTripPosition(
          trip.id,
          {
            lat: trip.current_lat,
            lng: trip.current_lng,
            bearing: trip.bearing,
            speedKmh: 0,
            distanceAlongM: trip.distance_along_m,
          },
          this.io
        );
        continue;
      }

      // Advance bus ~55–85m per 2.5s tick (scaled by simulator speedMultiplier)
      const jitter = 0.85 + Math.random() * 0.3;
      const baseMetersPerTick = 65 * this.speedMultiplier * jitter;
      const nextDist = (trip.distance_along_m || 0) + baseMetersPerTick;

      // Check if reaching a stop along the route to pause briefly
      const crossedStop = route.stops.find(
        (s) => s.distance_from_start_m > (trip.distance_along_m || 0) + 10 && s.distance_from_start_m <= nextDist
      );

      if (nextDist >= route.total_distance_m) {
        // Reached terminal: seamlessly flip to return direction (UP <-> DOWN)!
        const nextRouteId = route.pair_route_id || route.id;
        const flipped = startNewTrip({
          busId: trip.bus_id,
          routeId: nextRouteId,
          driverId: trip.driver_id,
          source: 'SIMULATOR',
          initialDistanceM: 0,
        });
        if (this.io && flipped) {
          this.io.to('kota:radar').emit('radar:fleet_refresh', { reason: 'trip_flipped', tripId: flipped.tripId });
        }
        continue;
      }

      const targetDist = crossedStop ? crossedStop.distance_from_start_m : nextDist;
      if (crossedStop && this.speedMultiplier <= 2) {
        this.dwellTicks.set(trip.id, crossedStop.is_major_hub ? 2 : 1);
      }

      const pt = interpolateAlongPolyline(route.polyline, targetDist);
      const speedKmh = crossedStop ? 6 : Math.round((baseMetersPerTick / 2.5 / this.speedMultiplier) * 3.6);
      updateTripPosition(
        trip.id,
        {
          lat: pt.lat,
          lng: pt.lng,
          bearing: pt.bearing,
          speedKmh: Math.max(12, Math.min(42, speedKmh)),
          distanceAlongM: pt.distanceM,
        },
        this.io
      );
    }

    // Periodically tick charging EV bus battery levels & emit full fleet overview (Moving/Idle/Charging/Offline)
    this.tickCounter += 1;
    if (this.tickCounter % 4 === 0) {
      const chargingBuses = queryAll(`SELECT id, battery_pct FROM buses WHERE fleet_status = 'CHARGING'`);
      const now = new Date().toISOString();
      for (const cb of chargingBuses) {
        const nextPct = (cb.battery_pct ?? 55) >= 98 ? 48 : (cb.battery_pct ?? 55) + 1;
        runSql(`UPDATE buses SET battery_pct = ?, last_updated_at = ? WHERE id = ?`, [nextPct, now, cb.id]);
      }
      if (this.io) {
        this.io.to('kota:radar').emit('radar:fleet_overview', getFleetOverview());
      }
    }
  }

  getStatus() {
    const activeSimCount = queryOne(`SELECT COUNT(*) AS cnt FROM trips WHERE status = 'IN_PROGRESS' AND source = 'SIMULATOR'`)?.cnt || 0;
    return {
      running: this.running,
      speedMultiplier: this.speedMultiplier,
      activeSimulatedBuses: activeSimCount,
    };
  }

  setConfig({ running, speedMultiplier }) {
    if (typeof running === 'boolean') this.running = running;
    if ([1, 2, 5].includes(Number(speedMultiplier))) this.speedMultiplier = Number(speedMultiplier);
    return this.getStatus();
  }

  resetFleet() {
    runSql(`UPDATE trips SET status = 'COMPLETED', ended_at = ? WHERE source = 'SIMULATOR' AND status IN ('IN_PROGRESS', 'PAUSED', 'BREAKDOWN')`, [new Date().toISOString()]);
    this.dwellTicks.clear();
    this.ensureSeededSimTrips();
    if (this.io) {
      this.io.to('kota:radar').emit('radar:fleet_refresh', { reason: 'simulator_reset' });
    }
    return this.getStatus();
  }
}

module.exports = new KotaBusSimulator();
