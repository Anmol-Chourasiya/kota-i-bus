# Kota Live Bus Tracker — System Design & High-Level Design (HLD)

**Document ID:** `KBT-HLD-005`  
**Version:** 1.0  
**Frontend Stack:** Ionic 8 + Angular 18+ + Capacitor 6 (Passenger & Driver Apps) | Angular 18+ (Admin Portal)  
**Backend Stack:** Node.js 22 LTS + Express.js (TypeScript) | Socket.IO | PostgreSQL 16 + PostGIS | Redis 7  

---

## 1. Architectural Goals & System Constraints

The system is engineered around five non-negotiable architectural invariants:
1. **Write-Heavy Telemetry Decoupled from Read-Heavy Passengers:** 100 buses write 20 pings/sec, while 20,000 students watch maps simultaneously. Reads MUST NEVER query raw GPS tables or hit external Map APIs directly; passengers read strictly from **Redis hot snapshots** and **Socket.IO fan-out rooms**.
2. **Centralized Per-Bus ETA Computation:** ETAs are computed **once per bus ping** (`O(buses)`), never per passenger screen (`O(passengers)`).
3. **Hybrid Telemetry Agnosticism:** Downstream map-matching, ETA, and UI layers never care whether coordinates arrived from a Driver App, an AIS-140 vehicle GPS tracker, or a KCTSL Operator API.
4. **Honest Degraded Operation:** Network partitions, GPS loss, or background OS kills degrade gracefully (`LIVE → LAGGING → STALE → SCHEDULED FALLBACK`) without freezing UIs or faking live buses.
5. **Evolutionary Architecture:** Clean domain boundaries allow running as a **Modular Monolith** in Phase 1–2 (low cost, rapid debugging) and decomposing seamlessly into **Independent Microservices** in Phase 3–4 with zero contract rewrites.

---

## 2. High-Level System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Layer (Ionic + Angular + Capacitor)"]
        PA["Passenger App<br/>(Android / iOS / PWA)<br/>MapLibre + Socket.IO"]
        DA["Driver App<br/>(Android Foreground GPS +<br/>SQLite Offline Queue)"]
        AD["Admin & Fleet Portal<br/>(Angular SPA)<br/>Live Radar + Route Builder"]
    end

    subgraph External["External Fleet Telemetry & Services"]
        OEM["AIS-140 / OEM Bus GPS<br/>(Webhook / TCP / MQTT)"]
        OPAPI["Operator Fleet API<br/>(Scheduled Poller)"]
        FCM["Firebase Cloud Messaging<br/>(Push Alerts)"]
        TILES["Vector Map Tiles CDN<br/>(MapTiler / Ola Maps / Protomaps)"]
        SMS["SMS OTP Gateway<br/>(MSG91 DLT)"]
    end

    subgraph Edge["Edge & Gateway Layer"]
        LB["Cloud Load Balancer + WAF<br/>(TLS 1.3 / Sticky WS)"]
        APIGW["API Gateway / Express BFF<br/>(JWT Auth, RBAC, Rate Limit)"]
        WSGW["Realtime Gateway Cluster<br/>(Socket.IO + Redis Adapter)"]
    end

    subgraph Core["Core Backend Services (Node.js + Express + TS)"]
        ING["Telemetry Ingestion Service<br/>(Normalize, Filter, Failover)"]
        ETA["ETA & Routing Engine<br/>(Map-Match, Geofence, ETA,<br/>Interchange Planner)"]
        CAT["Transit Catalog Service<br/>(Cities, Stops, Routes, Schedules)"]
        FLT["Fleet & Trip Service<br/>(Trips, Drivers, Overrides)"]
        NOTIF["Notification & Alert Worker<br/>(Arrival Watchers, Broadcasts)"]
        ENG["Engagement & Ops Service<br/>(Favourites, Crowd, Complaints)"]
        ID["Identity & Auth Service<br/>(OTP, Driver Device Bind, RBAC)"]
    end

    subgraph Data["Data & Messaging Layer"]
        REDIS[("Redis 7<br/>Streams (Event Bus)<br/>Hashes (Live State)<br/>Geo & Pub/Sub")]
        PG[("PostgreSQL 16 + PostGIS<br/>Master Catalog, Trips,<br/>Partitioned Telemetry History")]
        S3[("Object Storage (S3/R2)<br/>GPX Traces, Complaint Photos,<br/>Cold Telemetry Parquet")]
    end

    PA <-->|"HTTPS REST"| LB
    PA <-->|"WSS Socket.IO"| LB
    PA -->|"Vector Tiles"| TILES
    AD <-->|"HTTPS REST & WSS"| LB
    DA -->|"HTTPS Telemetry Batch & Trip API"| LB
    OEM -->|"Webhook / Bridge"| ING
    OPAPI -->|"Poller"| ING

    LB --> APIGW
    LB --> WSGW

    APIGW --> ID & CAT & FLT & ING & ETA & ENG
    ING -->|"XADD telemetry:stream"| REDIS
    ING -->|"Async Batch Write"| PG

    REDIS -->|"Consumer Group"| ETA
    ETA -->|"Write Live Snapshot & ETAs"| REDIS
    ETA -->|"Publish eta.updated"| REDIS
    ETA -->|"Stop Events"| PG

    REDIS -->|"Pub/Sub Adapter"| WSGW
    REDIS -->|"Consumer Group"| NOTIF
    NOTIF --> FCM
    ID --> SMS

    CAT & FLT & ENG & ID --> PG
    CAT & ENG --> REDIS
    AD --> S3
    ING -.->|"30d Archive"| S3
```

---

## 3. End-to-End Real-Time Telemetry & Tracking Sequence

```mermaid
sequenceDiagram
    autonumber
    participant D as Driver App (Capacitor)
    participant I as Telemetry Ingestion
    participant R as Redis (Streams + State)
    participant E as ETA & Map-Match Engine
    participant W as Socket.IO Gateway
    participant N as Notification Worker
    participant P as Passenger App (Ionic)

    Note over P,W: Passenger opens Bus 101 Live Map
    P->>W: socket.emit('subscribe:trip', { tripId: 'T-101' })
    W->>R: HGETALL live:trip:T-101
    W-->>P: emit('trip:snapshot', { snappedPos, stopEtas, freshness })

    loop Every 5 Seconds (or 15m moved)
        D->>I: POST /v1/telemetry/ping (lat, lng, speed, bearing, ts)
        I->>I: Verify JWT + Trip Ownership + Anomaly Filter
        I->>R: XADD stream:telemetry * payload
        I-->>D: 202 Accepted (ackTs)

        R->>E: Consume stream:telemetry (Consumer Group)
        E->>E: Direction-Aware Snap to Route 101-UP Polyline
        E->>E: Evaluate Stop Geofence (Arrival / Departure)
        E->>E: Recompute Smoothed ETAs for Remaining Stops
        E->>R: HSET live:trip:T-101 & GEOADD live:city:kota:buses
        E->>R: PUBLISH bus:update:T-101 (compact delta)
        E->>R: XADD stream:eta_updates (for Alert Watchers)

        R-->>W: Pub/Sub Fan-out to subscribed Gateway Nodes
        W-->>P: emit('bus:position', { lat, lng, bearing, nextStop, etas })
        P->>P: Animate marker smoothly over 4.5s (rAF lerp)

        R->>N: Consume stream:eta_updates
        alt ETA to Talwandi Circle <= 10 min & Alert Armed
            N->>P: FCM High-Priority Push ("Bus 101 is 10m away!")
        end
    end
```

---

## 4. Deep Dive: Core Engineering Subsystems

### 4.1 Hybrid Telemetry Ingestion & Priority Failover
To realize the **Hybrid Implementation Model** cleanly, all external and internal feeds pass through an adapter layer outputting one canonical event (`NormalizedTelemetryEvent`):
1. **Driver App Adapter (`SOURCE_DRIVER_APP`):** Receives REST JSON single pings or offline SQLite batches (`POST /v1/telemetry/batch`). Validates JWT, device UUID, and active `trip_id`.
2. **Hardware GPS / AIS-140 Adapter (`SOURCE_HARDWARE_GPS`):** Accepts OEM HTTP webhooks or lightweight TCP/MQTT listener packets, maps `imei` / `vehicle_reg` → `bus_id` → current active `trip_id`.
3. **Operator Fleet API Poller (`SOURCE_OPERATOR_API`):** Configurable Node cron worker polling municipal/OEM REST APIs every 5–10 seconds with ETag/delta filtering.

**Ingestion Guardrails:**
- **Out-of-Order Guard:** If `event.device_ts < redis.last_device_ts`, write point directly to cold/historical `telemetry_history` batch queue (preserves accurate trip replay!) **without** overwriting live Redis state or broadcasting backwards jumps.
- **Teleportation & Noise Filter:** Drop pings with `accuracy_m > 60m` or implied jump velocity `distance / delta_t > 120 km/h` (impossible for Kota city buses).
- **Priority Arbitration (BR-08):** If `SOURCE_HARDWARE_GPS` was seen in the last 30s, ignore coordinate overwrites from `SOURCE_DRIVER_APP` while still accepting Driver App trip status, occupancy, and incident clicks.

### 4.2 Direction-Aware Map Matching & Route Snapping
Raw city GPS coordinates jump ±15–40 meters. Simply computing straight-line (Haversine) distance to the next stop fails dramatically on winding Kota roads (e.g., Chambal bridges, Aerodrome Circle loops, one-way corridors).

**Algorithm Pipeline:**
1. Pre-load each published route's `LineString` geometry (and cached dense vertex array with cumulative meters) into the ETA Engine's in-memory LRU cache (invalidated via Redis Pub/Sub whenever Admin republishes a route).
2. Given incoming `(lat, lng, bearing)` and previous `prev_distance_m`:
   - Define a **monotonic search window** along the polyline: `[prev_distance_m - 100m, prev_distance_m + max(400m, delta_t * 30 m/s)]`.
   - Find the candidate point on segments inside this window minimizing perpendicular distance (`lateral_error_m`) **subject to heading alignment** (`|angleDiff(bus_bearing, segment_azimuth)| <= 60°` when `speed > 2.5 m/s`).
   - If `lateral_error_m <= 60m`: Accept snapped `(snapped_lat, snapped_lng, distance_along_route_m)`.
   - If `60m < lateral_error_m <= 150m`: Accept with `low_confidence` flag (common near wide roundabouts/flyovers).
   - If `lateral_error_m > 150m` for **3 consecutive pings**: Transition trip telemetry flag to `OFF_ROUTE`, emit `trip.off_route.detected` to Admin Radar, and fall back to degraded ETA estimation until bus returns within 80m of polyline.

### 4.3 Multi-Factor ETA Prediction Engine (v1 & v2)
Naive `distance / current_speed` breaks whenever a bus stops for 30 seconds at Gumanpura traffic light (`speed = 0 → ETA = ∞`) or accelerates briefly to 55 km/h (`ETA = 2 min`, then bounces back to `9 min`).

**v1 Production Formula (Phase 2):**
For each upcoming stop $k$ along the route:
$$\text{ETA}_k = \sum_{s = c}^{k-1} \frac{d_s}{v_{\text{eff}}(s)} + \sum_{s = c+1}^{k-1} t_{\text{dwell}}(s)$$

Where:
- $d_s$ = remaining distance along the route polyline for segment $s$ (in meters).
- $v_{\text{live\_ema}}$ = Exponential Moving Average of bus moving speed (`α = 0.30`), ignoring stationary periods $< 45\text{s}$ at signals, clamped to $[2.5\text{ m/s}, 16.5\text{ m/s}]$ (`9–60 km/h`).
- $v_{\text{hist}}(s)$ = Baseline segment speed from Admin route timetable (Phase 2) or learned `(route_id, segment_idx, day_type, hour_bucket)` rolling 14-day speed table (Phase 4 v2!).
- **Distance-Weighted Blending:** Near segments trust live speed heavily; distant segments trust historical segment speed heavily:
  $$w = e^{-D_{\text{cum}} / 2500}, \quad v_{\text{eff}}(s) = w \cdot v_{\text{live\_ema}} + (1 - w) \cdot v_{\text{hist}}(s)$$
- $t_{\text{dwell}}(s)$ = Expected boarding/alighting stop dwell time (default `25s` standard stop, `45s` major coaching/hub stop like Talwandi Circle or Allen Sangyan; learned in v2).
- **Congestion Penalty:** If bus remains stationary (`speed < 1 m/s`) outside a stop geofence for `> 45s`, add incremental congestion buffer (`+1s` per stationary second, capped cleanly) so riders see the delay rise smoothly rather than jumping wildly.
- **Anti-Jitter Output Smoothing:** Blend newly calculated $\text{ETA}_k$ with previous published $\text{ETA}_{k,\text{prev}}$ (except when bus enters `AT_STOP` or `APPROACHING < 150m` where it locks directly to `"Arriving"`).

### 4.4 Real-Time WebSocket Fan-Out & Room Partitioning
Using **Socket.IO** with `@socket.io/redis-adapter`, clients subscribe exclusively to narrow rooms:
- `trip:{tripId}` — Passenger actively viewing Bus 101 Live Map & Timeline (receives full 5s position + stop ETAs).
- `route:{routeId}` — Passenger viewing all buses on Route `101-UP` (receives compact position + next-stop summaries for all active trips on that route).
- `stop:{stopId}` — Passenger viewing Talwandi Circle Stop Board (receives ETA updates only for buses approaching `stopId`).
- `city:{cityId}:cell:{geohash5}` — Passenger on Home Map Radar (subscribes to current 5-char geohash + 8 neighbors ≈ 15×15 km viewport, throttled to every 8–10s!).
- `admin:city:{cityId}` — Admin Live Fleet Radar (receives all bus deltas in city batched every 3s).

**Bandwidth & Battery Optimizations:**
- Delta payload compression (< 500 bytes per update).
- Client auto-unsubscribes when Ionic view leaves focus (`ionViewWillLeave`) or app backgrounds > 30s (`App.addListener('appStateChange')`).
- Reconnect jitter + automatic REST snapshot resync upon socket reconnection to eliminate missed stop events.

### 4.5 Multi-Hop Interchange Journey Planner (Direct + 1-Transfer)
Kota's bus network will have ~15–60 directional routes and ~150–400 stops—compact enough to load the entire city's transit graph into **< 10 MB of Node.js memory** per instance!

**Query Execution (< 100ms in-memory + PostGIS):**
1. **Candidate Terminal Stops:** Query PostGIS (`ST_DWithin`) for stops within `800m` of Origin ($S_{\text{orig}}$) and `800m` of Destination ($S_{\text{dest}}$).
2. **Direct Routes Pass:** Find all routes $R$ containing $o \in S_{\text{orig}}$ and $d \in S_{\text{dest}}$ with $\text{seq}(o) < \text{seq}(d)$. Hydrate with live active bus ETAs from Redis `live:route:{routeId}`.
3. **1-Transfer Interchange Pass (Precomputed Transfer Table):**
   - Precompute a materialized table `stop_transfers (from_stop_id, to_stop_id, walk_distance_m, walk_time_sec)` for every pair of stops within `350m` (including same-stop transfers `walk_distance_m = 0`).
   - Using an inverted index `stop_id → [routes]`, intersect routes reachable from $S_{\text{orig}}$ ($R_1$) with routes reaching $S_{\text{dest}}$ ($R_2$) across valid transfer pairs $(t_1, t_2)$ where $\text{seq}_{R_1}(o) < \text{seq}_{R_1}(t_1)$ and $\text{seq}_{R_2}(t_2) < \text{seq}_{R_2}(d)$.
   - Score itineraries by:
     $$\text{Score} = \text{Walk}_{\text{start}} + \text{Wait}_{1} + \text{Ride}_{1} + \text{TransferWalk} + \text{TransferWait} + \text{Ride}_{2} + \text{Walk}_{\text{end}} + \text{TransferPenalty (6 min)}$$
   - Return Top 3 Direct + Top 3 Interchange itineraries (plus any "Faster Alternative" if best direct wait > 20m).

### 4.6 Telemetry Freshness & Ghost Trip State Machine

```mermaid
stateDiagram-v2
    [*] --> LIVE: Trip Started + Valid Ping
    LIVE --> LAGGING: No ping > 30s
    LAGGING --> LIVE: Fresh ping received
    LAGGING --> STALE: No ping > 90s (Amber UI + Admin Alert)
    STALE --> LIVE: Fresh ping received
    STALE --> MANUAL_OVERRIDE: Dispatcher sets manual stop
    MANUAL_OVERRIDE --> LIVE: Fresh GPS resumes
    MANUAL_OVERRIDE --> STALE: 30m override expires
    STALE --> OFFLINE: No ping > 300s (Removed from Live ETA)
    OFFLINE --> LIVE: Fresh ping received
    OFFLINE --> AUTO_COMPLETED: Idle > 30m (or >15m at terminal)
    LIVE --> PAUSED: Driver taps Break/Pause
    PAUSED --> LIVE: Driver taps Resume
    LIVE --> COMPLETED: Driver taps End Trip
    AUTO_COMPLETED --> [*]
    COMPLETED --> [*]
```

---

## 5. Capacity Planning & Load Math

| Scale Tier | Active Buses | GPS Pings/Sec | Concurrent WS Riders | Peak REST RPS | Redis RAM | Postgres Monthly Telemetry Growth (30d rolling) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Kota Pilot** | 25 | 5 /s | 1,500 | 80 RPS | ~256 MB | ~1.8 GB (6M rows/mo) |
| **Tier 2: Kota City-Wide** | 150 | 30 /s | 15,000 | 600 RPS | ~1.5 GB | ~11 GB (36M rows/mo) |
| **Tier 3: Rajasthan 10-City** | 1,500 | 300 /s | 120,000 | 4,500 RPS | ~8 GB (Cluster) | ~110 GB (Partitioned + Timescale compression → ~18 GB) |

**Key Calculation Proof (Kota City-Wide — Tier 2):**
- **Telemetry write volume:** 150 buses × 1 ping / 5s = **30 writes/sec** (trivial for Redis Streams and PostgreSQL batched inserts of 50 rows/sec!).
- **Telemetry history storage:** 150 buses × 16 hrs/day × 720 pings/hr = 1.73M rows/day × ~180 bytes/row ≈ **310 MB/day** → **~9.3 GB / 30 days** (automatically dropped via daily partition rotation after archiving to S3 Parquet!).
- **Socket.IO fan-out:** 15,000 concurrent connections × ~12 KB RAM/socket ≈ **180 MB RAM** per 15K users → easily handled by **2 small Node.js pods** (`2 vCPU / 4 GB RAM` each) with huge headroom.

---

## 6. Security, Privacy & Observability Architecture

### 6.1 Defense-in-Depth Security
- **Transport:** TLS 1.3 enforced at Load Balancer; HSTS enabled; WSS only for WebSockets.
- **Authentication:** Short-lived JWTs (`15 min`, RS256/HS256) + HTTP-only / Secure-Storage rotating Refresh Tokens (`30 days`) with server-side revocation table in Redis.
- **Driver Anti-Spoofing:** Driver JWT tied to `device_uuid` + server validates trip assignment; OEM hardware webhooks authenticated via `X-Webhook-Signature` (HMAC-SHA256) + IP allowlist.
- **Rate Limiting (Redis Token Bucket):**
  - Public Search / Nearby Stops: `60 req/min/IP`
  - OTP Send: `3 req/15 min/phone` + IP cap
  - Driver Telemetry Ping: `1 req/sec/driver` (batch `10 req/min/driver`)
  - Complaint Submit: `5 req/hour/user`
- **Privacy (India DPDP Act 2023):** Passenger coordinates passed to `/stops/nearby` are processed ephemerally and **never written to application logs or databases**. PII (phone numbers) encrypted at rest and masked in Admin logs for non-Super-Admin roles.

### 6.2 Observability & Operational Readiness
- **Structured JSON Logging (`pino`):** Correlation ID (`x-request-id`) propagated across Express, Redis Streams, and Socket.IO.
- **Key Operational Dashboards (Prometheus + Grafana):**
  - `telemetry_ingest_latency_ms` (p50/p95/p99)
  - `active_trips_by_freshness_state` (`LIVE` vs `STALE` vs `OFFLINE`)
  - `eta_prediction_error_seconds` (live accuracy tracker comparing predicted ETA at 10 min out vs. actual geofence arrival!)
  - `socketio_connected_clients` & `event_loop_lag_ms`
  - `redis_stream_consumer_lag` (alert fires if ETA worker lags > 10s!)
- **Error Tracking:** Sentry SDK across Ionic Passenger App, Driver App, Admin Portal, and Node.js services.
- **Backup & Disaster Recovery:** Automated daily PostgreSQL WAL/Point-in-Time Recovery (RPO < 5 min, RTO < 30 min); Redis persistence via AOF (`everysec`) + fast rebuild from Postgres on cold boot.

---

## 7. Deployment Topology (Phase 1–2 vs. Phase 3–4)

- **Phase 1–2 (Lean Cloud Deployment — AWS Mumbai `ap-south-1`):**
  - Docker containers orchestrated via **AWS ECS Fargate** or **Managed Kubernetes / Coolify / DigitalOcean App Platform**.
  - 2× `core-api-service` containers (Modular Monolith Express API + Socket.IO) + 1× `worker-service` (ETA Consumer, Watchdog, Notifications) behind Application Load Balancer.
  - Managed PostgreSQL 16 (PostGIS) + Managed Redis 7 + CloudFront/R2 for Angular Admin Portal & Passenger PWA.
- **Phase 3–4 (Full Microservices Auto-Scaling):**
  - Dedicated horizontal auto-scaling groups for `realtime-gateway` (scales on active WebSocket connections), `telemetry-ingestion` (scales on ingress RPS), `eta-routing-engine` (scales on Redis Stream consumer lag), and stateless REST microservices behind NGINX / Kong / Express API Gateway.
