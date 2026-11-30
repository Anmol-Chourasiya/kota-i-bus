# Kota Live Bus Tracker — Microservices Architecture & Event-Driven Blueprint

**Document ID:** `KBT-MS-006`  
**Version:** 1.0  
**Runtime:** Node.js 22 LTS + Express.js + TypeScript  
**Event Backbone:** Redis Streams (Phase 1–3) → Kafka / Redpanda / RabbitMQ (Phase 4 Multi-City Scale via `EventBus` abstraction)  

---

## 1. Pragmatic Evolution Strategy: Modular Monolith → Microservices

A common failure mode for early transit startups is spinning up 10 separate Kubernetes microservices on Day 1 for 30 buses—burning weeks on distributed tracing, CI/CD drift, and network debugging before shipping a single live bus to Kota commuters.

**Our FDE Architecture Strategy:**
1. **Strict Bounded Contexts from Commit 1:** Inside the Node/Express monorepo (`apps/api` + `packages/services/*`), every microservice below is authored as an **isolated Express Router + Domain Module** with its **own PostgreSQL schema** (e.g., `catalog.*`, `fleet.*`, `auth.*`, `engagement.*`) and **zero cross-schema SQL joins**. Cross-module communication happens **only** via typed service interfaces or the `EventBus` interface.
2. **Phase 1–2 Deployment (2 Runtime Units):**
   - `kota-api` (hosts API Gateway + Catalog + Fleet + Identity + Engagement + Ingestion + Realtime Socket.IO)
   - `kota-worker` (hosts ETA Engine Consumer + Stale Watchdog + Notification Consumer + Historical Aggregator)
3. **Phase 3–4 Independent Extraction (Zero Code Rewrite):** Because every module is decoupled behind HTTP/Event interfaces and private DB schemas, extracting `realtime-gateway`, `telemetry-ingestion`, and `eta-routing-engine` into standalone Node/Express containers takes **a single Dockerfile + entrypoint swap**—scaling hot paths independently as ridership surges.

---

## 2. Microservices Landscape & Bounded Context Map

```mermaid
flowchart LR
    subgraph Edge["Edge Layer"]
        GW["0. api-gateway<br/>(Express BFF / NGINX)"]
        RT["7. realtime-gateway-service<br/>(Socket.IO Cluster)"]
    end

    subgraph CoreServices["Domain Microservices (Node.js + Express + TS)"]
        ID["1. identity-auth-service<br/>(Schema: auth)"]
        CAT["2. transit-catalog-service<br/>(Schema: catalog)"]
        FLT["3. fleet-trip-service<br/>(Schema: fleet)"]
        ING["4. telemetry-ingestion-service<br/>(Schema: telemetry)"]
        ETA["5. eta-routing-engine-service<br/>(In-Mem Graph + Redis)"]
        NOTIF["6. notification-alert-service<br/>(Schema: alerts)"]
        ENG["8. engagement-ops-service<br/>(Schema: engagement)"]
        ANA["9. analytics-reporting-service<br/>(Schema: analytics)"]
    end

    BUS[["Event Bus<br/>(Redis Streams / PubSub → Kafka)"]]

    GW --> ID & CAT & FLT & ING & ETA & ENG & NOTIF & ANA
    ING -->|"telemetry.location.received"| BUS
    FLT -->|"trip.started / ended / override"| BUS
    CAT -->|"catalog.route.published"| BUS
    ENG -->|"bus.occupancy.updated"| BUS

    BUS --> ETA
    ETA -->|"eta.updated / bus.stop.*"| BUS
    BUS --> RT
    BUS --> NOTIF
    BUS --> ANA
```

---

## 3. Complete Microservices Catalog

### 0. `api-gateway` (Edge Router & BFF)
- **Role:** Single HTTPS entrypoint (`https://api.kotabus.in/v1/*`). Handles TLS termination, JWT signature verification, role extraction (`x-user-id`, `x-user-role`, `x-city-id`), distributed rate limiting, request ID injection (`x-correlation-id`), response compression (`gzip/brotli`), and Mobile BFF aggregation (e.g., `/v1/bff/home` combining Nearby Stops + Saved Favourites + Active Service Alerts in 1 mobile round-trip!).
- **Stack:** Express Gateway / Fastify / NGINX + Redis rate limiter.
- **Scaling Axis:** CPU / Ingress RPS (stateless).

---

### 1. `identity-auth-service`
- **Bounded Context:** Authentication, authorization, device security, and session lifecycle.
- **Owned Schema (`auth`):** `users`, `admin_users`, `refresh_tokens`, `otp_challenges`, `driver_devices`, `fcm_tokens`.
- **Core Responsibilities:**
  - Guest session token issuance (optional rate-limit tracking without login).
  - Passenger Phone OTP (`+91` via MSG91) & Google OAuth verification.
  - Driver Phone + PIN login with strict `device_uuid` binding & Admin unbind capability.
  - Admin RBAC (`SUPER_ADMIN`, `FLEET_MANAGER`, `DISPATCHER`, `AUDITOR`).
  - Push notification FCM token registry (`POST /v1/auth/fcm-token`).
- **Events Published:** `user.registered`, `driver.device.unbound`.
- **Failure Mode:** If down, existing valid 15-min JWTs continue working across all other services (stateless RS256 public key verification at Gateway).

---

### 2. `transit-catalog-service`
- **Bounded Context:** Authoritative static transit network definition (GTFS-compatible).
- **Owned Schema (`catalog`):** `cities`, `buses`, `stops`, `routes`, `route_stops`, `schedules`, `stop_transfers`.
- **Core Responsibilities:**
  - Multi-city configuration & geographic bounding boxes.
  - CRUD for Buses (including `external_device_id` for hardware GPS mapping), Stops (PostGIS points + bilingual names + aliases + geofence radius), Directional Routes (`UP`/`DOWN`, LineString polylines, GPX parser), Ordered `route_stops` with precomputed cumulative distance, and Timetables.
  - Precomputation of `stop_transfers` (all stop pairs within `350m` walk distance) whenever stops change.
  - Versioned compact city snapshot generator (`GET /v1/catalog/kota/bundle`) cached in Redis + CDN for Passenger App offline mode.
  - Fuzzy trigram search (`pg_trgm`) for stops, coaching landmarks, and bus numbers.
  - GTFS `.zip` exporter.
- **Events Published:** `catalog.route.published`, `catalog.stops.updated`, `catalog.bus.updated`.
- **Scaling Axis:** Heavy read caching in Redis (99% cache hit rate); low write rate.

---

### 3. `fleet-trip-service`
- **Bounded Context:** Live operational dispatch, drivers, trip lifecycle, and manual fallback control.
- **Owned Schema (`fleet`):** `drivers`, `trips`, `trip_overrides`, `trip_incidents`, `audit_logs`.
- **Core Responsibilities:**
  - Driver CRUD & default bus/route assignment.
  - Enforcing Trip State Machine (`SCHEDULED → IN_PROGRESS ↔ PAUSED → COMPLETED | AUTO_COMPLETED | BREAKDOWN | CANCELLED`).
  - Enforcing **BR-02** (atomic PostgreSQL partial unique index ensuring max 1 active trip per `bus_id`).
  - Handling Driver 1-tap incident reports (`HEAVY_TRAFFIC`, `BREAKDOWN`, `DIVERTED`, `SOS`).
  - Handling Admin Manual Override (`MANUAL_TRACKING` stop position, force-end trip) with immutable audit trail.
  - Exposing fast active trip lookup cached in Redis (`active:bus:{busId} → tripId`) for Hardware GPS auto-binding.
- **Events Published:** `trip.started`, `trip.paused`, `trip.resumed`, `trip.ended`, `trip.incident.reported`, `trip.override.applied`.

---

### 4. `telemetry-ingestion-service`
- **Bounded Context:** High-throughput, resilient ingestion of raw location signals from all hybrid sources.
- **Owned Schema (`telemetry`):** `telemetry_history` (PostgreSQL daily range-partitioned / TimescaleDB hypertable), `telemetry_anomalies`.
- **Core Responsibilities:**
  - Exposes `POST /v1/telemetry/ping` and `POST /v1/telemetry/batch` (for Driver App offline SQLite sync).
  - Hosts pluggable external adapters: `AIS140WebhookAdapter`, `OperatorApiPollerAdapter`, `MqttBridgeAdapter`.
  - Performs fast validation: schema check, speed/teleportation filter (> 120 km/h drop), accuracy threshold (> 60m drop), and BR-08 multi-source priority arbitration (`HARDWARE_GPS > OPERATOR_API > DRIVER_APP`).
  - Appends normalized events to `stream:telemetry` (Redis Streams) in **< 20ms**.
  - Buffers raw pings in memory and flushes asynchronously into `telemetry_history` every 2 seconds (or 100 rows) using PostgreSQL `COPY` / multi-row `INSERT` to minimize DB IOPS.
  - Runs the **Stale Telemetry Watchdog** (every 30s) transitioning trips `LIVE → LAGGING → STALE → OFFLINE` and triggering `AUTO_COMPLETED` on idle ghost trips.
- **Events Published:** `telemetry.location.received`, `telemetry.stale.detected`, `telemetry.recovered`.
- **Scaling Axis:** Horizontal stateless pods behind LB; isolated from passenger web traffic so GPS ingestion never slows down during peak commuter surges.

---

### 5. `eta-routing-engine-service`
- **Bounded Context:** Geospatial intelligence — map matching, stop geofencing, live ETA calculation, and journey/interchange planning.
- **Owned Storage:** In-memory Route Geometry & Transit Graph Cache + Redis Live Snapshots (`live:trip:*`, `live:stop:*`, `live:city:*:buses`) + `fleet.trip_stop_events` (written via async repository/event) + `analytics.segment_speed_profiles` (read-only).
- **Core Responsibilities:**
  - **Stream Consumer (`group:eta-engine`):** Consumes `stream:telemetry` partitioned by `trip_id` (ensuring ordered per-trip processing!).
  - **Map Matcher:** Snaps raw lat/lng to active route polyline using direction-aware monotonic projection; detects `OFF_ROUTE` excursions.
  - **Stop Progress Tracker:** Evaluates stop geofences (`APPROACHING`, `AT_STOP`, `DEPARTED`), logs actual arrival/departure timestamps, and handles skipped-stop backfilling.
  - **ETA Calculator (v1 & v2):** Computes smooth per-stop ETAs & schedule delay minutes; updates Redis hashes (`live:trip:{tripId}`), Redis Geo (`live:city:{cityId}:buses`), and Stop arrival sorted sets (`live:stop:{stopId}:arrivals`).
  - **Journey & Interchange API (`POST /v1/routing/plan`):** Computes Direct routes, 1-Transfer Interchange itineraries, and Faster Alternative recommendations combining in-memory city graph with Redis live ETAs in < 100ms.
- **Events Published:** `eta.updated`, `bus.stop.arrived`, `bus.stop.departed`, `trip.off_route.detected`, `trip.delay.detected`.
- **Scaling Axis:** Horizontal worker instances using Redis Stream Consumer Groups (or Kafka partitions keyed by `trip_id`).

---

### 6. `notification-alert-service`
- **Bounded Context:** Proactive commuter arrival alerts & administrative service disruption broadcasts.
- **Owned Schema (`alerts`):** `arrival_alerts`, `service_alerts`, `notification_logs`.
- **Core Responsibilities:**
  - Manages user-armed arrival alerts (`POST /v1/alerts/arrival`: e.g., *"Notify when Bus 101 ≤ 10 min from Talwandi Circle"*, max 5 active/user).
  - Maintains a fast Redis index `alerts:watching:trip:{tripId}` and `alerts:watching:stop:{stopId}`.
  - Consumes `eta.updated` stream: evaluates armed alerts in O(1) memory lookup, fires exactly-once FCM push via atomic Redis lock (`SETNX alert:fired:{alertId}`), and marks DB alert `TRIGGERED`.
  - Manages Admin Service Alerts (Diversions, Breakdowns, Route Suspensions, City Broadcasts) with bilingual EN/HI messages, active scheduling, and fan-out FCM topic/batch dispatch to affected Favourite holders.
- **Failure Mode:** Isolated from core tracking; if FCM slows down, retry queue with exponential backoff + DLQ prevents blocking ETA computation.

---

### 7. `realtime-gateway-service`
- **Bounded Context:** Persistent bidirectional WebSocket connections and fan-out broadcasting.
- **Owned Storage:** Ephemeral in-memory Socket room maps + Redis Pub/Sub via `@socket.io/redis-adapter`.
- **Core Responsibilities:**
  - Dedicated Node.js + Socket.IO cluster optimized for high open file descriptors (`ulimit -n 65536`) and low event-loop lag.
  - Authenticates connections (allows anonymous `guest` sockets with rate limits; validates JWT for `admin` rooms).
  - Manages room joins/leaves (`trip:*`, `route:*`, `stop:*`, `city:*:cell:*`, `admin:city:*`).
  - Immediately delivers initial live state snapshot from Redis upon room join so passenger UI never waits 5s for the next tick.
  - Subscribes to Redis Pub/Sub channels published by `eta-routing-engine` and `fleet-trip-service` and pushes throttled compact delta packets to subscribed clients.
- **Scaling Axis:** Scales purely on concurrent WebSocket connections (~10,000–15,000 sockets per 2 vCPU / 4 GB container).

---

### 8. `engagement-ops-service`
- **Bounded Context:** Commuter personalization, crowd signals, grievance redressal, and personal trip history.
- **Owned Schema (`engagement`):** `user_favorites`, `occupancy_reports`, `complaints`, `user_trip_history`.
- **Core Responsibilities:**
  - Favourites CRUD (Stops, Routes, Saved O-D Commutes) + Guest-to-Authenticated merge endpoint.
  - Occupancy Aggregation: Combines authoritative Driver 1-tap toggle (`weight = 1.0`) with nearby rider confirmations (`weight = 0.35`, verified within 100m of bus) with automatic 20-minute / 5-stop decay (BR-07), updating Redis `live:trip:{tripId}` occupancy fields.
  - Complaints & Feedback workflow: Captures category, description, optional S3 photo URL, and automatically attaches live bus GPS snapshot at submission time; enforces 15-min anti-spam throttling (BR-10); handles Admin triage status transitions & triggers resolution notifications.
  - Commuter Trip History storage & DPDP clear-history endpoint.
- **Events Published:** `bus.occupancy.updated`, `complaint.created`, `complaint.resolved`.

---

### 9. `analytics-reporting-service` (Phase 4)
- **Bounded Context:** Fleet KPIs, historical speed learning (ETA v2), and municipal authority reporting.
- **Owned Schema (`analytics`):** `daily_route_metrics`, `daily_bus_uptime`, `segment_speed_profiles`, `od_search_logs`.
- **Core Responsibilities:**
  - Consumes `trip.ended`, `bus.stop.arrived`, `bus.stop.departed`, `telemetry.stale.detected`, and anonymized O-D search events asynchronously.
  - Nightly batch jobs compute:
    1. `segment_speed_profiles (route_id, segment_idx, day_type, hour_bucket)` feeding ETA Engine v2.
    2. `ETA Accuracy Audit` (MAE & p90 error comparing logged predictions vs. actual geofence arrivals).
    3. Daily Trips Completed vs. Scheduled, Driver GPS Uptime %, and Underserved Corridor Demand Heatmaps.
  - Serves Admin dashboard charts and streams CSV/PDF exports without touching live transactional tables.

---

## 4. Inter-Service Communication Matrix

| Caller / Producer | Target / Consumer | Protocol | Pattern | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| Mobile / Admin Clients | `api-gateway` | HTTPS REST / JSON | Sync Request-Response | Search, CRUD, Auth, Trip Start/End, Telemetry |
| Mobile / Admin Clients | `realtime-gateway` | WSS (Socket.IO) | Persistent Pub/Sub | Live bus markers, timelines, Admin fleet radar |
| `telemetry-ingestion` | `eta-routing-engine` | Redis Streams (`stream:telemetry`) | Async Consumer Group | Ordered GPS processing decoupled from HTTP response |
| `eta-routing-engine` | `realtime-gateway` | Redis Pub/Sub (`bus:update:*`) | Async Fire-and-Forget | Sub-second fan-out to thousands of WebSocket clients |
| `eta-routing-engine` | `notification-alert` | Redis Streams (`stream:eta_updates`) | Async Consumer Group | Evaluate armed passenger arrival alerts |
| `fleet-trip-service` | `eta-routing-engine` & `realtime-gateway` | Redis Streams (`stream:trip_events`) | Async Event | Trip start/end/breakdown/override state sync |
| `transit-catalog` | `eta-routing-engine` | Redis Pub/Sub (`catalog:invalidated`) | Async Cache Bust | Hot-reload route polylines & transfer graph |
| `api-gateway` (BFF) | `catalog` + `eta` + `engagement` | Internal HTTP / In-Process TS Call | Parallel `Promise.all` | Single-hop Home Screen hydration |

---

## 5. Canonical Domain Event Catalog (JSON Schemas)

Every event includes a standard envelope (`eventId`, `eventType`, `version`, `timestamp`, `cityId`, `correlationId`).

### 5.1 `telemetry.location.received` (Stream: `stream:telemetry`)
```json
{
  "eventId": "evt_01JDR8X9A2K1",
  "eventType": "telemetry.location.received",
  "version": 1,
  "timestamp": "2026-11-29T04:42:10.420Z",
  "cityId": "kota",
  "payload": {
    "tripId": "trp_9821",
    "busId": "bus_101",
    "routeId": "rt_101_up",
    "source": "SOURCE_DRIVER_APP",
    "lat": 25.148912,
    "lng": 75.849201,
    "speedMps": 6.4,
    "bearing": 42.5,
    "accuracyM": 8.2,
    "batteryPct": 78,
    "deviceTimestamp": "2026-11-29T04:42:09.800Z"
  }
}
```

### 5.2 `eta.updated` (Pub/Sub: `bus:update:{tripId}` & Stream: `stream:eta_updates`)
```json
{
  "eventId": "evt_01JDR8X9B8Z4",
  "eventType": "eta.updated",
  "version": 1,
  "timestamp": "2026-11-29T04:42:10.510Z",
  "cityId": "kota",
  "payload": {
    "tripId": "trp_9821",
    "busId": "bus_101",
    "busNumber": "101",
    "routeId": "rt_101_up",
    "freshness": "LIVE",
    "snappedLat": 25.148940,
    "snappedLng": 75.849188,
    "bearing": 43.0,
    "speedKmh": 23.0,
    "distanceAlongRouteM": 3420,
    "lastDepartedStopId": "stp_allen_sangyan",
    "nextStopId": "stp_indra_vihar",
    "delayStatus": "SLIGHT_DELAY",
    "delayMinutes": 4,
    "occupancy": "MODERATE",
    "offRoute": false,
    "upcomingEtas": [
      { "stopId": "stp_indra_vihar", "etaSeconds": 180, "expectedArrivalIso": "2026-11-29T04:45:10Z" },
      { "stopId": "stp_gumanpura", "etaSeconds": 420, "expectedArrivalIso": "2026-11-29T04:49:10Z" },
      { "stopId": "stp_railway_stn", "etaSeconds": 1020, "expectedArrivalIso": "2026-11-29T04:59:10Z" }
    ]
  }
}
```

### 5.3 `bus.stop.departed` (Stream: `stream:stop_events`)
```json
{
  "eventId": "evt_01JDR8W1C9Q0",
  "eventType": "bus.stop.departed",
  "version": 1,
  "timestamp": "2026-11-29T04:39:02.100Z",
  "cityId": "kota",
  "payload": {
    "tripId": "trp_9821",
    "routeId": "rt_101_up",
    "stopId": "stp_allen_sangyan",
    "stopSequence": 2,
    "arrivedAt": "2026-11-29T04:38:20.000Z",
    "departedAt": "2026-11-29T04:39:02.000Z",
    "dwellSeconds": 42,
    "scheduledArrival": "2026-11-29T04:35:00.000Z",
    "delaySeconds": 200
  }
}
```

### 5.4 `service.alert.published` (Stream: `stream:alerts`)
```json
{
  "eventId": "evt_01JDR901M7X2",
  "eventType": "service.alert.published",
  "version": 1,
  "timestamp": "2026-11-29T04:45:00.000Z",
  "cityId": "kota",
  "payload": {
    "alertId": "alrt_402",
    "scope": "ROUTE",
    "targetRouteIds": ["rt_101_up", "rt_101_down"],
    "severity": "WARNING",
    "titleEn": "Route 101 Temporary Diversion",
    "titleHi": "रूट 101 अस्थायी मार्ग परिवर्तन",
    "bodyEn": "Diverted via Chawani Circle due to road repair near Gumanpura. Expect +10 min delay.",
    "bodyHi": "गुमानपुरा के पास सड़क मरम्मत के कारण छावनी सर्कल से मार्ग परिवर्तित। ~10 मिनट देरी संभावित।",
    "sendPush": true,
    "expiresAt": "2026-11-29T12:00:00.000Z"
  }
}
```

---

## 6. Distributed Resilience & Reliability Patterns

1. **Idempotent Ingestion & Processing:** Every Driver ping carries `(tripId, deviceTimestamp)` and every critical POST (`POST /v1/trips/start`, `POST /v1/complaints`) accepts an `Idempotency-Key` header cached in Redis for 24 hours so mobile retries on flaky Kota 4G never create duplicate trips or complaints.
2. **Dead Letter Streams (DLQ):** If `eta-routing-engine` or `notification-alert-service` fails to process a Redis Stream message after 3 retries (e.g., corrupted payload), it moves the message to `stream:dlq:{service}` and increments a Prometheus alert counter—never blocking the consumer group.
3. **Circuit Breakers (`opossum`):** All external dependencies (SMS OTP gateway, FCM Push API, Operator Third-Party GPS API, OSRM router) are wrapped in circuit breakers (open after 50% error rate in 10s, half-open retry after 30s) with clean fallbacks.
4. **Transactional Outbox (Critical State Changes):** Trip start/end and manual overrides write to PostgreSQL and an `outbox_events` table in the **same ACID transaction**; a lightweight poller publishes to Redis Streams ensuring zero lost trip lifecycle events on crash.
5. **Graceful Shutdown (`SIGTERM`):** On container redeploy, Express stops accepting new HTTP traffic, flushes buffered telemetry batches to Postgres, emits a `server:reconnect` hint to Socket.IO clients (with random 1–5s reconnect jitter to prevent thundering herd), and drains in-flight requests cleanly.
