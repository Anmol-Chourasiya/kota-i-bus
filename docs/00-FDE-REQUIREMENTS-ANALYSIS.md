# Kota Live Bus Tracker — Forward Deployed Engineer (FDE) Requirements Analysis & Technical Strategy

**Document ID:** `KBT-FDE-001`  
**Version:** 1.0  
**Target City (Phase 1):** Kota, Rajasthan (Architected for Multi-City Expansion: Jaipur, Udaipur, Jodhpur, Ajmer)  
**Approved Engineering Stack:** Ionic + Angular (Capacitor) for Mobile Apps | Angular for Admin Portal | Node.js + Express (TypeScript) for Backend  

---

## 1. Executive Summary (FDE Perspective)

The **Kota Live Bus Tracker** ("Where is my Train" for Kota's city electric buses) solves a high-frequency, high-anxiety urban mobility pain point: **commuter uncertainty**. In Kota—India's premier coaching hub—tens of thousands of students, parents, and daily commuters move daily across dense corridors (Talwandi, Vigyan Nagar, Indra Vihar, Mahaveer Nagar, Landmark City/Kunhadi, Coral Park, Gumanpura, Aerodrome Circle, Nayapura, and Kota Junction Railway Station). Waiting 20–35 minutes at an unmarked or unscheduled stop without knowing whether a bus just passed, broke down, or is 4 minutes away directly suppresses public transit adoption.

From a **Forward Deployed Engineering** standpoint, building the mobile UI and APIs is only **40% of the challenge**. The remaining **60%—where real-world transit deployments fail—is operational telemetry reliability, ground-truth route geometry, ETA credibility, driver adoption, and degraded-network resilience**.

This document dissects the initial concept, uncovers hidden operational & engineering gaps, establishes key Architecture Decision Records (ADRs) tailored to your **Ionic + Angular + Node.js/Express** stack, and provides a field-ready execution blueprint.

---

## 2. Requirements Synthesis & Translation Matrix

| Original Concept Pillar | Engineering Translation | Criticality | Delivery Phase |
| :--- | :--- | :---: | :---: |
| **Live Bus Tracking** (real-time marker & direction) | Sub-5s telemetry pipeline with route-snapped bearing interpolation over WebSockets (`Socket.IO`) | P0 | Phase 2 |
| **Nearby Bus Stops** (current location + buses + ETA) | Geospatial radius query (`ST_DWithin` in PostGIS) joined with live active trip ETA cache in Redis | P0 | Phase 1 (Static) / Phase 2 (Live) |
| **Live Bus Arrival Time (ETA)** | Hybrid ETA engine: route-distance remaining + segment EMA speed + historical time-of-day speed + stop dwell time | P0 | Phase 2 (v1) / Phase 4 (v2 ML/Traffic) |
| **Complete Route & Stop Timeline** | Ordered `route_stops` model with geofence arrival/departure state machine (`DEPARTED`, `APPROACHING`, `AT_STOP`, `UPCOMING`) | P0 | Phase 1 / Phase 2 |
| **Source-to-Destination Search + Interchange** | Direct route SQL/graph lookup + 1-transfer spatial interchange solver (walking transfer radius ≤ 350m) | P1 | Phase 1 (Direct) / Phase 3 (Interchange) |
| **Bus Arrival Notifications** | Server-side stateful alert watcher evaluating live ETA against user-defined thresholds (e.g., 10 min) via FCM/APNs | P1 | Phase 3 |
| **Favourites & Regular Commutes** | User-scoped saved stops, routes, and O-D pairs surfaced as live widgets on Home Screen | P1 | Phase 3 |
| **Bus Occupancy Status** | Driver/conductor 1-tap toggle (`LOW`, `MODERATE`, `HIGH`) with time-decay confidence + optional passenger crowdsourcing | P2 | Phase 4 |
| **Delays, Diversions & Service Alerts** | Automated schedule-deviation detector + Admin broadcast alert engine with route/stop targeting | P1 | Phase 3 / Phase 4 |
| **Complaints & Feedback** | Structured ticketing linked to `bus_id`, `trip_id`, `route_id`, and GPS snapshot at time of report | P2 | Phase 4 |
| **Hybrid GPS Data Acquisition** | Pluggable Telemetry Ingestion Adapters: (1) Vehicle GPS/AIS-140 feed, (2) Operator API polling, (3) Driver Mobile App | P0 | Phase 2 |
| **Admin Fleet Command Center** | Angular Web Portal for GTFS-compatible route/stop authoring, driver dispatch, live fleet wall, manual fallback overrides | P0 | Phase 1–4 |

---

## 3. FDE Field Reality & Gap Analysis (What the Initial Concept Missed)

An experienced FDE looks beyond the happy path. Below are **12 critical field realities** specific to Kota & Indian city transit that must be designed into the system from Day 1:

### 3.1 Telemetry & Hardware Gaps
1. **AIS-140 Mandated GPS Hardware Opportunity:** Most new electric buses deployed under Indian Smart City / PM-eBus Sewa / KCTSL tenders already ship with **AIS-140 compliant GPS trackers** pushing NMEA/JSON packets to a state VLTD (Vehicle Location Tracking Device) backend or OEM portal (e.g., JBM, Olectra, Switch Mobility, Tata). **Action:** Building a normalized `TelemetryAdapter` interface lets us ingest OEM APIs *and* Driver App streams simultaneously without changing downstream code.
2. **Android Background Killing (Xiaomi, Vivo, Oppo, Realme):** Kota bus drivers predominantly use budget Android devices (₹7k–₹15k) with aggressive OEM battery killers (MIUI, FunTouchOS, ColorOS). A naive Capacitor Geolocation watch will die 3 minutes after the screen locks. **Mitigation:** Mandatory Android **Foreground Service** with persistent notification ("Trip Active: Bus 101"), battery optimization exemption prompt during driver onboarding, wake-lock handling, and silent Watchdog alerts to Admin Ops if pings stop for >90s.
3. **Cellular Dead Zones & Packet Buffering:** Underpasses, Kota Junction yard, railway overbridges (ROBs), and congested coaching areas (peak 7:30–8:30 AM & 1:30–2:30 PM student dispersal) cause cellular drops. **Mitigation:** Driver App persists pings in local SQLite (`@capacitor-community/sqlite`) with device UTC timestamps and flushes in ordered batches upon reconnect. Server rejects out-of-order stale coordinates from overwriting newer live state while retaining them for analytics.
4. **GPS Drift & Parallel-Road Snapping:** Urban GPS drifts 15–40 meters. If a bus is on a divided road or U-turn loop, raw lat/lng snaps to the *opposite direction* route, corrupting ETA completely. **Mitigation:** Direction-aware map matching using heading/bearing (`±45°` tolerance against route segment azimuth) and monotonic progress tracking along route `distance_m`.

### 3.2 Product & UX Gaps
5. **Dual-Direction Routes (Up vs. Down):** "Talwandi ↔ Railway Station" is **two distinct directional patterns** (`Route 101-UP` and `Route 101-DOWN`), often using different one-way streets or opposite-side stops. Treating a route as a single bidirectional list breaks stop timelines and ETAs.
6. **Zero-Friction Onboarding (Guest Mode First):** Coaching students standing at a bus stop will abandon an app that forces OTP signup before showing nearby buses. **Mitigation:** Allow **full anonymous browsing & live tracking without login**. Require lightweight phone/OTP or Google login *only* for saving cloud-synced favourites, setting push alerts, or filing complaints.
7. **Hindi + Hinglish + English Support:** Kota serves both local residents (preferring Hindi/Devanagari) and pan-India students (preferring English). Stop names should store `name_en`, `name_hi`, and searchable `aliases` (e.g., "Allen Safalya", "Ilwad", "Station", "KST") for fuzzy phonetic search.
8. **Stale Location Honesty (Trust Protection):** Nothing kills a transit app faster than showing a "ghost bus" 2 minutes away that actually went offline 15 minutes ago. **Mitigation:** Explicit telemetry freshness state machine (`LIVE` ≤ 30s, `LAGGING` 31–90s, `STALE` 91–300s with greyed marker & "Updated 3m ago" badge, `OFFLINE` > 300s auto-hidden from active ETA with clear disclaimer).
9. **Map API Cost Explosion:** Google Maps Directions/Distance Matrix API called per user per 5 seconds will bankrupt a transit app within days ($\$5–\$10$ per 1,000 calls). **Mitigation:**
   - **Never** call Google Distance Matrix per passenger request. Calculate ETAs **centrally per active bus trip** (e.g., 50 buses × 1 update / 10s = only 5 calculations/sec!) and fan out via Redis/WebSockets.
   - Use **MapLibre GL / OpenStreetMap tiles** (self-hosted or MapTiler/Ola Maps/Mappls India) for rendering maps at 10x–20x lower cost than Google Maps SDK, keeping Google Maps as a configurable provider via an abstraction wrapper (`MapAdapterService`).

### 3.3 Operational & Governance Gaps
10. **Ghost Trips (Driver Forgets to End Trip):** If a driver parks at the depot and forgets to press "End Trip", passengers will see a bus stuck at the depot all night. **Mitigation:** Auto-end geofence rule (bus stationary > 15 min inside depot geofence or > 20 min past terminal stop triggers auto-completion + driver alert).
11. **Multi-City Data Isolation from Day 1:** Expanding to Jaipur, Udaipur, or Jodhpur later becomes a painful database migration if `city_id` isn't a first-class tenant key from Phase 1.
12. **GTFS Standard Alignment:** Modeling stops, routes, trips, and stop_times in alignment with **GTFS (General Transit Feed Specification)** and **GTFS-RT** allows seamless future integration with Google Maps Transit, ONDC Mobility, and government urban transit portals.

---

## 4. Architecture Decision Records (ADRs) — Aligned to Your Stack

The initial draft suggested React Native + PHP + MongoDB. Based on your confidence in **Ionic + Angular** and **Node.js + Express**, we are formally upgrading the stack—which is actually **architecturally superior** for real-time WebSocket transit workloads!

| ADR ID | Decision | Chosen Technology | Rationale (Why Better Than Draft Stack) |
| :--- | :--- | :--- | :--- |
| **ADR-001** | Mobile & Web Frontend Unified Stack | **Ionic 8 + Angular 18+ + Capacitor 6** (Nx Monorepo) | Single TypeScript/Angular skill set builds Passenger App (Android/iOS/PWA), Driver App (Android), and Admin Web Dashboard. Shared DTOs, map utilities, and WebSocket clients cut build time by ~35%. |
| **ADR-002** | Backend Runtime & Framework | **Node.js 22 LTS + Express.js + TypeScript** | Non-blocking event loop is purpose-built for high-concurrency WebSockets (`Socket.IO`) and rapid GPS ingestion—far better suited than traditional synchronous PHP-FPM. |
| **ADR-003** | Primary Operational Database | **PostgreSQL 16 + PostGIS** (instead of pure MongoDB) | Transit systems are deeply relational (`cities -> routes -> route_stops -> trips -> schedules`) and heavily geospatial (`ST_DWithin`, `ST_LineLocatePoint`, `ST_ClosestPoint`). PostGIS solves map-snapping and nearby-stop queries natively in milliseconds with ACID integrity. |
| **ADR-004** | Hot State, Geo-Index & Pub/Sub | **Redis 7 (Redis Stack / Geo + Streams + Pub/Sub)** | Stores latest live bus state (`< 1ms` reads), powers `Socket.IO` horizontal scaling via `@socket.io/redis-adapter`, buffers telemetry via Redis Streams, and caches computed ETAs. |
| **ADR-005** | Telemetry History & Analytics Store | **PostgreSQL Partitioned Tables / TimescaleDB** (with 30-day hot retention + S3 cold archive) | Prevents unbounded DB bloat while enabling replay debugging, route speed profiling, and driver punctuality reports without adding a separate NoSQL ops burden in Phase 1–2. |
| **ADR-006** | Architecture Evolution Style | **Modular Monolith (Phase 1–2) → Microservices (Phase 3–4)** | Enforces strict service/domain boundaries inside Express from Day 1 (separate modules, schemas, event contracts) so small teams ship fast in Kota without K8s tax, then split high-load services (`telemetry-ingestion`, `realtime-gateway`, `eta-engine`) independently as ridership scales. |
| **ADR-007** | Mapping & Routing Engine | **MapLibre GL JS / Capacitor MapLibre + OSRM/Valhalla** (with pluggable Google Maps/Ola Maps adapter) | Eliminates runaway per-tile/per-ETA API fees while delivering smooth 60fps vector maps, custom bus rotation markers, and offline tile caching. |
| **ADR-008** | Push Notifications | **Firebase Cloud Messaging (FCM)** | Industry standard for Android/iOS/Web push, free tier covers city-scale volume, easy Capacitor integration (`@capacitor/push-notifications`). |

---

## 5. Pre-Development Kota Field Discovery Checklist (Week 0–1)

Before writing production route ingestion code, the FDE / Founder must complete this **5-day ground discovery sprint** in Kota:

### 5.1 Transport Authority & Operator Discovery (KCTSL / Municipal Corp / E-Bus Operator)
- [ ] Identify exact operating entity (e.g., Kota City Transport Services Ltd. / Smart City SPV / private electric bus concessionaire).
- [ ] Confirm active fleet size (total buses, electric vs. non-electric, spare ratio, depot locations).
- [ ] Verify whether existing buses have **AIS-140 / OEM GPS devices** installed.
- [ ] If GPS exists: Request **API documentation, authentication mechanism (API Key/OAuth/TCP push), polling rate limits, and payload sample** (lat, lng, speed, heading, ignition, IMEI/vehicle_reg_no).
- [ ] Clarify legal/MoU requirements for displaying public transit telemetry and branding guidelines.
- [ ] Confirm fallback feasibility: If API approval takes months, can 5–10 pilot route drivers carry the **Driver App** on existing or dedicated ₹7,000 ruggedized Android mounts?

### 5.2 Ground-Truth Route & Stop Audit
- [ ] Collect official route list (Route Numbers, Up & Down terminals, via-points, first/last bus times, headways/frequencies).
- [ ] Conduct physical GPS trace rides on **Top 3 Pilot Corridors** (e.g., Talwandi ↔ Railway Station, Landmark City/Kunhadi ↔ Nayapura/Station, Coral Park ↔ Talwandi) using a GPX recorder to capture accurate road polylines and exact stop lat/lng coordinates (both sides of the road!).
- [ ] Record local colloquial stop names (Hindi + English + Coaching landmark aliases).
- [ ] Measure baseline dwell times at major stops (e.g., Allen Sangyan, Talwandi Circle, Gumanpura, Aerodrome Circle) during peak vs. off-peak hours.

---

## 6. Recommended Phased Rollout Strategy

```mermaid
flowchart LR
    P0["Phase 0: Field Discovery<br/>(Weeks 1-2)<br/>Operator check, GPS audit,<br/>GPX survey of 3 pilot routes"]
    P1["Phase 1: Static Transit Core<br/>(Weeks 3-6)<br/>Admin Portal + Passenger App<br/>Routes, Stops, Schedules, Search"]
    P2["Phase 2: Live GPS & ETA<br/>(Weeks 7-11)<br/>Driver App + Hybrid Ingest +<br/>Socket.IO Map + Live ETA v1"]
    P3["Phase 3: Smart Commuter<br/>(Weeks 12-15)<br/>Interchange Planner, Alerts,<br/>Favourites, Delay/Diversion Ops"]
    P4["Phase 4: Scale & Intelligence<br/>(Weeks 16-20)<br/>Occupancy, Complaints, ML ETA,<br/>Microservices Split, Multi-City"]

    P0 --> P1 --> P2 --> P3 --> P4
```

**FDE Launch Rule:** Do **not** launch Kota-wide with unverified data on Day 1. Launch a **"Golden Corridor" Beta** (2–3 highest-demand student corridors, e.g., 10–15 electric buses) until ETA Mean Absolute Error (MAE) is **< 2 minutes** and telemetry freshness exceeds **95%**, then expand route-by-route across all Kota buses.
