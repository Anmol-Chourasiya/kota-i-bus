# Kota Live Bus Tracker — Low-Level Design (LLD), Modules, Database Schemas & API Contracts

**Document ID:** `KBT-LLD-007`  
**Version:** 1.0  
**Frontend Stack:** Nx Monorepo — Ionic 8 + Angular 18+ (Standalone Components + Signals) + Capacitor 6 + MapLibre GL  
**Backend Stack:** Node.js 22 LTS + Express.js + TypeScript + Zod + Prisma/Knex (with raw PostGIS SQL) + Socket.IO + Redis (`ioredis`)  

---

## 1. Database Low-Level Design (PostgreSQL 16 + PostGIS)

### 1.1 Entity-Relationship Diagram

```mermaid
erDiagram
    CITIES ||--o{ BUSES : owns
    CITIES ||--o{ STOPS : owns
    CITIES ||--o{ ROUTES : owns
    CITIES ||--o{ DRIVERS : employs
    ROUTES ||--|{ ROUTE_STOPS : contains
    STOPS ||--o{ ROUTE_STOPS : mapped_in
    ROUTES ||--o{ SCHEDULES : has
    BUSES ||--o{ TRIPS : executes
    DRIVERS ||--o{ TRIPS : operates
    ROUTES ||--o{ TRIPS : runs_on
    TRIPS ||--o{ TRIP_STOP_EVENTS : logs
    TRIPS ||--o{ TELEMETRY_HISTORY : records
    TRIPS ||--o{ TRIP_OVERRIDES : adjusted_by
    USERS ||--o{ USER_FAVORITES : saves
    USERS ||--o{ ARRIVAL_ALERTS : arms
    USERS ||--o{ COMPLAINTS : files
    BUSES ||--o{ COMPLAINTS : reported_against
```

### 1.2 Core Production SQL DDL (PostGIS + Multi-City + Trigram Search)

```sql
-- Extensions required on PostgreSQL 16+
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Logical schemas mirroring Microservice Bounded Contexts
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS catalog;
CREATE SCHEMA IF NOT EXISTS fleet;
CREATE SCHEMA IF NOT EXISTS telemetry;
CREATE SCHEMA IF NOT EXISTS alerts;
CREATE SCHEMA IF NOT EXISTS engagement;
CREATE SCHEMA IF NOT EXISTS analytics;

-- =========================================================
-- 1. CATALOG SCHEMA (transit-catalog-service)
-- =========================================================
CREATE TABLE catalog.cities (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code            VARCHAR(32) UNIQUE NOT NULL,       -- e.g., 'KOTA', 'JAIPUR'
    name_en         VARCHAR(100) NOT NULL,
    name_hi         VARCHAR(100) NOT NULL,
    timezone        VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    center_point    GEOGRAPHY(Point, 4326) NOT NULL,
    bounds          GEOMETRY(Polygon, 4326),
    catalog_version INT NOT NULL DEFAULT 1,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE catalog.buses (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    city_id             UUID NOT NULL REFERENCES catalog.cities(id),
    bus_number          VARCHAR(32) NOT NULL,          -- Display code: '101', 'E-04'
    registration_no     VARCHAR(32) NOT NULL,          -- 'RJ-20-PA-4102'
    bus_type            VARCHAR(24) NOT NULL CHECK (bus_type IN ('ELECTRIC_AC', 'ELECTRIC_NON_AC', 'CNG', 'MINI')),
    seating_capacity    SMALLINT NOT NULL DEFAULT 36,
    standing_capacity   SMALLINT NOT NULL DEFAULT 20,
    external_device_id  VARCHAR(128),                  -- AIS-140 IMEI / OEM Vehicle ID
    status              VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'MAINTENANCE', 'RETIRED')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (city_id, registration_no),
    UNIQUE (external_device_id)
);

CREATE TABLE catalog.stops (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    city_id             UUID NOT NULL REFERENCES catalog.cities(id),
    stop_code           VARCHAR(32) NOT NULL,          -- 'KT-TAL-01'
    name_en             VARCHAR(150) NOT NULL,
    name_hi             VARCHAR(150) NOT NULL,
    aliases             TEXT[] NOT NULL DEFAULT '{}',  -- '{Allen Sangyan, Talwandi Circle}'
    search_vector_text  TEXT GENERATED ALWAYS AS (
                            LOWER(name_en || ' ' || name_hi || ' ' || COALESCE(array_to_string(aliases, ' '), ''))
                        ) STORED,
    location            GEOGRAPHY(Point, 4326) NOT NULL,
    road_direction_hint VARCHAR(80),                   -- 'Towards Railway Station'
    geofence_radius_m   SMALLINT NOT NULL DEFAULT 45,
    is_major_hub        BOOLEAN NOT NULL DEFAULT FALSE,
    default_dwell_sec   SMALLINT NOT NULL DEFAULT 25,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (city_id, stop_code)
);

CREATE INDEX idx_stops_location_gist ON catalog.stops USING GIST (location);
CREATE INDEX idx_stops_search_trgm   ON catalog.stops USING GIN (search_vector_text gin_trgm_ops);

CREATE TABLE catalog.routes (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    city_id             UUID NOT NULL REFERENCES catalog.cities(id),
    route_code          VARCHAR(32) NOT NULL,          -- '101-UP', '101-DOWN'
    display_number      VARCHAR(16) NOT NULL,          -- '101'
    direction           VARCHAR(8) NOT NULL CHECK (direction IN ('UP', 'DOWN', 'LOOP')),
    pair_route_id       UUID REFERENCES catalog.routes(id), -- Instant Return-Trip Flip link!
    name_en             VARCHAR(180) NOT NULL,
    name_hi             VARCHAR(180) NOT NULL,
    origin_stop_id      UUID NOT NULL REFERENCES catalog.stops(id),
    destination_stop_id UUID NOT NULL REFERENCES catalog.stops(id),
    polyline            GEOMETRY(LineString, 4326) NOT NULL,
    total_distance_m    INT NOT NULL,
    avg_duration_min    SMALLINT NOT NULL,
    publish_status      VARCHAR(16) NOT NULL DEFAULT 'DRAFT'
                        CHECK (publish_status IN ('DRAFT', 'REVIEW', 'PUBLISHED', 'ARCHIVED')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (city_id, route_code)
);

CREATE INDEX idx_routes_polyline_gist ON catalog.routes USING GIST (polyline);
CREATE INDEX idx_routes_city_pub      ON catalog.routes (city_id, publish_status);

CREATE TABLE catalog.route_stops (
    route_id                UUID NOT NULL REFERENCES catalog.routes(id) ON DELETE CASCADE,
    stop_id                 UUID NOT NULL REFERENCES catalog.stops(id),
    stop_sequence           SMALLINT NOT NULL,         -- 1, 2, 3... strictly monotonic
    distance_from_start_m   INT NOT NULL,              -- Computed via ST_LineLocatePoint * total_distance_m
    expected_offset_sec     INT NOT NULL,              -- Scheduled travel time from origin stop
    expected_dwell_sec      SMALLINT NOT NULL DEFAULT 25,
    PRIMARY KEY (route_id, stop_sequence),
    UNIQUE (route_id, stop_id, stop_sequence)
);

CREATE INDEX idx_route_stops_stop_id ON catalog.route_stops (stop_id);

CREATE TABLE catalog.stop_transfers (
    from_stop_id    UUID NOT NULL REFERENCES catalog.stops(id) ON DELETE CASCADE,
    to_stop_id      UUID NOT NULL REFERENCES catalog.stops(id) ON DELETE CASCADE,
    walk_distance_m SMALLINT NOT NULL,
    walk_time_sec   SMALLINT NOT NULL,
    PRIMARY KEY (from_stop_id, to_stop_id)
);

CREATE TABLE catalog.schedules (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    route_id            UUID NOT NULL REFERENCES catalog.routes(id) ON DELETE CASCADE,
    day_mask            SMALLINT NOT NULL DEFAULT 127, -- Bitmask Mon=1..Sun=64
    start_time_local    TIME NOT NULL,                 -- '06:00:00'
    end_time_local      TIME NOT NULL,                 -- '22:00:00'
    headway_minutes     SMALLINT,                      -- Null if explicit departure list used
    explicit_departures TIME[],
    is_active           BOOLEAN NOT NULL DEFAULT TRUE
);

-- =========================================================
-- 2. AUTH & FLEET SCHEMAS (identity-auth & fleet-trip)
-- =========================================================
CREATE TABLE auth.users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    phone_e164      VARCHAR(20) UNIQUE,
    google_sub      VARCHAR(128) UNIQUE,
    display_name    VARCHAR(100),
    preferred_lang  VARCHAR(8) NOT NULL DEFAULT 'en',
    default_city_id UUID REFERENCES catalog.cities(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at   TIMESTAMPTZ
);

CREATE TABLE auth.admin_users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(160) UNIQUE NOT NULL,
    password_hash   TEXT NOT NULL,
    full_name       VARCHAR(100) NOT NULL,
    role            VARCHAR(24) NOT NULL CHECK (role IN ('SUPER_ADMIN', 'FLEET_MANAGER', 'DISPATCHER', 'AUDITOR')),
    city_id         UUID REFERENCES catalog.cities(id), -- Null only for SUPER_ADMIN
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE auth.fcm_tokens (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    device_uuid     VARCHAR(128) NOT NULL,
    platform        VARCHAR(16) NOT NULL CHECK (platform IN ('ANDROID', 'IOS', 'WEB')),
    fcm_token       TEXT UNIQUE NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE fleet.drivers (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    city_id         UUID NOT NULL REFERENCES catalog.cities(id),
    full_name       VARCHAR(120) NOT NULL,
    phone_e164      VARCHAR(20) UNIQUE NOT NULL,
    pin_hash        TEXT NOT NULL,
    bound_device_id VARCHAR(128),                      -- Enforces device anti-spoofing
    default_bus_id  UUID REFERENCES catalog.buses(id),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE fleet.trips (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    city_id                 UUID NOT NULL REFERENCES catalog.cities(id),
    bus_id                  UUID NOT NULL REFERENCES catalog.buses(id),
    route_id                UUID NOT NULL REFERENCES catalog.routes(id),
    driver_id               UUID REFERENCES fleet.drivers(id),
    status                  VARCHAR(24) NOT NULL
                            CHECK (status IN ('IN_PROGRESS', 'PAUSED', 'COMPLETED', 'AUTO_COMPLETED', 'BREAKDOWN', 'CANCELLED')),
    telemetry_source        VARCHAR(24) NOT NULL DEFAULT 'SOURCE_DRIVER_APP',
    scheduled_start_at      TIMESTAMPTZ,
    actual_start_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actual_end_at           TIMESTAMPTZ,
    current_occupancy       VARCHAR(16) NOT NULL DEFAULT 'UNKNOWN'
                            CHECK (current_occupancy IN ('UNKNOWN', 'LOW', 'MODERATE', 'HIGH')),
    occupancy_updated_at    TIMESTAMPTZ,
    delay_minutes           SMALLINT NOT NULL DEFAULT 0,
    total_distance_km       NUMERIC(7,2) DEFAULT 0,
    end_reason              VARCHAR(64)
);

-- BR-02: Enforce strictly ONE active trip per physical bus at the DB level!
CREATE UNIQUE INDEX uq_one_active_trip_per_bus
    ON fleet.trips (bus_id)
    WHERE status IN ('IN_PROGRESS', 'PAUSED');

CREATE INDEX idx_trips_city_status ON fleet.trips (city_id, status);
CREATE INDEX idx_trips_route_active ON fleet.trips (route_id) WHERE status IN ('IN_PROGRESS', 'PAUSED');

CREATE TABLE fleet.trip_stop_events (
    trip_id             UUID NOT NULL REFERENCES fleet.trips(id) ON DELETE CASCADE,
    stop_id             UUID NOT NULL REFERENCES catalog.stops(id),
    stop_sequence       SMALLINT NOT NULL,
    scheduled_arrival   TIMESTAMPTZ,
    actual_arrival_at   TIMESTAMPTZ,
    actual_departure_at TIMESTAMPTZ,
    dwell_seconds       SMALLINT,
    status              VARCHAR(16) NOT NULL DEFAULT 'UPCOMING'
                        CHECK (status IN ('UPCOMING', 'APPROACHING', 'AT_STOP', 'DEPARTED', 'SKIPPED')),
    PRIMARY KEY (trip_id, stop_sequence)
);

CREATE TABLE fleet.trip_overrides (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id         UUID NOT NULL REFERENCES fleet.trips(id),
    admin_user_id   UUID NOT NULL REFERENCES auth.admin_users(id),
    override_type   VARCHAR(24) NOT NULL CHECK (override_type IN ('MANUAL_STOP', 'BREAKDOWN', 'DIVERTED', 'FORCE_END')),
    stop_id         UUID REFERENCES catalog.stops(id),
    reason          TEXT NOT NULL,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =========================================================
-- 3. TELEMETRY HISTORY (Daily Partitioned — 30d Hot Retention)
-- =========================================================
CREATE TABLE telemetry.telemetry_history (
    trip_id         UUID NOT NULL,
    bus_id          UUID NOT NULL,
    city_id         UUID NOT NULL,
    source          VARCHAR(24) NOT NULL,
    raw_lat         DOUBLE PRECISION NOT NULL,
    raw_lng         DOUBLE PRECISION NOT NULL,
    snapped_lat     DOUBLE PRECISION,
    snapped_lng     DOUBLE PRECISION,
    speed_mps       REAL,
    bearing         REAL,
    accuracy_m      REAL,
    battery_pct     SMALLINT,
    device_ts       TIMESTAMPTZ NOT NULL,
    ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
) PARTITION BY RANGE (device_ts);

-- Example daily partition (automated via pg_partman or Node cron job)
CREATE TABLE telemetry.telemetry_history_2026_11_29
    PARTITION OF telemetry.telemetry_history
    FOR VALUES FROM ('2026-11-29 00:00:00+00') TO ('2026-11-30 00:00:00+00');

CREATE INDEX idx_telemetry_trip_ts ON telemetry.telemetry_history (trip_id, device_ts DESC);

-- =========================================================
-- 4. ALERTS & ENGAGEMENT SCHEMAS
-- =========================================================
CREATE TABLE alerts.arrival_alerts (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    city_id             UUID NOT NULL REFERENCES catalog.cities(id),
    trip_id             UUID REFERENCES fleet.trips(id), -- Specific bus OR any bus on route_id
    route_id            UUID NOT NULL REFERENCES catalog.routes(id),
    stop_id             UUID NOT NULL REFERENCES catalog.stops(id),
    lead_time_minutes   SMALLINT NOT NULL CHECK (lead_time_minutes IN (5, 10, 15, 20)),
    status              VARCHAR(16) NOT NULL DEFAULT 'ARMED' CHECK (status IN ('ARMED', 'TRIGGERED', 'EXPIRED', 'CANCELLED')),
    triggered_at        TIMESTAMPTZ,
    expires_at          TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE alerts.service_alerts (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    city_id         UUID NOT NULL REFERENCES catalog.cities(id),
    scope           VARCHAR(16) NOT NULL CHECK (scope IN ('CITY', 'ROUTE', 'STOP')),
    target_ids      UUID[] NOT NULL DEFAULT '{}',
    severity        VARCHAR(16) NOT NULL CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
    title_en        VARCHAR(160) NOT NULL,
    title_hi        VARCHAR(160) NOT NULL,
    body_en         TEXT NOT NULL,
    body_hi         TEXT NOT NULL,
    starts_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ NOT NULL,
    created_by      UUID NOT NULL REFERENCES auth.admin_users(id),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE engagement.user_favorites (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    city_id         UUID NOT NULL REFERENCES catalog.cities(id),
    fav_type        VARCHAR(16) NOT NULL CHECK (fav_type IN ('STOP', 'ROUTE', 'OD_PAIR')),
    label           VARCHAR(64),                       -- e.g., 'Hostel to Coaching'
    stop_id         UUID REFERENCES catalog.stops(id),
    route_id        UUID REFERENCES catalog.routes(id),
    origin_stop_id  UUID REFERENCES catalog.stops(id),
    dest_stop_id    UUID REFERENCES catalog.stops(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE engagement.complaints (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_no           VARCHAR(24) UNIQUE NOT NULL,   -- 'KBT-2026-00412'
    city_id             UUID NOT NULL REFERENCES catalog.cities(id),
    user_id             UUID REFERENCES auth.users(id),
    bus_id              UUID REFERENCES catalog.buses(id),
    route_id            UUID REFERENCES catalog.routes(id),
    trip_id             UUID REFERENCES fleet.trips(id),
    category            VARCHAR(32) NOT NULL
                        CHECK (category IN ('SKIPPED_STOP', 'SEVERE_DELAY', 'WRONG_GPS', 'BEHAVIOR_SAFETY', 'CLEANLINESS_AC', 'WRONG_INFO', 'OTHER')),
    description         TEXT NOT NULL,
    photo_url           TEXT,
    bus_gps_snapshot    JSONB,                         -- Auto-captured bus coordinates at complaint time
    status              VARCHAR(16) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED')),
    resolution_note     TEXT,
    resolved_by         UUID REFERENCES auth.admin_users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 1.3 Redis 7 Keyspace Design (Hot State, Geo, Streams & Locking)

| Key Pattern | Redis Type | Contents / Purpose | TTL / Eviction |
| :--- | :---: | :--- | :--- |
| `live:trip:{tripId}` | `HASH` | `busId, busNumber, routeId, lat, lng, snappedLat, snappedLng, bearing, speedKmh, distM, freshness, lastPingTs, nextStopId, delayMin, occupancy, offRoute, etasJson` | `600s` (refreshed every ping) |
| `live:route:{routeId}:trips` | `SET` | Active `tripId`s currently running on `routeId` | Updated on trip start/end |
| `live:city:{cityId}:buses` | `GEO` | Geospatial index of all `LIVE`/`LAGGING` active `tripId`s for nearby radar queries | Pruned by Watchdog on `OFFLINE` |
| `live:stop:{stopId}:arrivals` | `ZSET` | Score = `expectedArrivalEpochSec`, Member = `{tripId}:{routeId}` for instant O(log N) Stop Board reads | Rewritten per ETA cycle; expired scores pruned |
| `active:bus:{busId}` | `STRING` | Active `tripId` (O(1) lookup for Hardware GPS IMEI routing) | Cleared on trip end |
| `stream:telemetry` | `STREAM` | High-throughput normalized GPS ingestion queue (`MAXLEN ~ 50000`) | Auto-trimmed |
| `stream:eta_updates` | `STREAM` | ETA deltas consumed by `notification-alert-service` (`MAXLEN ~ 50000`) | Auto-trimmed |
| `alerts:watching:stop:{stopId}` | `SET` | Active `alertId`s armed for arrivals at `stopId` | Removed on trigger/expiry |
| `alert:fired:{alertId}` | `STRING` | `1` — atomic `SETNX` idempotency guard ensuring single push delivery | `7200s` |
| `catalog:bundle:{cityCode}` | `STRING` | Gzipped JSON of published stops/routes/timetables for instant passenger sync | Invalidated on Admin Publish |

---

## 2. Backend Low-Level Design (Node.js + Express + TypeScript)

### 2.1 Backend Monorepo & Module Structure

```text
apps/backend/
├── src/
│   ├── server.ts                       # HTTP + Socket.IO bootstrap & graceful SIGTERM
│   ├── worker.ts                       # Standalone worker entrypoint (ETA, Watchdog, Notifs)
│   ├── config/
│   │   ├── env.ts                      # Zod-validated environment schema
│   │   ├── database.ts                 # pg Pool + PostGIS helpers
│   │   └── redis.ts                    # ioredis primary, pub/sub & stream clients
│   ├── shared/
│   │   ├── middleware/                 # authJwt, requireRole, rateLimiter, validateZod, errorHandler
│   │   ├── event-bus/                  # IEventBus interface + RedisStreamsBus (swappable to Kafka)
│   │   ├── geo/                        # Haversine, bearing diff, polyline projection math
│   │   └── logger.ts                   # pino structured logger with x-correlation-id
│   ├── modules/                        # STRICT BOUNDED CONTEXTS (Extractable Microservices)
│   │   ├── identity/                   # routes, controller, service, repo, otp.provider
│   │   ├── catalog/                    # cities, buses, stops, routes, gpx.parser, gtfs.exporter
│   │   ├── fleet/                      # drivers, trips, state-machine, overrides, incidents
│   │   ├── telemetry/                  # ping/batch routes, adapters (driver, ais140, opApi), watchdog
│   │   ├── eta-routing/                # map-matcher, geofence-tracker, eta-calculator, interchange-solver
│   │   ├── realtime/                   # socket.server, room.manager, redis-subscriber, snapshot.loader
│   │   ├── notifications/              # arrival-watcher, service-alerts, fcm.client
│   │   ├── engagement/                 # favorites, occupancy.aggregator, complaints, trip-history
│   │   └── analytics/                  # daily-rollups, speed-profiler, report-exporter
│   └── tools/
│       └── gps-replay-simulator.ts     # FDE CLI tool to replay GPX traces for 50 virtual buses
```

### 2.2 Complete REST API Contract Specification

**Standard Response Envelope:**
```json
{
  "success": true,
  "data": {},
  "meta": { "requestId": "req_89a1", "serverTime": "2026-11-29T04:42:10Z" }
}
```
**Standard Error Envelope:**
```json
{
  "success": false,
  "error": { "code": "TRIP_ALREADY_ACTIVE", "message": "Bus 101 already has an active trip.", "details": {} }
}
```

#### A. Passenger & Public Discovery APIs (Guest + Authenticated)
| Method | Endpoint | Auth | Purpose & Key Query/Body Parameters |
| :---: | :--- | :---: | :--- |
| `GET` | `/v1/cities` | Public | List active cities (`Kota`, etc.) & catalog version |
| `GET` | `/v1/catalog/:cityCode/bundle` | Public | Compact ETag-cached offline catalog (stops, routes, schedules) |
| `GET` | `/v1/bff/home?city=KOTA&lat=&lng=` | Optional | Aggregated Home payload: nearby stops + live counts + saved favourites + active alerts |
| `GET` | `/v1/stops/nearby?lat=&lng=&radius=1500` | Public | Nearest stops sorted by walking distance with next 2 live/scheduled arrivals |
| `GET` | `/v1/stops/:stopId/board` | Public | Full Departure Board: all routes & incoming live/scheduled buses for a stop |
| `GET` | `/v1/search?city=KOTA&q=talwandi` | Public | Fuzzy bilingual autocomplete across stops, aliases, and bus numbers |
| `POST` | `/v1/routing/plan` | Public | `{ cityId, fromStopId|fromLatLng, toStopId|toLatLng, includeInterchange: true }` → Direct + 1-Transfer + Faster Alternatives |
| `GET` | `/v1/routes/:routeId` | Public | Route details, GeoJSON polyline, ordered stops, and currently active buses |
| `GET` | `/v1/trips/:tripId/live` | Public | Full initial live snapshot (snapped coords, freshness, occupancy, complete stop timeline with departed/upcoming ETAs) |
| `POST` | `/v1/auth/otp/request` & `/verify` | Public | Passenger `+91` phone OTP login returning `{ accessToken, refreshToken, user }` |
| `GET/POST/DELETE` | `/v1/favorites` | User | Manage saved Stops, Routes, and O-D Commutes |
| `POST/DELETE` | `/v1/alerts/arrival` | User | Arm/cancel proactive arrival push alert (`{ routeId, tripId?, stopId, leadTimeMinutes }`) |
| `POST` | `/v1/trips/:tripId/occupancy` | User | Crowd confirmation (requires user GPS within 100m of bus) |
| `POST/GET` | `/v1/complaints` | User | Submit bus complaint (auto-attaches live GPS snapshot) & track ticket status |
| `GET/DELETE` | `/v1/trip-history` | User | View or clear personal trip history |

#### B. Driver App & Telemetry Ingestion APIs
| Method | Endpoint | Auth | Purpose |
| :---: | :--- | :---: | :--- |
| `POST` | `/v1/auth/driver/login` | Public | `{ phone, pin, deviceUuid }` → Device-bound JWT + assigned bus/routes |
| `POST` | `/v1/trips/start` | Driver | `{ busId, routeId, startLat, startLng }` (`Idempotency-Key` required) → Starts trip |
| `POST` | `/v1/trips/:tripId/pause` / `resume` | Driver | Pause/resume trip during depot/charging stop |
| `POST` | `/v1/trips/:tripId/end` | Driver | Ends trip & returns `pairRouteId` for 1-tap Return Trip Flip |
| `POST` | `/v1/trips/:tripId/occupancy` | Driver | `{ level: 'LOW' | 'MODERATE' | 'HIGH' }` |
| `POST` | `/v1/trips/:tripId/incident` | Driver | `{ type: 'HEAVY_TRAFFIC' | 'BREAKDOWN' | 'DIVERTED' | 'SOS', note? }` |
| `POST` | `/v1/telemetry/ping` | Driver | Single live GPS packet (`202 Accepted` in < 50ms) |
| `POST` | `/v1/telemetry/batch` | Driver | Up to 50 buffered SQLite offline pings sorted chronologically |
| `POST` | `/v1/ingest/hardware/:vendor` | HMAC | AIS-140 / OEM third-party GPS webhook receiver |

#### C. Admin & Fleet Operations APIs
| Method | Endpoint | Auth Role | Purpose |
| :---: | :--- | :---: | :--- |
| `POST` | `/v1/auth/admin/login` | Public | Admin email/password login |
| `GET` | `/v1/admin/dashboard/summary` | Auditor+ | Live KPI overview (fleet, active trips, stale count, complaints) |
| `CRUD` | `/v1/admin/buses`, `/stops`, `/routes`, `/schedules`, `/drivers` | FleetMgr+ | Full transit master management + `POST /routes/:id/publish` + GPX upload |
| `POST` | `/v1/admin/drivers/:id/unbind-device` | FleetMgr+ | Reset driver's bound smartphone |
| `POST` | `/v1/admin/trips/:tripId/override` | Dispatcher+ | Manual stop placement, breakdown mark, or force-end trip |
| `GET` | `/v1/admin/trips/:tripId/replay` | Auditor+ | Fetch historical `telemetry_history` breadcrumbs for audit playback |
| `CRUD` | `/v1/admin/service-alerts` | Dispatcher+ | Publish/expire bilingual route/stop/city disruption alerts + push trigger |
| `GET/PATCH` | `/v1/admin/complaints` | Dispatcher+ | Triage queue, update status & send resolution message |
| `GET` | `/v1/admin/reports/:type?format=csv` | Auditor+ | Export daily trips, GPS uptime %, punctuality, ETA MAE, O-D demand |

### 2.3 WebSocket Contract (`Socket.IO v4` — Namespace `/realtime`)

**Client → Server Events:**
- `subscribe:trip` → `{ tripId: string }` *(immediately replies with `trip:snapshot`)*
- `unsubscribe:trip` → `{ tripId: string }`
- `subscribe:route` → `{ routeId: string }`
- `subscribe:stop` → `{ stopId: string }`
- `subscribe:radar` → `{ cityId: string, geohash5: string[] }` *(viewport cells)*
- `subscribe:admin_fleet` → `{ cityId: string }` *(requires valid Admin JWT in handshake `auth.token`)*

**Server → Client Events:**
- `trip:snapshot` — Full current live bus state + stop timeline array on join/reconnect.
- `bus:position` — Compact 5s update: `{ tripId, lat, lng, bearing, speedKmh, freshness, nextStopId, delayMin, occupancy, etas: Record<stopId, etaSec>, ts }`.
- `bus:stop_event` — `{ tripId, stopId, status: 'AT_STOP' | 'DEPARTED', actualTimeIso }`.
- `bus:status_change` — `{ tripId, status: 'STALE' | 'OFFLINE' | 'BREAKDOWN' | 'COMPLETED' | 'MANUAL_TRACKING', reason? }`.
- `stop:arrivals_update` — `{ stopId, arrivals: Array<{ tripId, busNumber, routeId, etaSec, freshness, occupancy }> }`.
- `admin:fleet_tick` — Batched 3s array of all active city bus summaries + newly triggered stale/off-route/SOS alerts.

### 2.4 Core Algorithm Reference (TypeScript — ETA & Geofence Engine)

```typescript
// packages/services/eta-routing/src/eta-calculator.ts
export interface SegmentInput {
  stopId: string;
  remainingDistanceM: number;
  historicalSpeedMps: number; // From timetable (v1) or learned hour-bucket (v2)
  expectedDwellSec: number;
  isNextStop: boolean;
}

export interface EtaState {
  liveEmaSpeedMps: number;
  stationaryOutsideStopSec: number;
  prevEtasSec: Record<string, number>;
}

const MIN_SPEED_MPS = 2.5;   // 9 km/h floor prevents ETA -> Infinity at signals
const MAX_SPEED_MPS = 16.5;  // 60 km/h urban bus ceiling
const EMA_ALPHA = 0.30;
const BLEND_DECAY_M = 2500;  // Distance scale where historical speed dominates

export function computeStopEtas(
  instantSpeedMps: number,
  isAtStop: boolean,
  deltaSec: number,
  segments: SegmentInput[],
  state: EtaState
): { etasSec: Record<string, number>; nextState: EtaState } {
  let { liveEmaSpeedMps, stationaryOutsideStopSec } = state;

  // 1. Update EMA moving speed & congestion counter
  if (instantSpeedMps >= 1.2) {
    stationaryOutsideStopSec = 0;
    const clamped = Math.min(MAX_SPEED_MPS, Math.max(MIN_SPEED_MPS, instantSpeedMps));
    liveEmaSpeedMps = EMA_ALPHA * clamped + (1 - EMA_ALPHA) * liveEmaSpeedMps;
  } else if (!isAtStop) {
    stationaryOutsideStopSec += Math.min(deltaSec, 30);
  }

  // Add gradual congestion penalty only if stuck outside a stop > 45s
  const congestionPenaltySec =
    stationaryOutsideStopSec > 45 ? Math.min(stationaryOutsideStopSec - 45, 600) : 0;

  let cumulativeDistM = 0;
  let cumulativeSec = congestionPenaltySec;
  const etasSec: Record<string, number> = {};

  for (const seg of segments) {
    cumulativeDistM += seg.remainingDistanceM;
    const liveWeight = Math.exp(-cumulativeDistM / BLEND_DECAY_M);
    const effectiveSpeed = Math.max(
      MIN_SPEED_MPS,
      liveWeight * liveEmaSpeedMps + (1 - liveWeight) * seg.historicalSpeedMps
    );

    const rawTravelSec = seg.remainingDistanceM / effectiveSpeed;
    cumulativeSec += rawTravelSec;

    // 2. Smooth output against previous ETA to prevent jittery UI jumps
    const prev = state.prevEtasSec[seg.stopId];
    let smoothedSec = cumulativeSec;
    if (prev !== undefined && !(seg.isNextStop && seg.remainingDistanceM < 150)) {
      const maxStep = Math.max(45, prev * 0.25);
      const diff = cumulativeSec - prev;
      smoothedSec = prev + Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
    }

    etasSec[seg.stopId] = Math.max(0, Math.round(smoothedSec));
    cumulativeSec += seg.expectedDwellSec; // Add dwell before subsequent stops
  }

  return {
    etasSec,
    nextState: {
      liveEmaSpeedMps,
      stationaryOutsideStopSec,
      prevEtasSec: etasSec,
    },
  };
}
```

---

## 3. Frontend Low-Level Design (Ionic 8 + Angular 18+ + Capacitor 6)

### 3.1 Unified Nx Monorepo Structure (Maximum Code Reuse)

```text
kota-ibus-workspace/
├── apps/
│   ├── passenger-app/                  # Ionic 8 + Angular 18 + Capacitor 6 (Android / iOS / PWA)
│   ├── driver-app/                     # Ionic 8 + Angular 18 + Capacitor 6 (Android Foreground GPS)
│   ├── admin-portal/                   # Angular 18 SPA (Angular Material / Tailwind + MapLibre)
│   └── backend/                        # Node.js + Express + Socket.IO + Workers
├── libs/
│   ├── shared-models/                  # Shared TS DTOs, Enums, Socket & REST Payload Interfaces
│   ├── api-client/                     # Typed Angular HttpClient services + JWT Refresh Interceptor
│   ├── realtime-socket/                # Angular Signal-based Socket.IO service + auto-resync
│   ├── map-core/                       # MapLibre GL wrapper, Route Polyline layer, Smooth Marker Animator
│   └── i18n-assets/                    # Shared EN + HI translation JSON bundles
```

### 3.2 Passenger App (`apps/passenger-app`) — Angular Modules, Routes & State (Signals)

**Routing Architecture (Lazy-Loaded Standalone Routes):**
- `/tabs/home` → `HomePage` (Live Radar Map + Favourites Strip + Nearby Stops Sheet + Service Alert Banner)
- `/tabs/routes` → `RouteDirectoryPage` (Browse all Kota buses & stops offline/online)
- `/tabs/favorites` → `FavoritesPage` (Saved Stops, Routes, Commutes, Active Arrival Alerts)
- `/tabs/profile` → `ProfilePage` (Language EN/HI, Login/OTP, Trip History, My Complaints, City Switcher)
- `/search` → `JourneySearchModal` (`From → To` Autocomplete + Recent Searches)
- `/search/results` → `SearchResultsPage` (Direct Buses + Faster Alternatives + 1-Transfer Interchange Cards)
- `/stop/:stopId` → `StopBoardPage` (Live & Scheduled Departures for a Stop)
- `/track/:tripId` → `LiveTrackPage` (Split MapLibre Map + Draggable `ion-modal` Breakpoint Sheet `[0.32, 0.65, 0.92]` for Complete Stop Timeline + Multi-Bus Switcher + Notify Me + Report Issue)

**Reactive State Management (Angular Signals — Zero Heavy Boilerplate):**
- `CatalogStore` — Loads offline-cached Kota catalog from IndexedDB (`Dexie.js`), checks `ETag` in background, exposes `computed()` lookup maps (`stopsById`, `routesById`).
- `LiveTripStore` — Connects to `RealtimeSocketService`, joins `trip:{tripId}`, holds `signal<LiveTripSnapshot>`, derives `timelineItems = computed(...)` combining static `route_stops` with live `etas` & `departed` events, and drives `SmoothMarkerAnimator`.
- `LocationStore` — Wraps `@capacitor/geolocation` with graceful fallback when GPS permission is denied.

**Smooth 60fps Bus Marker Animation (`libs/map-core/smooth-marker.animator.ts`):**
- When `bus:position` arrives every 5s with `(newLat, newLng, newBearing)`:
  1. Cancel previous animation frame if running.
  2. Interpolate position linearly (or along snapped polyline vertices!) from `currentRenderedPos → newPos` over `4500ms` using `requestAnimationFrame`.
  3. Interpolate rotation angle via shortest-arc formula `((target - current + 540) % 360) - 180` so the bus icon never spins 350° backwards across North (`0°/360°`).
  4. Directly update the MapLibre GeoJSON source (`map.getSource('active-buses').setData(...)`) outside Angular Zone (`NgZone.runOutsideAngular`) so 60fps animations cause **zero Angular change-detection overhead**!

### 3.3 Driver App (`apps/driver-app`) — Background GPS & Offline SQLite LLD

This is the highest-risk mobile component on budget Android devices. Here is the exact production Capacitor setup:

**Capacitor Plugins Required:**
- `@capacitor-community/background-geolocation` (or Transistorsoft `capacitor-background-geolocation` for enterprise motion-detection & Android Doze resilience)
- `@capacitor-community/sqlite` (Local `pending_telemetry` queue surviving app crashes & phone reboots)
- `@capacitor/network` (Triggers immediate batch flush on `connected: true`)
- `@capacitor/preferences` (Stores encrypted tokens & active `tripId` state)
- `@capacitor/haptics` & `@capacitor/app`

**Android Manifest & Foreground Service Configuration (`android/app/src/main/AndroidManifest.xml`):**
- Permissions: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `POST_NOTIFICATIONS`, `WAKE_LOCK`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`.
- Service declaration: `android:foregroundServiceType="location"` with sticky notification displaying `"Kota Live Bus • Route 101 Active"`.

**`BackgroundTelemetryService` State & Sync Pipeline:**
```mermaid
flowchart LR
    GPS["Capacitor Foreground<br/>Location Watcher<br/>(5s / 15m filter)"] --> Q["Local SQLite<br/>pending_telemetry<br/>(Max 5,000 rows)"]
    Q -->|"Online? Flush every 5s<br/>(Batch up to 50)"| API["POST /v1/telemetry/batch"]
    API -->|"200/202 OK"| DEL["DELETE acked rows<br/>from SQLite"]
    API -->|"Timeout / Offline"| RETRY["Exponential Backoff<br/>(5s → 15s → 30s)<br/>Flush instantly on Network UP"]
```

- **Crash Recovery:** If Android kills the WebView while a trip is active, relaunching Driver App reads `activeTripId` from Capacitor Preferences, restores the Active Trip Cockpit immediately, and resumes flushing buffered SQLite pings without requiring the driver to start a new trip.

### 3.4 Admin Portal (`apps/admin-portal`) — Feature Modules
- `DashboardFeature` — Live KPI cards + Route health sparklines.
- `LiveRadarFeature` — Full-viewport MapLibre GL map subscribed to `admin:city:kota`, clustered/color-coded bus markers, slide-over Inspector Drawer, Manual Override Modal.
- `TransitMasterFeature` — CRUD tables for Buses, Drivers, Stops (with drag-pin geofence circle editor), Routes (interactive polyline editor + GPX file drag-drop importer + OSRM road snapper + `DRAFT → PUBLISHED` toggle), Schedules.
- `OperationsFeature` — Service Alerts Bilingual Composer, Complaint Triage Board with embedded Trip Replay Mini-Map, Historical Trip Audit Playback.
- `AnalyticsFeature` — Chart.js / ECharts panels (Trips vs Scheduled, GPS Uptime %, ETA MAE Trend, O-D Demand Matrix) + CSV export.

---

## 4. Testing, Verification & CI/CD Blueprint

| Test Layer | Tooling | What It Verifies |
| :--- | :--- | :--- |
| **Unit Tests** | `Jest` / `Vitest` | Map-matching projection, bearing wrap-around, ETA smoothing & dwell math, 1-transfer interchange solver, BR-01..BR-10 rules |
| **API & DB Integration** | `Supertest` + Testcontainers (PostGIS + Redis) | Full REST contracts, RBAC guards, BR-02 single-active-trip unique index, offline batch out-of-order rejection |
| **Real-Time & Scale Sim** | Custom `gps-replay-simulator.ts` + `k6` / `Artillery` | Replays 50 virtual Kota buses + 5,000 simulated Socket.IO passengers; verifies p95 ingest < 100ms and fan-out < 2.5s |
| **Mobile Field Smoke Test** | Physical Budget Android (MIUI / ColorOS, 4 GB RAM) | 2-hour locked-screen Driver App field ride testing Foreground Service survival, 4G airplane-mode toggle + SQLite flush, and battery drain < 6%/hr |
| **CI/CD Pipeline** | GitHub Actions | PR Lint + Typecheck + Unit/Integration tests → Docker build & push → Staging deploy + Replay Smoke → Production rolling deploy + Android AAB fastlane build |
