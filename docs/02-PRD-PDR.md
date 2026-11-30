# Kota Live Bus Tracker — Product Requirements & Product Design Document (PRD / PDR)

**Document ID:** `KBT-PRD-003`  
**Version:** 1.0  
**Apps Covered:**  
1. **Passenger Mobile App & PWA** (Ionic 8 + Angular 18+ + Capacitor 6)  
2. **Driver Telemetry App** (Ionic 8 + Angular 18+ + Capacitor 6 — Android First)  
3. **Admin & Fleet Operations Portal** (Angular 18+ Web SPA)  

---

## 1. Product Philosophy & Design Principles

1. **Time-to-Answer < 3 Seconds:** A commuter standing in Kota heat or rain should see *"Next bus to my stop in 6 mins"* within 3 seconds of opening the app—without a login wall.
2. **Map + Timeline Dual Clarity:** Some users read maps intuitively; others prefer a linear train-tracker style stop timeline. Every tracked bus combines a **live smooth-moving map** with a **draggable Ionic bottom-sheet stop timeline**.
3. **Radical Honesty on Live Data:** Always distinguish **Live GPS** (pulsing green beacon + "Live • 4s ago") from **Lagging/Stale** (amber/grey + "Last seen 2m ago") and **Scheduled Only** ("Scheduled • Live GPS unavailable").
4. **Driver Zero-Cognitive-Load UX:** Drivers operate heavy electric vehicles in dense traffic. Every Driver App interaction during a shift must be large-target (`≥ 56px` touch targets), high-contrast, Hindi-first, and ≤ 2 taps.
5. **Bilingual First-Class (`EN` / `HI`):** Full runtime language switching between English and Hindi (Devanagari), plus Hinglish phonetic landmark search (e.g., searching `"talwandi"`, `"allen"`, `"station"`, `"गूमानपुरा"` resolves accurately).

---

## 2. Application 1: Passenger Mobile App (Ionic + Angular)

### 2.1 End-to-End Passenger Journey Flow

```mermaid
flowchart TD
    A["App Launch (Guest Mode Allowed)"] --> B["Home Screen<br/>Auto-Locate + Live Radar Map +<br/>Nearby Stops + Saved Favourites"]
    B -->|"Tap 'Where do you want to go?'"| C["Route & Destination Search<br/>From (Auto/Manual) → To"]
    B -->|"Tap Nearby Stop"| D["Stop Board Screen<br/>All Incoming Buses + Live ETAs"]
    B -->|"Tap Bus Pin on Map"| E["Bus Details & Live Tracking Screen"]
    C --> F["Search Results Screen<br/>Direct Buses + Faster Alternatives +<br/>1-Transfer Interchange Options"]
    D --> E
    F -->|"Select Bus / Trip"| E
    E --> G["Live Tracking View (Split)<br/>Top: Live Animated Map + Route Polyline<br/>Bottom Sheet: Complete Stop Timeline"]
    G --> H["Tap Stop on Map/Timeline<br/>Select Boarding Stop → Custom ETA"]
    G --> I["Set Arrival Alert<br/>(5 / 10 / 15 min before stop)"]
    G --> J["View Occupancy / Delay /<br/>Submit Complaint / Save Favourite"]
```

### 2.2 Detailed Functional Requirements — Passenger App

#### Module P1: Home Screen & Live City Radar (`FR-P01` to `FR-P06`)
- **FR-P01 (Auto-Location & City Selection):** On open, request foreground GPS permission gracefully. If granted, center on user location in Kota (fallback: user's last selected city/stop or manual stop picker if denied).
- **FR-P02 (Search Bar Trigger):** Prominent top bar: *"Where do you want to go?"* / *"आपको कहाँ जाना है?"*. Supports searching by Stop Name, Bus Number (e.g., `101`), Landmark/Coaching alias (e.g., `Allen Sangyan`, `City Mall`, `Railway Station`).
- **FR-P03 (Live Nearby Map):** Interactive vector map (MapLibre) showing user blue dot, nearby bus stop markers (within 1.5 km), and live active bus icons rotating along travel heading with route number badges.
- **FR-P04 (Nearby Stops Card List):** Collapsible Ionic drawer listing top 5 nearest stops sorted by walking distance (`180m • 2 min walk`), displaying active bus count and the next 2 arriving buses with live ETAs.
- **FR-P05 (Pinned Favourites Strip):** If user has saved stops/routes, display quick-glance horizontal cards above nearby stops showing live countdowns without tapping.
- **FR-P06 (Active Service Alert Banner):** If Admin has published a city-wide or nearby-route disruption/diversion alert, show a dismissible high-visibility amber/red banner at the top of Home.

#### Module P2: Source-to-Destination Journey Search & Interchange (`FR-P07` to `FR-P12`)
- **FR-P07 (Origin & Destination Selection):** Default `From` to nearest bus stop to current GPS location (editable); `To` searched via debounced autocomplete (fuzzy + Hindi/English + landmark aliases) + recent searches. Swap `From ↔ To` button.
- **FR-P08 (Direct Bus Discovery):** Return all active and scheduled routes serving a boarding stop near `From` (≤ 800m) and an alighting stop near `To` (≤ 800m) **in the correct direction of travel** (`boarding.sequence < alighting.sequence`).
- **FR-P09 (Live Ranked Results):** For each matching route, display:
  - Bus Number & Type badge (e.g., `101 • Electric AC`),
  - Boarding Stop & walking distance, Drop Stop,
  - All currently active buses heading toward the boarding stop sorted by **soonest live ETA** (e.g., `8 min (Live)`, `16 min (Live)`, `24 min (Scheduled)`),
  - Total estimated journey duration, number of stops, occupancy chip, and delay badge.
- **FR-P10 (1-Transfer Interchange Planner — Phase 3):** When zero direct buses exist (or direct wait > 30 min), compute up to 3 optimal **1-interchange options**:
  - Leg 1: Boarding Stop → Transfer Stop (Bus A + live ETA),
  - Transfer Step: Walking distance & transfer wait buffer (e.g., *"Walk 120m to Aerodrome Circle Stop B • Wait ~6 min"*),
  - Leg 2: Transfer Stop → Drop Stop (Bus B + live ETA),
  - Total end-to-end journey time.
- **FR-P11 (Faster Alternative Suggestion — Phase 3):** If the selected bus ETA > 20 minutes and another route approaches within ≤ 10 minutes dropping within 500m of the destination, display a *"Faster Alternative Available"* callout card.
- **FR-P12 (No-Service / Night Hours State):** Outside operating hours, clearly display *"Buses are currently off-service. First bus on Route 101 tomorrow at 06:00 AM"* instead of an empty error screen.

#### Module P3: Bus Details, Live Tracking Map & Stop Timeline (`FR-P13` to `FR-P21`)
- **FR-P13 (Bus Overview Header):** Displays Bus Number (`101`), Vehicle Registration (`RJ-20-PA-XXXX`), Type (`Electric Bus`), Route Name (`Talwandi → Railway Station`), Current Status pill (`On Time`, `Running 12 min late`, `Diverted`, `Breakdown`), Occupancy chip (`Seats Available` / `Moderate` / `Crowded`), and Live Telemetry indicator (`Live • 4s ago`).
- **FR-P14 (Real-Time Animated Tracking Map):**
  - Full route polyline rendered cleanly (completed segment muted grey; remaining segment vibrant transit blue/teal).
  - Smooth client-side marker interpolation (`requestAnimationFrame` lerp between WebSocket updates over 3–5s) with heading arrow rotation so the bus glides smoothly along the road instead of teleporting.
  - All stop pins plotted along the route; user's selected boarding stop highlighted distinctly.
  - Controls: *"Re-center on Bus"*, *"Show My Location"*, *"Toggle Route Direction (Up/Down)"*, *"Share Live Bus Status"* (deep link / WhatsApp share text!).
- **FR-P15 (Interactive Stop Tap):** Tapping any upcoming stop pin on the map opens a mini popover showing exact live ETA, remaining distance, and *"Set Boarding Stop"* / *"Set Arrival Alert"* actions.
- **FR-P16 (Complete Stop Timeline — Ionic Draggable Bottom Sheet):**
  - Snap heights: `30%` (peek over map), `65%` (balanced), `92%` (full list).
  - Vertical railway-tracker style spine showing every ordered stop:
    - **Departed Stops:** Muted checkmark + actual departure time (e.g., `10:05 AM • Departed`).
    - **Current Bus Position Indicator:** Animated bus icon positioned proportionally *between* the previous departed stop and the next stop (e.g., *"Passing Indra Vihar • 4 min to Gumanpura"*).
    - **Upcoming Stops:** Bold text + live expected arrival time (`Expected 10:18 AM • in 6 min`) + schedule variance (`+4m late` or `On time`).
- **FR-P17 (Custom Boarding Stop ETA Recalculation):** User taps any upcoming stop in the timeline to lock it as *"My Stop"*; top banner pins live countdown to that exact stop and final destination arrival time.
- **FR-P18 (Live Delay Explanation):** When delay ≥ 5 min, show structured delay status (e.g., *"Bus 101 is running 12 min late due to heavy traffic near Gumanpura"*) when flagged automatically or by Ops.
- **FR-P19 (Stale / Offline Fallback Behavior):** If bus telemetry ages > 90s, turn bus marker amber/grey, display warning banner (*"Live GPS signal weak — last updated 2 min ago near Indra Vihar"*), and avoid showing misleadingly confident 1-minute ETAs.
- **FR-P20 (Stop Board View):** Tapping any Bus Stop shows a dedicated Departure Board listing every route stopping there and all incoming buses sorted chronologically.
- **FR-P21 (Switch Between Buses on Same Route):** Quick top pill switcher (`Bus 101 • 8m` | `Bus 105 • 16m` | `Bus 108 • 24m`) lets users compare multiple buses on the same route without going back.

#### Module P4: Arrival Alerts, Favourites, Crowd, Feedback & Profile (`FR-P22` to `FR-P29`)
- **FR-P22 (Arrival Push Alerts — Phase 3):** From Bus Details or Stop Board, user taps **"Notify Me"** → selects boarding stop & lead time (`5`, `10`, `15`, `20` mins before arrival) → receives high-priority push notification (*"Bus 101 is 10 mins away from Talwandi Circle — Head to the stop now!"*). Supports one-tap cancel.
- **FR-P23 (Favourites Management — Phase 3):** Save Favourite Stops, Favourite Routes, and Favourite O-D Commutes (e.g., *"Hostel → Railway Station"*). Stored locally for guests (Capacitor Preferences) and cloud-synced upon login.
- **FR-P24 (Route Change & Service Disruption Notifications):** Users with saved favourite routes/stops automatically subscribe to FCM topic/targeted push alerts for breakdowns, route diversions, or weather suspensions.
- **FR-P25 (Occupancy Display & Optional Crowdsourcing — Phase 4):** Display crowd badge (`Low / Moderate / High`) with freshness timestamp; riders aboard (within 100m of bus) may optionally tap *"Confirm / Update Crowd Level"*.
- **FR-P26 (Complaint & Feedback Submission — Phase 4):** Structured form pre-filled with Bus Number, Route, Trip ID, and timestamp; categories: `Bus did not stop`, `Severe delay`, `Wrong GPS location`, `Rude behavior / Safety`, `Cleanliness / AC issue`, `Wrong route/stop info`; optional comment & photo attachment; generates Ticket ID with status tracking (`Open → In Review → Resolved`).
- **FR-P27 (Trip History — Phase 4):** Automatically records recently tracked journeys / completed commutes (opt-in) so users can re-check frequent trips in 1 tap.
- **FR-P28 (Lightweight Auth):** Guest mode default; Phone OTP (India `+91`) or Google Sign-In optional for multi-device sync, alerts, and complaints.
- **FR-P29 (Offline Schedule Cache):** Automatically caches Kota's compact route/stop/timetable catalog (~1.5 MB JSON) in local IndexedDB/SQLite so users can search routes and stops even with zero internet connection.

### 2.3 Key Passenger Screen Wireframe Layout (Live Tracking + Timeline)

```text
+----------------------------------------------------+
| [<]  Bus 101 • Electric       [LIVE • 4s]   [Bell] |
|      Talwandi → Railway Station   [Seats: Moderate]|
+----------------------------------------------------+
|  [!] Running 4 min late • Next: Gumanpura (4 min)  |
+----------------------------------------------------+
|                                                    |
|         [ LIVE VECTOR MAP (MapLibre GL) ]          |
|       o Talwandi -----> [BUS >>] -----> o Gumanpura|
|                                         \          |
|                       (You)              o Station |
|                                      [MyLoc][Recen]|
+----------------------------------------------------+
|  ================  (Drag Handle)  ===============  |
|  Your Stop: Talwandi Circle  | Dest: 10:28 AM      |
|  [Bus 101: 4m] [Bus 105: 16m] [Bus 108: 24m]       |
|                                                    |
|  (✓) Talwandi Circle       10:00 AM • Departed     |
|   |                                                |
|  (✓) Allen Sangyan         10:05 AM • Departed     |
|   |                                                |
|  [🚌] Passing Indra Vihar  • 22 km/h               |
|   |                                                |
|  (●) Gumanpura (Next)      10:18 AM • in 4 min     |
|   |                                                |
|  (○) Aerodrome Circle      10:22 AM • in 8 min     |
|   |                                                |
|  (★) Railway Station       10:28 AM • in 14 min    |
|                                                    |
|  [★ Save Route]   [🔔 Alert Me]   [⚠ Report Issue] |
+----------------------------------------------------+
```

---

## 3. Application 2: Driver Telemetry Mobile App (Ionic + Angular + Capacitor)

### 3.1 Driver Operational Flow

```mermaid
flowchart LR
    L["Driver Login<br/>(Phone + PIN/OTP)<br/>Device Bound"] --> S["Select Assigned Bus<br/>& Directional Route<br/>(e.g., 101-UP)"]
    S --> P["Pre-Trip Health Check<br/>GPS Lock ✓ | Battery ✓<br/>Background Perm ✓"]
    P -->|"Tap Big Green Button"| A["ACTIVE TRIP COCKPIT<br/>Foreground GPS Service ON<br/>Pings every 5s"]
    A --> O["1-Tap Actions:<br/>Crowd: Low/Med/High<br/>Alert: Traffic/Breakdown"]
    A -->|"Terminal Reached /<br/>Tap End Trip"| E["Trip Completed Summary<br/>Distance, Duration, Avg Speed<br/>Prompt: Start Return Trip (101-DOWN)?"]
```

### 3.2 Detailed Functional Requirements — Driver App (`FR-D01` to `FR-D13`)
- **FR-D01 (Simple Authentication):** Login via Driver Phone Number + 4–6 digit PIN (or OTP) provisioned by Admin. Persistent session with device binding to prevent unauthorized spoofing.
- **FR-D02 (Assigned Bus & Route Picker):** Auto-displays driver's assigned bus (editable if swapped by supervisor) and directional routes (`101-UP: Talwandi → Station` vs. `101-DOWN: Station → Talwandi`).
- **FR-D03 (Pre-Trip Permission Guard):** Before starting a trip, checks and guides the driver through: (a) GPS High Accuracy enabled, (b) Background Location granted, (c) Android Battery Optimization disabled (`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`), (d) Network available.
- **FR-D04 (Start / Pause / Resume / End Trip):** Extra-large confirmation buttons (`Start Trip`, `Break / Pause`, `End Trip` with slide-to-confirm to prevent accidental pocket taps).
- **FR-D05 (Instant Return-Trip Flip):** Upon ending `101-UP` at Railway Station, show a single huge button: **"Start Return Trip (101-DOWN: Station → Talwandi)"** to eliminate re-selection friction.
- **FR-D06 (Background Foreground-Service GPS Engine):** Streams `(lat, lng, accuracy_m, speed_mps, bearing, battery_pct, device_timestamp_utc)` every **5 seconds** (or 15 meters moved, whichever comes first; drops to 15s when stationary to save battery). Runs inside a dedicated Android Foreground Service displaying persistent notification *"Kota Bus Active: Route 101"*.
- **FR-D07 (Offline Store-and-Forward Queue):** When cellular data drops, saves GPS packets locally in SQLite (up to 5,000 points) and syncs chronologically in compressed batches (`POST /v1/telemetry/batch`) when connectivity returns.
- **FR-D08 (Live Cockpit Status Strip):** Displays current GPS signal strength (Green/Amber/Red), Internet sync status (Synced / Buffering N pings), Next Stop name, and Current Speed.
- **FR-D09 (One-Tap Occupancy Controls):** Three large color-coded buttons on the active trip screen: **Green (Seats Available)** | **Yellow (Moderate)** | **Red (Full / Standing)**.
- **FR-D10 (One-Tap Operational Incident Buttons):** Quick buttons for **Heavy Traffic Delay**, **Bus Breakdown**, **Route Diversion**, and **Emergency SOS (calls Depot Control Room)**.
- **FR-D11 (Audio/Haptic Stop Arrival Cue — Optional):** Subtle chime when passing terminal or if GPS stays disconnected for > 2 minutes.
- **FR-D12 (Hindi-First UI):** Default language toggleable between Hindi and English with clear iconography so drivers with limited English fluency operate effortlessly.
- **FR-D13 (Low Data & Battery Budget):** Consumes **< 6% battery/hour** with screen off and **< 15 MB mobile data per 10-hour shift**.

---

## 4. Application 3: Admin & Fleet Operations Dashboard (Angular Web Portal)

### 4.1 Admin Roles (RBAC)
1. **Super Admin:** Full multi-city configuration, user/role management, system settings, API keys.
2. **City Fleet Manager:** Manages buses, routes, stops, timetables, drivers, reports for assigned `city_id`.
3. **Control Room Dispatcher:** Monitors live fleet map, executes manual bus overrides, triggers diversion/breakdown alerts, resolves complaints.
4. **Read-Only Auditor / Authority Viewer:** Views live map, compliance KPIs, and exports reports (ideal for KCTSL / municipal officials).

### 4.2 Detailed Functional Requirements — Admin Portal (`FR-A01` to `FR-A14`)
- **FR-A01 (Operations Overview Dashboard):** Real-time KPI cards: Total Fleet, Active Trips Now, Buses On-Time %, Delayed Buses, GPS-Stale / Offline Alerts, Open Complaints, Today's Completed Trips, Active Commuters Online.
- **FR-A02 (Live Fleet Command Center Map):** Full-screen interactive map plotting **every active bus in Kota** simultaneously with color-coded health:
  - Green: Live & On Time
  - Amber: Delayed (> 5 min)
  - Orange: GPS Stale (> 90s)
  - Red: Breakdown / SOS / Off-Route
  - Clicking a bus opens a right-hand telemetry drawer (Driver name & phone, Bus Reg, Speed, Battery %, Last Ping age, Stop progress, Quick Actions).
- **FR-A03 (Manual Telemetry & Status Override):** If a bus's GPS fails mid-trip, Dispatcher can manually mark current stop, set delay minutes, set status (`BREAKDOWN`, `DIVERTED`, `MANUAL_TRACKING`), or forcefully terminate an orphaned trip—with full audit trail.
- **FR-A04 (Bus Fleet Management):** CRUD for vehicles: Bus Display Number (`101`), Registration (`RJ-20-PA-4102`), Type (`Electric AC`, `Electric Non-AC`, `CNG`, `Mini`), Seating/Standing Capacity, GPS Hardware Device IMEI / Operator Vehicle ID (for Hybrid Ingestion mapping), Active/Maintenance status.
- **FR-A05 (Stop Management & Geofencing):** Interactive map pin-drop CRUD for Stops: Stop Code, English Name, Hindi Name, Search Aliases, Exact Lat/Lng, Road Side/Direction tag, Geofence Radius (default `45m`, configurable for wide circles like Aerodrome Circle). Supports CSV/GeoJSON bulk import.
- **FR-A06 (Visual Route & Polyline Editor):** Create directional routes (`101-UP`, `101-DOWN`), link ordered `route_stops`, set inter-stop scheduled travel times & default dwell times, and draw/snap exact road polylines via OSRM or upload recorded GPX files. Supports `DRAFT → REVIEW → PUBLISHED → ARCHIVED` workflow so broken edits never go live accidentally.
- **FR-A07 (Schedule & Timetable Management):** Define operating days (`Mon–Sun`, Holiday profiles), first/last bus, headways or explicit departure slots per route.
- **FR-A08 (Driver & Shift Assignment):** Manage driver profiles, license/phone, PIN reset, device unbinding (if driver changes phone), and default bus/route assignment.
- **FR-A09 (Trip Audit & Replay):** Inspect historical trips with visual map playback of recorded GPS breadcrumbs to investigate complaints (e.g., verify whether Bus 101 actually skipped Allen Sangyan stop).
- **FR-A10 (Service Alerts & Broadcast Notifications):** Compose alerts scoped to `City-Wide`, `Specific Route(s)`, or `Specific Stop(s)` with severity (`INFO`, `WARNING`, `CRITICAL`), bilingual text (EN/HI), active time window, and instant FCM push toggle.
- **FR-A11 (Complaint & Feedback Triage):** Filterable queue by status (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `DISMISSED`), category, bus, or route; displays linked bus telemetry snapshot; allows internal notes and resolution message sent back to the commuter.
- **FR-A12 (Analytics & Exportable Reports):** Daily/Weekly/Monthly dashboards + CSV/PDF export:
  - Daily Trips Executed vs. Scheduled,
  - GPS Uptime & Telemetry Freshness % per Bus/Driver,
  - Route Punctuality & Average Delay by Time-of-Day,
  - ETA Accuracy Audit (Predicted vs. Actual Arrival MAE),
  - Top Searched O-D Corridors & Underserved Demand Gaps (huge value for Kota planners!).
- **FR-A13 (GTFS Import / Export):** Export city transit network in standard GTFS zip format for sharing with Google Maps / municipal portals.
- **FR-A14 (Multi-City Switcher):** Super Admins seamlessly switch operational context across onboarded cities (`Kota`, `Jaipur`, `Udaipur`, etc.).

---

## 5. Non-Functional Requirements (NFRs)

| Category | ID | Requirement Specification |
| :--- | :--- | :--- |
| **Performance** | `NFR-01` | REST API p95 response time **< 200 ms** for Nearby Stops, Route Search, and Bus Details; **< 100 ms** for Telemetry Ingestion (`POST /telemetry`). |
| **Real-Time Latency** | `NFR-02` | End-to-end GPS propagation (Driver device capture → Server processing → Passenger WebSocket receipt) **≤ 3 seconds (p95)** on stable 4G. |
| **Scalability** | `NFR-03` | Support **500 active buses** (100 pings/sec) and **25,000 concurrent WebSocket passengers** per city cluster; horizontally scalable to 5,000+ buses across multiple cities. |
| **Availability** | `NFR-04` | **99.9%** uptime during Kota bus operating hours (`05:30 AM – 11:00 PM IST`). Zero-downtime rolling deployments. |
| **Mobile App Footprint** | `NFR-05` | Passenger Android APK/AAB size **< 20 MB**; cold startup to interactive Home Screen **< 2.5 seconds** on a 4 GB RAM Android phone. |
| **Driver Battery & Data** | `NFR-06` | Driver App background GPS consumes **< 6% battery/hour** and **< 15 MB data per 10-hour shift**. |
| **Offline Resilience** | `NFR-07` | Passenger App loads cached routes/stops offline; Driver App buffers up to **4 hours** of offline GPS pings locally with zero data loss on crash/reboot. |
| **Security & Privacy** | `NFR-08` | TLS 1.3 everywhere; JWT access tokens (15 min) + rotating refresh tokens; Driver device binding; Passenger live coordinates never persisted in DB; RBAC enforced server-side on every Admin route. |
| **Localization** | `NFR-09` | Full i18n (`@ngx-translate/core` or Angular i18n) supporting English (`en-IN`) and Hindi (`hi-IN`) across Passenger and Driver apps. |
| **Accessibility** | `NFR-10` | WCAG 2.1 AA contrast ratios (crucial for outdoor sunlight readability in Rajasthan summers!); minimum touch targets `48×48px` (Passenger) and `56×56px` (Driver). |
| **Browser & OS Support** | `NFR-11` | Passenger App: Android 9+ (API 28+), iOS 15+, Modern Mobile Chrome/Safari (PWA). Driver App: Android 9+. Admin Portal: Chrome/Edge/Firefox latest 2 versions (1280px+ desktop). |

---

## 6. Critical Edge Cases & Product Safeguards Matrix

| Edge Case Scenario | Expected System & UX Behavior |
| :--- | :--- |
| **Passenger denies GPS permission** | App gracefully defaults to Kota city center with a 1-tap *"Pick Your Area / Stop"* selector (Talwandi, Railway Station, Gumanpura, Landmark City, etc.). |
| **Driver phone loses 4G inside underpass** | Driver App buffers pings to SQLite; after 90s server marks bus `STALE` on passenger UI; on reconnect Driver App flushes batch, server updates live location immediately with latest packet and restores `LIVE` status. |
| **Bus deviates off planned route (roadblock/diversion)** | Map-matcher detects perpendicular distance > 150m from route polyline for 3 consecutive pings → marks trip `OFF_ROUTE`, alerts Admin Dispatcher, switches passenger ETA to straight-line/degraded mode with *"Possible diversion"* note. |
| **Two buses bunched back-to-back on same route** | Both buses render individually on map with slight cluster offset/z-index and appear separately in the bus switcher (`Bus 101: 4m`, `Bus 102: 5m`) so passengers can pick the less crowded second bus! |
| **Bus reaches terminal and sits idle** | Entering terminal geofence marks final stop `ARRIVED`; after 15 min idle, auto-completes trip and prompts Driver to start the return direction. |
| **Passenger leaves Live Map open in background** | Ionic `App.addListener('appStateChange')` pauses WebSocket map subscription when app is backgrounded for > 30s to save battery and server connections, resuming seamlessly on foreground focus. |
