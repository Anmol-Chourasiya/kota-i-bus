# Kota Live Bus Tracker — Epics, User Stories & Agile Release Backlog

**Document ID:** `KBT-EPICS-004`  
**Version:** 1.0  
**Methodology:** Agile Scrum (2-Week Sprints)  
**Estimation Scale:** Fibonacci Story Points (`1, 2, 3, 5, 8, 13`)  

---

## 1. Epic Roadmap Overview

| Epic ID | Epic Title | Target Phase | Target Sprints | Primary Components | Total Est. Points |
| :--- | :--- | :---: | :---: | :--- | :---: |
| **EPIC-01** | Platform Foundation, Nx Monorepo & Auth Core | Phase 1 | Sprint 1 | Backend Core, Identity, Ionic/Angular Workspace | 34 |
| **EPIC-02** | Admin Static Transit Master (Buses, Stops, Routes, Schedules) | Phase 1 | Sprint 1–2 | Admin Angular App, `transit-catalog` | 42 |
| **EPIC-03** | Passenger Discovery, Nearby Stops & Static Route Search | Phase 1 | Sprint 2–3 | Passenger Ionic App, `transit-catalog` | 36 |
| **EPIC-04** | Driver Mobile App & Background GPS Telemetry Engine | Phase 2 | Sprint 4–5 | Driver Ionic/Capacitor App, `fleet-trip` | 47 |
| **EPIC-05** | Hybrid Telemetry Ingestion Pipeline (App + Hardware GPS + Operator API) | Phase 2 | Sprint 4–5 | `telemetry-ingestion`, Redis Streams | 39 |
| **EPIC-06** | Map Matching, Geofence Stop Tracking & Live ETA Engine v1 | Phase 2 | Sprint 5–6 | `eta-routing-engine`, PostGIS, Redis | 45 |
| **EPIC-07** | Real-Time Live Tracking Map & Interactive Stop Timeline | Phase 2 | Sprint 5–6 | Passenger Ionic App, `realtime-gateway` | 42 |
| **EPIC-08** | Admin Live Fleet Radar & Manual Dispatch Overrides | Phase 2 | Sprint 6 | Admin Angular App, `realtime-gateway`, `fleet-trip` | 29 |
| **EPIC-09** | Smart Journey Planner (1-Transfer Interchange & Faster Alternatives) | Phase 3 | Sprint 7–8 | `eta-routing-engine`, Passenger App | 37 |
| **EPIC-10** | Commuter Accounts, Favourites & Proactive Arrival/Disruption Alerts | Phase 3 | Sprint 7–8 | `notification-alert`, `engagement-ops`, FCM | 38 |
| **EPIC-11** | Occupancy Status, Complaints/Feedback & Trip History | Phase 4 | Sprint 9 | Driver/Passenger/Admin Apps, `engagement-ops` | 34 |
| **EPIC-12** | Fleet Analytics, ETA v2, Microservices Split & Multi-City Readiness | Phase 4 | Sprint 10 | Analytics, Observability, Infra, Multi-City | 44 |

---

## 2. Detailed Epics & User Stories

---

### EPIC-01: Platform Foundation, Monorepo & Auth Core (Phase 1)
**Goal:** Establish production-ready Nx Monorepo (Ionic/Angular + Node/Express TypeScript), PostgreSQL+PostGIS & Redis infrastructure, CI/CD, and multi-role authentication.

#### `US-101` — Initialize Unified Monorepo & Local Docker Dev Stack
- **As a** Platform Engineer, **I want** a single monorepo containing `passenger-app`, `driver-app`, `admin-portal`, shared TypeScript libraries, and Node/Express backend with Docker Compose (Postgres+PostGIS, Redis), **so that** teams share exact DTOs and spin up local dev in one command.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** None
- **Acceptance Criteria:**
  - `Given` a fresh checkout of the repository
  - `When` a developer runs `docker compose up -d` and workspace build commands
  - `Then` PostgreSQL 16 (with `postgis` extension enabled), Redis 7, Express API health endpoint (`GET /health`), Ionic Passenger/Driver apps, and Angular Admin portal compile and start cleanly with zero type errors.

#### `US-102` — Multi-City Tenant Schema & Kota Seed Data
- **As a** Super Admin, **I want** every transit entity scoped by `city_id` with Kota seeded as the default active city, **so that** future expansion to Jaipur/Udaipur requires zero schema refactoring.
- **Priority:** P0 | **Points:** 5 | **Dependencies:** `US-101`
- **Acceptance Criteria:**
  - `Given` database migrations run on a clean DB
  - `When` querying `GET /v1/cities`
  - `Then` `Kota` (`code: 'KOTA'`, bounding box, timezone `Asia/Kolkata`) is returned active, and all downstream queries enforce `city_id` filtering.

#### `US-103` — Admin & Dispatcher RBAC Authentication
- **As an** Admin or Dispatcher, **I want** to log in securely using email/password with role-based permissions (`SUPER_ADMIN`, `FLEET_MANAGER`, `DISPATCHER`, `AUDITOR`), **so that** sensitive fleet controls are restricted to authorized personnel.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-101`
- **Acceptance Criteria:**
  - `Given` a registered Dispatcher account
  - `When` the Dispatcher calls `POST /v1/auth/admin/login` with valid credentials
  - `Then` the API returns a 15-minute JWT access token and an HTTP-only rotating refresh token; accessing a Super Admin endpoint returns `403 Forbidden`.

#### `US-104` — Driver PIN/OTP Auth with Device Binding
- **As a** Bus Driver, **I want** to log into the Driver App with my registered mobile number and PIN, **so that** only my authorized phone can transmit GPS telemetry for my assigned bus.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-101`
- **Acceptance Criteria:**
  - `Given` a driver account provisioned by Admin
  - `When` the driver authenticates with phone + PIN + `device_uuid`
  - `Then` the server binds `device_uuid` to the driver profile; login attempts from an unbound second device are rejected until an Admin resets the device binding.

#### `US-105` — Bilingual Localization Framework (English & Hindi)
- **As a** Kota commuter or driver, **I want** to switch the app language between English and Hindi instantly, **so that** I can use the app comfortably in my preferred language.
- **Priority:** P1 | **Points:** 5 | **Dependencies:** `US-101`
- **Acceptance Criteria:**
  - `Given` the Passenger or Driver Ionic app is open
  - `When` the user toggles language from `EN` to `HI`
  - `Then` all static UI labels, navigation tabs, and localized stop/route names (`name_hi`) immediately switch to Hindi and persist across app restarts.

---

### EPIC-02: Admin Static Transit Master (Phase 1)
**Goal:** Empower Kota fleet admins to author, verify, and publish accurate buses, stops, directional routes, polylines, drivers, and timetables.

#### `US-201` — Bus Fleet CRUD Management
- **As a** Fleet Manager, **I want** to add, edit, deactivate, and search buses with registration number, bus code (`101`), fuel/bus type (`Electric AC`), capacity, and optional Hardware GPS IMEI, **so that** the fleet registry stays accurate.
- **Priority:** P0 | **Points:** 5 | **Dependencies:** `US-103`
- **Acceptance Criteria:**
  - `Given` an authenticated Fleet Manager on the Admin Buses screen
  - `When` they create Bus `101` (`RJ-20-PA-4102`, `ELECTRIC_AC`, capacity `45`, IMEI `861234...`)
  - `Then` duplicate registration numbers or IMEIs are rejected with `409 Conflict`, and valid buses persist and appear immediately in the searchable table.

#### `US-202` — Interactive Map Stop Authoring & Bulk CSV Import
- **As a** Fleet Manager, **I want** to place bus stops on a map (or import CSV), configure bilingual names, local aliases (`Allen Sangyan`, `Talwandi Circle`), road direction, and geofence radius, **so that** passengers find stops accurately.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-103`
- **Acceptance Criteria:**
  - `Given` the Stop Editor map in the Angular Admin Portal
  - `When` an admin drops a pin at `(25.1456, 75.8471)`, sets `name_en`, `name_hi`, aliases `["Allen", "Sangyan"]`, and geofence `45m`
  - `Then` the stop is saved as a PostGIS `GEOGRAPHY(Point, 4326)` with spatial index and becomes searchable immediately.

#### `US-203` — Directional Route Builder, Ordered Stops & Polyline Drawing/GPX Upload
- **As a** Fleet Manager, **I want** to create directional routes (`101-UP` and `101-DOWN`), order their stops with expected inter-stop travel & dwell minutes, and attach road-snapped polylines (drawn or uploaded from a field GPX trace), **so that** route lines and distance calculations match Kota roads exactly.
- **Priority:** P0 | **Points:** 13 | **Dependencies:** `US-202`
- **Acceptance Criteria:**
  - `Given` stops exist for Talwandi → Railway Station
  - `When` an admin creates Route `101-UP`, orders 8 stops, uploads a GPX file (or snaps via OSRM), and sets status to `PUBLISHED`
  - `Then` the backend computes and stores `distance_from_start_m` for every `route_stop` along the LineString geometry and validates monotonic stop ordering (`stop[i].distance < stop[i+1].distance`).
  - `And` a `DRAFT` route is never returned to the Passenger App until explicitly `PUBLISHED`.

#### `US-204` — Schedule & Timetable Management
- **As a** Fleet Manager, **I want** to define operating days, first/last bus times, and headway/departure slots per route, **so that** passengers see scheduled buses even when live GPS is unavailable or off-hours.
- **Priority:** P1 | **Points:** 8 | **Dependencies:** `US-203`
- **Acceptance Criteria:**
  - `Given` a published route `101-UP`
  - `When` admin configures Mon–Sun schedule `06:00–22:00` every `15 min` (or explicit trip times)
  - `Then` querying scheduled departures for any stop returns accurate expected arrival times derived from `departure_time + cumulative_offset_min`.

#### `US-205` — Driver Directory & Default Assignment
- **As a** Fleet Manager, **I want** to register drivers, assign default buses/routes, reset PINs, and revoke stolen/lost devices, **so that** depot operations run smoothly.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-104`, `US-201`
- **Acceptance Criteria:**
  - `Given` an active bus `101`
  - `When` admin creates driver Rajesh and assigns him to Bus `101`
  - `Then` Rajesh can log into the Driver App and sees Bus `101` pre-selected; clicking "Unbind Device" immediately invalidates his old refresh tokens.

---

### EPIC-03: Passenger Discovery, Nearby Stops & Static Route Search (Phase 1)
**Goal:** Deliver a blazing-fast, guest-friendly Ionic Passenger App showing Kota stops, routes, schedules, and direct bus search.

#### `US-301` — Passenger Home Screen with Auto-Location & Nearby Stops
- **As a** Commuter in Kota, **I want** to open the app without logging in and immediately see my current area and the nearest bus stops with walking distance and serving routes, **so that** I know where to walk.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-202`, `US-203`
- **Acceptance Criteria:**
  - `Given` the commuter grants GPS permission near Talwandi
  - `When` the Home Screen loads
  - `Then` `GET /v1/stops/nearby?lat=...&lng=...&radius=1500` returns stops sorted by distance in < 200ms, displaying stop name, walking distance/time, and route badges.
  - `And` if GPS permission is denied, an inline area picker allows manual selection without crashing or blocking the app.

#### `US-302` — Stop Board (Scheduled & Live Arrivals per Stop)
- **As a** Commuter at a bus stop, **I want** to tap any stop and see all routes passing through it and upcoming bus times, **so that** I can see all my options at once.
- **Priority:** P0 | **Points:** 5 | **Dependencies:** `US-301`, `US-204`
- **Acceptance Criteria:**
  - `Given` the commuter taps "Talwandi Circle"
  - `When` the Stop Board opens
  - `Then` it lists every published directional route serving that stop along with next scheduled (Phase 1) or live ETA (Phase 2) departures.

#### `US-303` — Fuzzy Bilingual Search (Stops, Landmarks & Bus Numbers)
- **As a** Coaching Student new to Kota, **I want** to type partial English, Hindi, or coaching landmark names (`"allen"`, `"station"`, `"101"`, `"तलवंडी"`) in the search box, **so that** I quickly find the right stop or bus.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-202`
- **Acceptance Criteria:**
  - `Given` the user types `"sangy"` or `"101"`
  - `When` search autocomplete triggers (250ms debounce)
  - `Then` PostgreSQL `pg_trgm` trigram search returns matching stops, aliases, and bus routes ranked by relevance in < 150ms.

#### `US-304` — Direct Bus Search Between Two Locations (From → To)
- **As a** Commuter, **I want** to enter my starting point (`Talwandi`) and destination (`Railway Station`) and see all direct buses, exact boarding & drop stops, and expected journey duration, **so that** I can plan my ride.
- **Priority:** P0 | **Points:** 10 | **Dependencies:** `US-203`, `US-303`
- **Acceptance Criteria:**
  - `Given` Route `101-UP` serves Talwandi Circle (seq 1) before Railway Station (seq 8)
  - `When` the user searches `From: Talwandi` → `To: Railway Station`
  - `Then` the API returns Route `101-UP` (and NEVER returns `101-DOWN`), showing boarding stop, walking distance, alighting stop, stop count, and upcoming departure/ETA list.
  - `And` if no buses run at the current hour, it displays the next scheduled morning bus time cleanly.

#### `US-305` — Offline Route & Stop Catalog Sync
- **As a** Commuter with patchy mobile data, **I want** basic Kota routes, stops, and timetables cached locally on my device, **so that** I can still check routes when offline.
- **Priority:** P1 | **Points:** 5 | **Dependencies:** `US-203`
- **Acceptance Criteria:**
  - `Given` the Passenger App has opened once online
  - `When` the device switches to Airplane Mode and user searches routes
  - `Then` the app loads the versioned catalog snapshot (`ETag`/`catalog_version`) from local IndexedDB/Capacitor storage with an *"Offline Mode — Showing Scheduled Timings"* banner.

---

### EPIC-04: Driver Mobile App & Background GPS Engine (Phase 2)
**Goal:** Build a rock-solid Android Capacitor Driver App that reliably streams GPS even when locked or passing through 4G dead zones.

#### `US-401` — Pre-Trip Permission & Battery Optimization Wizard
- **As a** Bus Driver, **I want** guided Hindi/English setup screens to grant GPS, Background Location, and Disable Battery Optimization, **so that** Android doesn't kill tracking mid-trip.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-104`
- **Acceptance Criteria:**
  - `Given` a driver launches the app for the first time on Android 12–15
  - `When` any required permission (Fine Location, Background Location, Notifications, Battery Optimization Exemption) is missing
  - `Then` the "Start Trip" button remains locked with clear visual status pills and 1-tap buttons opening the exact Android OS settings dialogs.

#### `US-402` — Trip Lifecycle Management (Start, Pause, End & Instant Return Flip)
- **As a** Bus Driver, **I want** to select my bus & directional route, start a trip in 1 tap, pause for depot/charging breaks, end the trip via slide-to-confirm, and immediately start the return route, **so that** my shift workflow takes seconds.
- **Priority:** P0 | **Points:** 10 | **Dependencies:** `US-401`, `US-205`
- **Acceptance Criteria:**
  - `Given` driver selects Bus `101` and Route `101-UP`
  - `When` driver taps **"Start Trip"**
  - `Then` `POST /v1/trips/start` creates an `IN_PROGRESS` trip, enforces BR-02 (no duplicate active trip for Bus 101), starts the Android Foreground Service, and switches UI to the Active Trip Cockpit.
  - `And` when driver slides **"End Trip"**, the app displays trip summary and a 1-tap **"Start 101-DOWN"** button.

#### `US-403` — Background Foreground-Service GPS Telemetry Streamer
- **As a** System Operator, **I want** the Driver App to capture filtered GPS fixes every 5s (15s when stationary) inside an Android Foreground Service, **so that** location updates continue reliably with the screen off or during phone calls.
- **Priority:** P0 | **Points:** 13 | **Dependencies:** `US-402`
- **Acceptance Criteria:**
  - `Given` an active trip on a locked budget Android phone (screen off for 60 minutes)
  - `When` the bus moves along a route
  - `Then` the foreground service displays a persistent notification, discards noisy readings (`accuracy_m > 50m`), transmits valid pings every ~5s, and drains < 6% battery/hour.

#### `US-404` — Offline SQLite Telemetry Buffer & Chronological Batch Sync
- **As a** Bus Driver passing through 4G dead zones, **I want** my app to save unsent GPS coordinates locally and upload them automatically when internet returns, **so that** trip trails are never lost.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-403`
- **Acceptance Criteria:**
  - `Given` network connectivity drops for 5 minutes during an active trip
  - `When` GPS pings are generated offline
  - `Then` pings are persisted in local SQLite (`pending_telemetry` table) with UTC timestamps and UI shows `"Offline — Buffering X pings"`.
  - `When` network returns
  - `Then` the app uploads in batches of up to 50 points (`POST /v1/telemetry/batch`), deletes acknowledged rows only on `200 OK`, and clears the offline indicator.

#### `US-405` — Driver One-Tap Incident / Breakdown / Traffic Delay Triggers
- **As a** Bus Driver, **I want** 1-tap buttons for Heavy Traffic, Breakdown, or SOS Call Depot, **so that** Control Room and passengers know immediately if something goes wrong.
- **Priority:** P1 | **Points:** 8 | **Dependencies:** `US-402`
- **Acceptance Criteria:**
  - `Given` an active trip
  - `When` the driver taps **"Breakdown"** and confirms
  - `Then` trip status transitions to `BREAKDOWN`, Admin Live Radar flashes a critical alert with driver phone & GPS coordinates, and tracking passengers see a service disruption notice.

---

### EPIC-05: Hybrid Telemetry Ingestion Pipeline (Phase 2)
**Goal:** Normalize telemetry from Driver App, Vehicle AIS-140/Hardware GPS, and Operator APIs into one unified high-throughput stream.

#### `US-501` — Unified Telemetry Ingestion API (Single & Batch) with Anomaly Filtering
- **As a** Backend Telemetry Service, **I want** to accept Driver App telemetry packets (`POST /v1/telemetry/ping` and `/batch`), validate auth/trip ownership, reject physically impossible teleportation jumps (> 120 km/h), and push normalized events to Redis Streams, **so that** downstream ETA engines receive clean data.
- **Priority:** P0 | **Points:** 10 | **Dependencies:** `US-402`
- **Acceptance Criteria:**
  - `Given` an active trip and valid Driver JWT
  - `When` a batch of 10 pings arrives (including 1 stale ping older than current Redis timestamp and 1 impossible 300 km/h spike)
  - `Then` the impossible spike is dropped & logged as anomaly, the stale ping is archived to `telemetry_history` without overwriting live Redis state, and the freshest valid ping publishes `telemetry.location.received` in < 50ms p95.

#### `US-502` — Hardware GPS / AIS-140 & Operator API Adapter Framework
- **As a** Forward Deployed Engineer, **I want** a pluggable `TelemetryAdapter` architecture (Webhook HTTP Adapter + Scheduled Operator API Poller + TCP/MQTT Bridge interface) mapped via `buses.external_device_id`, **so that** integrating KCTSL/OEM GPS feeds requires writing only a tiny mapper module.
- **Priority:** P0 | **Points:** 13 | **Dependencies:** `US-201`, `US-501`
- **Acceptance Criteria:**
  - `Given` a bus mapped to `external_device_id = 'OEM-KOTA-101'`
  - `When` an authenticated webhook or polling job ingests a third-party JSON payload
  - `Then` it transforms into the identical `NormalizedTelemetryEvent` schema, applies BR-08 priority failover (`HARDWARE_GPS > OPERATOR_API > DRIVER_APP`), and feeds the same downstream pipeline.

#### `US-503` — Stale Telemetry Watchdog & Ghost Trip Auto-Closer
- **As a** Platform System, **I want** a background cron/worker checking active trips every 30s to update freshness states (`LIVE → LAGGING → STALE → OFFLINE`) and auto-close idle ghost trips, **so that** passengers never see dead buses.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-501`
- **Acceptance Criteria:**
  - `Given` an active trip whose last valid ping is 95 seconds old
  - `When` the Watchdog sweep executes
  - `Then` Redis live state transitions to `STALE`, a `telemetry.stale.detected` event broadcasts to connected passengers and Admin Radar.
  - `And` if stationary at terminal > 15 minutes, the trip auto-transitions to `AUTO_COMPLETED`.

#### `US-504` — Synthetic GPS Replay Simulator (FDE Testing & QA Tool)
- **As an** Engineer / QA Tester, **I want** a Node.js CLI simulator that replays real GPX traces for 5–50 virtual Kota buses at `1x`, `5x`, or `10x` speed (with configurable jitter, traffic slowdowns, and signal drops), **so that** we can rigorously verify ETA accuracy and UI smoothness without riding physical buses daily.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-501`
- **Acceptance Criteria:**
  - `Given` a recorded GPX file for Route `101-UP`
  - `When` running `npm run sim:replay -- --route=101-UP --buses=5 --speed=5x --drop-rate=0.05`
  - `Then` 5 virtual trips start and stream realistic GPS coordinates, triggering map movement, stop arrivals, and ETA updates end-to-end.

---

### EPIC-06: Map Matching, Stop Progress & Live ETA Engine v1 (Phase 2)
**Goal:** Accurately snap raw GPS to route polylines, detect stop arrivals/departures, and compute smooth, trustworthy ETAs.

#### `US-601` — Direction-Aware Route Snapping & Off-Route Detector
- **As the** ETA Engine, **I want** to project every incoming bus GPS coordinate onto its assigned route LineString using bearing validation and monotonic progress bounds, **so that** GPS jitter never snaps a bus onto the opposite direction or parallel street.
- **Priority:** P0 | **Points:** 13 | **Dependencies:** `US-203`, `US-501`
- **Acceptance Criteria:**
  - `Given` a bus moving on `101-UP` with 20m GPS drift
  - `When` a ping arrives with heading aligned within `±55°` of the route segment
  - `Then` the matcher computes exact `snapped_lat`, `snapped_lng`, `distance_along_route_m`, and `lateral_error_m`.
  - `And` if `lateral_error_m > 150m` for 3 consecutive pings, the trip is flagged `OFF_ROUTE` and an Ops event fires.

#### `US-602` — Geofence Stop Arrival & Departure State Machine
- **As a** Commuter viewing the Stop Timeline, **I want** the system to detect exactly when a bus arrives at and departs each stop along the route, **so that** the timeline shows accurate actual departure times (`10:05 AM • Departed`).
- **Priority:** P0 | **Points:** 10 | **Dependencies:** `US-601`
- **Acceptance Criteria:**
  - `Given` Bus 101 approaches stop `Allen Sangyan` (geofence radius 45m)
  - `When` `distance_along_route_m` enters the stop geofence zone
  - `Then` `trip_stop_events` records `actual_arrival_at` and status becomes `AT_STOP`; once bus moves > 60m past the stop, `actual_departure_at` is recorded and status becomes `DEPARTED` (also auto-backfilling any skipped intermediate stop if GPS dropped briefly).

#### `US-603` — Multi-Factor Live ETA Calculation & Progressive Smoothing (v1)
- **As a** Commuter, **I want** live ETAs for every upcoming stop calculated from remaining route distance, live smoothed bus speed, expected stop dwell times, and historical baseline segment speed, **so that** arrival times are realistic and don't wildly bounce between `4 min` and `19 min`.
- **Priority:** P0 | **Points:** 14 | **Dependencies:** `US-602`
- **Acceptance Criteria:**
  - `Given` Bus 101 is 2.4 km from Gumanpura with 2 intermediate stops (avg dwell 35s each)
  - `When` telemetry updates arrive (including a brief 20s red-light stop where instantaneous speed = 0 km/h)
  - `Then` the engine blends live EMA speed (`α = 0.3`) with route segment baseline speed (floor 8 km/h during brief traffic stops), adds dwell times, applies exponential smoothing to prevent > 25% erratic ETA jump per single ping, and writes stop-by-stop ETAs to Redis.

#### `US-604` — Schedule Deviation & Automated Delay Classification
- **As a** Commuter, **I want** to see whether my bus is `On Time`, `Running X min late`, or `Early`, **so that** I know whether to rush or wait calmly.
- **Priority:** P1 | **Points:** 8 | **Dependencies:** `US-603`, `US-204`
- **Acceptance Criteria:**
  - `Given` a trip linked to a scheduled departure
  - `When` computed ETA to next stop exceeds scheduled arrival by > 10 minutes
  - `Then` trip `delay_status` updates to `DELAYED` (`delay_minutes = 12`) and propagates in live bus payloads.

---

### EPIC-07: Real-Time Tracking Map & Interactive Stop Timeline (Phase 2)
**Goal:** Deliver the signature "Where is my Bus?" live visual experience in the Ionic Passenger App.

#### `US-701` — Socket.IO Real-Time Gateway with Scoped Room Subscriptions
- **As a** Backend Architect, **I want** passengers to subscribe only to relevant WebSocket rooms (`trip:{tripId}`, `route:{routeId}`, `stop:{stopId}`, `city:{cityId}:bbox`), **so that** mobile data stays tiny and servers scale to tens of thousands of riders.
- **Priority:** P0 | **Points:** 10 | **Dependencies:** `US-603`
- **Acceptance Criteria:**
  - `Given` 1,000 passengers watching different routes via Socket.IO backed by `@socket.io/redis-adapter`
  - `When` Bus 101 emits an update
  - `Then` only clients subscribed to `trip:101`, `route:101-UP`, or upcoming stops of `101-UP` receive the compact delta payload (< 600 bytes) within 2s.

#### `US-702` — Smooth Animated Live Tracking Map Screen (Ionic + MapLibre)
- **As a** Commuter, **I want** to watch my selected bus glide smoothly along the route line with directional heading, stop pins, and my own live location, **so that** tracking feels crisp and modern.
- **Priority:** P0 | **Points:** 13 | **Dependencies:** `US-701`
- **Acceptance Criteria:**
  - `Given` the user opens Live Tracking for Bus 101
  - `When` Socket.IO pushes updated snapped coordinates every 5s
  - `Then` the bus marker animates smoothly over 4.5s (`requestAnimationFrame`), rotates smoothly to road bearing, renders completed vs. upcoming polyline segments in distinct colors, and pauses subscriptions when app moves to background > 30s.

#### `US-703` — Draggable Complete Stop Timeline Bottom Sheet & Custom Boarding Stop
- **As a** Commuter, **I want** a draggable bottom sheet displaying departed stops (with actual times), the live bus icon between stops, and upcoming stops (with live expected arrival times), where tapping any stop sets it as "My Stop", **so that** I see the full journey at a glance.
- **Priority:** P0 | **Points:** 11 | **Dependencies:** `US-702`
- **Acceptance Criteria:**
  - `Given` Bus 101 is between Allen Sangyan and Indra Vihar
  - `When` the commuter expands the Ionic bottom sheet and taps `Gumanpura`
  - `Then` `Talwandi Circle` & `Allen Sangyan` show `Departed`, the animated bus indicator sits between `Allen Sangyan` and `Indra Vihar`, and the pinned header updates to `"To Gumanpura: 6 min • Final Dest: 18 min"`.

#### `US-704` — Multi-Bus Switcher & Stale Signal Trust UI
- **As a** Commuter, **I want** to switch easily between all live buses on the same route (`Bus 101: 8m`, `Bus 105: 16m`, `Bus 108: 24m`) and see honest badges if GPS turns stale, **so that** I always pick the best live bus.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-703`, `US-503`
- **Acceptance Criteria:**
  - `Given` 3 buses active on Route `101-UP` and Bus 101 goes `STALE` (> 90s without ping)
  - `When` viewing Bus 101
  - `Then` its badge switches to amber `"Last seen 2m ago"`, marker greys out, and tapping `"Bus 105 • 16m"` switches the map & WebSocket subscription instantly.

---

### EPIC-08: Admin Live Fleet Radar & Manual Dispatch Overrides (Phase 2)
**Goal:** Give Kota control room operators full live situational awareness and emergency fallback controls.

#### `US-801` — Admin Live Fleet Command Center Map & KPI Bar
- **As a** Control Room Dispatcher, **I want** a real-time map showing every active bus in Kota color-coded by status (`On Time`, `Delayed`, `Stale GPS`, `Breakdown/Off-Route`) alongside live KPI counters, **so that** I detect operational issues within seconds.
- **Priority:** P0 | **Points:** 13 | **Dependencies:** `US-701`
- **Acceptance Criteria:**
  - `Given` 40 active buses streaming in Kota
  - `When` Dispatcher opens the Live Fleet Radar
  - `Then` all 40 markers update smoothly via WebSocket, filterable by route or health state; clicking any bus opens a side inspector showing driver phone, battery %, speed, last ping age, and live timeline.

#### `US-802` — Manual Bus Status / Location Override & Force-End Trip
- **As a** Control Room Dispatcher, **I want** to manually update a bus's current stop, mark a breakdown/diversion, or force-end an orphaned trip when GPS fails, **so that** passengers keep getting accurate service info.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-801`
- **Acceptance Criteria:**
  - `Given` Bus 101 has `STALE` GPS
  - `When` Dispatcher sets manual override: `Current Stop = Gumanpura`, `Status = MANUAL_TRACKING`, `Reason = "Driver phone battery dead"`
  - `Then` passenger apps reflect the updated stop with a `"Dispatcher Updated"` indicator, an immutable audit record is written to `audit_logs`, and the override auto-clears if live GPS resumes or after 30 min.

#### `US-803` — Historical Trip Breadcrumb Replay Inspector
- **As a** Fleet Manager, **I want** to select any past trip and replay its GPS trace on the map with speed and stop-arrival timestamps, **so that** I can audit delays and investigate complaints objectively.
- **Priority:** P1 | **Points:** 8 | **Dependencies:** `US-501`, `US-602`
- **Acceptance Criteria:**
  - `Given` a completed trip from the last 30 days
  - `When` Admin opens Trip Replay and scrubs the playback timeline
  - `Then` the bus marker moves along recorded `telemetry_history` points showing speed, timestamp, and stop geofence crossings.

---

### EPIC-09: Smart Journey Planner — Interchange & Faster Alternatives (Phase 3)
**Goal:** Help Kota riders travel anywhere in the city even when no single direct bus connects origin and destination.

#### `US-901` — 1-Transfer Interchange Routing Engine
- **As a** Commuter travelling between two corridors with no direct bus (e.g., `Coral Park` → `Landmark City`), **I want** the app to suggest optimal 1-interchange journeys with boarding stop, transfer stop, walking link, and combined live ETA, **so that** I can still use public buses.
- **Priority:** P1 | **Points:** 16 | **Dependencies:** `US-304`, `US-603`
- **Acceptance Criteria:**
  - `Given` Route A serves Coral Park → Aerodrome Circle and Route B serves Aerodrome Circle (within 350m transfer stop) → Landmark City
  - `When` user searches `Coral Park → Landmark City`
  - `Then` the engine returns up to 3 ranked 1-transfer itineraries showing Leg 1 Bus + ETA, Transfer Walk Distance + Wait Buffer (≥ 3 min), Leg 2 Bus + expected connecting ETA, and total journey duration in < 400ms.

#### `US-902` — Nearby Faster Alternative Bus Recommendations
- **As a** Commuter whose preferred bus is 25 minutes away, **I want** the app to suggest an alternative bus arriving in 8 minutes that drops me within 500m of my destination, **so that** I save time.
- **Priority:** P1 | **Points:** 10 | **Dependencies:** `US-304`, `US-603`
- **Acceptance Criteria:**
  - `Given` best direct bus ETA > 20 min and another route has an active bus ETA ≤ 12 min with a drop stop ≤ 500m from destination
  - `When` search results render
  - `Then` a highlighted `"Faster Alternative (Save ~12 min • 350m walk at destination)"` card displays above slower options.

#### `US-903` — Interactive Multi-Leg Journey View in Passenger App
- **As a** Commuter selecting a 1-transfer journey, **I want** to visualize both bus legs and the walking transfer segment clearly on map & timeline, **so that** I don't get confused at the interchange stop.
- **Priority:** P1 | **Points:** 11 | **Dependencies:** `US-901`, `US-702`
- **Acceptance Criteria:**
  - `Given` user selects a 2-leg interchange itinerary
  - `When` the journey view opens
  - `Then` Leg 1 renders in blue, transfer walk renders as a dashed line, Leg 2 renders in emerald green, and both incoming buses track live on the map.

---

### EPIC-10: Commuter Accounts, Favourites & Proactive Alerts (Phase 3)
**Goal:** Turn one-time searches into effortless daily habits via saved commutes and timely arrival/diversion push notifications.

#### `US-1001` — Optional Passenger Login (Phone OTP / Google) & Device Token Sync
- **As a** Regular Commuter, **I want** to sign in optionally with my Indian mobile OTP or Google account, **so that** my favourites, alerts, and trip history sync across devices.
- **Priority:** P1 | **Points:** 8 | **Dependencies:** `US-101`
- **Acceptance Criteria:**
  - `Given` a guest user with local favourites
  - `When` they complete OTP verification (`+91`)
  - `Then` local favourites merge cleanly into PostgreSQL, FCM token registers for push alerts, and guest browsing continues working seamlessly if logged out.

#### `US-1002` — Favourite Stops, Routes & Saved Commutes on Home Screen
- **As a** Daily Student Commuter, **I want** to bookmark my regular stops and `Hostel → Coaching` route and see live next-bus ETAs directly on Home, **so that** I don't search every morning.
- **Priority:** P0 | **Points:** 8 | **Dependencies:** `US-1001`, `US-301`
- **Acceptance Criteria:**
  - `Given` user saves `Talwandi Circle → Railway Station` as a Favourite
  - `When` user opens the app next morning
  - `Then` the top Home strip immediately renders `"Talwandi → Station • Bus 101 in 6 min (Live)"` with 1-tap launch into Live Tracking.

#### `US-1003` — Proactive Bus Arrival Push Notifications ("Notify 10 Min Before")
- **As a** Commuter getting ready at home, **I want** to set an alert for a bus/stop (e.g., *"Alert me when Bus 101 is 10 mins from Talwandi Circle"*), **so that** I don't have to keep staring at the app.
- **Priority:** P0 | **Points:** 13 | **Dependencies:** `US-603`, `US-1001`
- **Acceptance Criteria:**
  - `Given` user sets a 10-minute alert for Bus 101 at Talwandi Circle (max 5 active alerts/user)
  - `When` the ETA Engine recalculates Bus 101 ETA to Talwandi Circle ≤ 10 minutes
  - `Then` `notification-alert-service` sends exactly **one** high-priority FCM push notification, marks the alert `TRIGGERED` (preventing duplicates), and tapping the notification deep-links directly into Bus 101 Live Tracking.

#### `US-1004` — Admin Service Alerts, Route Diversions & Targeted Broadcasts
- **As a** Control Room Dispatcher, **I want** to publish bilingual delay, diversion, or route suspension alerts targeted to specific routes/stops or city-wide, **so that** affected riders are warned immediately.
- **Priority:** P1 | **Points:** 9 | **Dependencies:** `US-1001`, `US-1002`
- **Acceptance Criteria:**
  - `Given` Dispatcher publishes a `WARNING` diversion alert on Route `101-UP` with Push enabled
  - `When` alert becomes active
  - `Then` all passengers with Route `101-UP` in Favourites receive an FCM push, and every user viewing Home, Stop Board, or Bus 101 sees the alert banner until `expires_at`.

---

### EPIC-11: Occupancy, Complaints/Feedback & Trip History (Phase 4)
**Goal:** Enrich commuter comfort, safety, and accountability loop.

#### `US-1101` — Driver One-Tap & Rider-Confirmed Bus Occupancy Status
- **As a** Commuter, **I want** to see whether an incoming bus has Available Seats, Moderate Crowd, or High Crowd, **so that** I can decide whether to board or wait for the next bus.
- **Priority:** P2 | **Points:** 10 | **Dependencies:** `US-402`, `US-703`
- **Acceptance Criteria:**
  - `Given` Driver taps `HIGH` crowd on the Active Trip Cockpit
  - `When` event broadcasts via WebSocket
  - `Then` passenger search results and Live Tracking display a red `"Crowded"` badge with updated timestamp; badge decays automatically after 20 minutes or 5 stops (BR-07).

#### `US-1102` — Passenger Feedback & Structured Complaint Submission
- **As a** Commuter, **I want** to submit a complaint against a specific bus (e.g., bus didn't stop, wrong GPS, rash driving, AC not working) and track its resolution status, **so that** transit quality improves.
- **Priority:** P2 | **Points:** 10 | **Dependencies:** `US-1001`, `US-703`
- **Acceptance Criteria:**
  - `Given` user opens "Report Issue" from Bus 101 tracking screen
  - `When` user selects `"Bus did not stop"`, adds optional note, and submits
  - `Then` backend auto-attaches `trip_id`, `bus_id`, `route_id`, and current bus GPS snapshot, enforces 15-min duplicate throttling (BR-10), returns Ticket ID, and queues it in Admin Complaints.

#### `US-1103` — Admin Complaint Triage & Commuter Resolution Notification
- **As a** Fleet Manager, **I want** to filter complaints, inspect linked GPS replay evidence, change status (`OPEN → IN_REVIEW → RESOLVED`), and send a resolution note, **so that** grievances close transparently.
- **Priority:** P2 | **Points:** 8 | **Dependencies:** `US-1102`, `US-803`
- **Acceptance Criteria:**
  - `Given` an `OPEN` complaint ticket
  - `When` Admin marks it `RESOLVED` with resolution notes
  - `Then` the commuter receives a push notification and updated ticket status in-app.

#### `US-1104` — Passenger Trip History & Frequent Route Insights
- **As a** Commuter, **I want** to view my recently tracked/completed bus journeys, **so that** I can quickly repeat frequent trips or reference a past bus number.
- **Priority:** P2 | **Points:** 6 | **Dependencies:** `US-1001`
- **Acceptance Criteria:**
  - `Given` an authenticated commuter tracks or boards a bus
  - `When` opening "My Trips"
  - `Then` the last 30 journeys display with date, route, boarding/drop stops, and 1-tap "Track Route Now" button (with option to clear history for DPDP privacy).

---

### EPIC-12: Fleet Analytics, ETA v2, Microservices Split & Multi-City Scale (Phase 4)
**Goal:** Mature Kota Live Bus Tracker into an enterprise-grade, multi-city Rajasthan ITS platform.

#### `US-1201` — Operational Analytics Dashboard & CSV/PDF Reports
- **As a** Transport Authority Official, **I want** daily/monthly reports on trips completed, GPS availability %, route punctuality, ETA accuracy (MAE), and top searched commuter O-D corridors, **so that** I can optimize bus allocation.
- **Priority:** P1 | **Points:** 13 | **Dependencies:** `US-602`, `US-801`
- **Acceptance Criteria:**
  - `Given` 7+ days of live trip data
  - `When` Auditor selects a date range and clicks "Export Report"
  - `Then` dashboard renders interactive charts and exports accurate CSV datasets in < 3 seconds without locking transactional tables (using pre-aggregated daily rollups).

#### `US-1202` — Segment-Historical Time-of-Day ETA Engine v2
- **As a** Commuter during Kota coaching peak rush hours, **I want** ETAs to learn historical traffic speeds per route segment by hour-of-day and weekday/weekend, **so that** ETA MAE drops below 90 seconds.
- **Priority:** P1 | **Points:** 13 | **Dependencies:** `US-603`, `US-1201`
- **Acceptance Criteria:**
  - `Given` 14 days of historical `trip_stop_events`
  - `When` nightly aggregation job builds `segment_speed_profiles (route_id, segment_idx, day_type, hour_bucket)`
  - `Then` ETA engine blends live speed with matching hour-bucket historical speed, measurably reducing MAE vs. v1 in backtest evaluation.

#### `US-1203` — Independent Microservice Extraction (`telemetry-ingestion` & `realtime-gateway`)
- **As a** Platform Architect, **I want** to deploy `telemetry-ingestion-service`, `eta-routing-engine-service`, and `realtime-gateway-service` as independently autoscaled containers connected via Redis Streams/PubSub, **so that** 50,000+ concurrent passengers never impact GPS ingestion or Admin writes.
- **Priority:** P1 | **Points:** 10 | **Dependencies:** `US-501`, `US-701`
- **Acceptance Criteria:**
  - `Given` a load test simulating 500 buses (100 pings/sec) and 20,000 WebSocket clients
  - `When` `realtime-gateway` scales horizontally from 2 to 6 pods
  - `Then` zero telemetry packets drop, ingestion p95 stays < 100ms, and WebSocket fan-out stays < 2.5s.

#### `US-1204` — Multi-City Onboarding Kit & GTFS Export
- **As a** Super Admin, **I want** to onboard a second city (e.g., `Jaipur` or `Udaipur`) from Admin Portal via GTFS/CSV upload and enable city selection in Passenger App, **so that** statewide expansion takes days instead of months.
- **Priority:** P2 | **Points:** 8 | **Dependencies:** `US-102`, `US-203`
- **Acceptance Criteria:**
  - `Given` a Super Admin creates city `Udaipur` and imports stops/routes
  - `When` a Passenger selects `Udaipur` (or GPS auto-detects Udaipur bounding box)
  - `Then` all maps, searches, stops, and live feeds cleanly isolate to Udaipur data; GTFS export passes official GTFS validator checks.

---

## 3. Sprint Delivery Schedule (20 Weeks — 10 Sprints)

```mermaid
flowchart TB
    S1["Sprint 1-2 (Weeks 1-4)<br/>EPIC-01 + EPIC-02<br/>Monorepo, Auth, PostGIS,<br/>Admin Routes/Stops/Buses"]
    S3["Sprint 3 (Weeks 5-6)<br/>EPIC-03<br/>PHASE 1 RELEASE:<br/>Static Kota Bus App + PWA"]
    S4["Sprint 4-5 (Weeks 7-10)<br/>EPIC-04 + EPIC-05 + EPIC-06<br/>Driver App, Hybrid Ingest,<br/>GPS Simulator, Map Match, ETA v1"]
    S6["Sprint 6 (Weeks 11-12)<br/>EPIC-07 + EPIC-08<br/>PHASE 2 GOLDEN CORRIDOR BETA:<br/>Live Map, Timeline, Admin Radar"]
    S7["Sprint 7-8 (Weeks 13-16)<br/>EPIC-09 + EPIC-10<br/>PHASE 3 PUBLIC LAUNCH:<br/>Interchange, Favourites, Push Alerts"]
    S9["Sprint 9-10 (Weeks 17-20)<br/>EPIC-11 + EPIC-12<br/>PHASE 4 SCALE:<br/>Occupancy, Complaints, ETA v2,<br/>Microservices Split, Multi-City"]

    S1 --> S3 --> S4 --> S6 --> S7 --> S9
```

---

## 4. Engineering Governance: Definition of Ready (DoR) & Definition of Done (DoD)

### Definition of Ready (Before Entering a Sprint)
- Story has clear Persona, Gherkin Acceptance Criteria, and API/UI contract link.
- Edge cases (offline, stale GPS, Hindi copy, empty state) are explicitly identified.
- External dependencies (e.g., Kota GPX route traces or SMS DLT templates) are unblocked.

### Definition of Done (Before Marking Story Complete)
- TypeScript compiles cleanly (`strict: true`) with zero lint warnings across shared libs.
- Unit tests written & passing (≥ 80% coverage on ETA, Map-Matching, Auth, and Routing logic).
- API integration tests (`Supertest`) pass against Dockerized PostGIS + Redis.
- GPS-dependent stories verified via **Synthetic GPS Replay Simulator (`US-504`)** AND tested on a real budget Android device (for Driver/Passenger apps).
- Both English and Hindi strings updated in translation bundles.
- OpenAPI/Swagger & WebSocket contract docs updated; PR peer-reviewed & merged.
