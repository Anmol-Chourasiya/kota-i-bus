# Kota Live Bus Tracker — Business Requirements & Business Design Document (BRD / BDR)

**Document ID:** `KBT-BRD-002`  
**Version:** 1.0  
**Status:** Baseline Architecture & Business Blueprint  
**Target Domain:** Urban Public Mobility / Intelligent Transport System (ITS)  
**Launch Geography:** Kota, Rajasthan → Multi-City Rajasthan Expansion (Jaipur, Udaipur, Jodhpur, Ajmer)  

---

## 1. Business Overview & Problem Statement

### 1.1 Executive Background
Kota operates a growing fleet of city and electric buses serving a dense urban population amplified by **1.5–2.5 lakh coaching students**, visiting parents, railway passengers, and local commuters. Despite having clean, affordable electric buses, ridership suffers from **information asymmetry**:
- Passengers do not know which bus number serves their origin-destination pair.
- Passengers do not know the nearest active bus stop or which side of the road to wait on.
- Passengers have zero visibility into live bus position, delays, cancellations, or seat availability, resulting in 20–35 minutes of unpredictable waiting and defection to expensive autos/e-rickshaws.

### 1.2 Vision Statement
> *"Enable every commuter in Kota—and subsequently across tier-1 & tier-2 Indian cities—to plan and execute their entire city bus journey from doorstep to destination with real-time precision, eliminating blind waiting at bus stops."*

### 1.3 Business Objectives
1. **Eliminate Commuter Wait Anxiety:** Cut perceived and actual roadside waiting time by **≥ 40%** via live bus tracking and reliable ETA countdowns.
2. **Increase Public Bus Discoverability & Ridership:** Make city electric buses accessible to new students and tourists who don't know local bus numbers via natural source-to-destination & landmark search.
3. **Establish Fleet Operational Visibility:** Provide bus operators and city transport authorities with a centralized live fleet map, punctuality reports, route adherence logs, and commuter complaint analytics.
4. **Build an Infrastructure-Agnostic Platform:** Operate via a **Hybrid Telemetry Model** (Operator GPS APIs + Driver Mobile App) so launch is never permanently blocked by third-party hardware/vendor delays.
5. **Multi-City Scalability:** Architect multi-tenant city separation so onboarding Jaipur, Udaipur, or Jodhpur requires data onboarding—not code rewrites.

---

## 2. Stakeholder Analysis & User Personas

### 2.1 Stakeholder Matrix

| Stakeholder Group | Role / Interest | Key Needs | Engagement Strategy |
| :--- | :--- | :--- | :--- |
| **Passengers / Commuters** | Primary End-Users | Fast, accurate live bus locations, ETA, route search, zero forced login, Hindi/English UI | Beta testing across coaching hubs; in-app feedback |
| **Bus Drivers & Conductors** | Telemetry & Status Producers | Ultra-simple 2-tap Driver App, low battery drain, minimal mobile data usage, clear trip confirmation | Depot onboarding sessions, laminated quick-cards, Hindi UI |
| **Fleet Operations / Dispatchers** | Day-to-Day Monitoring | Live fleet radar, offline/stale GPS alerts, manual status override, instant diversion broadcast | Dedicated Angular Ops Command Center |
| **Transport Authority / Operator (e.g., KCTSL / E-Bus Concessionaire)** | Fleet Owner & Regulator | Ridership growth, SLA compliance, GPS uptime analytics, passenger grievance resolution, brand alignment | Data-sharing MoU, co-branded dashboard access, zero-cost pilot |
| **Platform Engineering & Product Team** | Builders & Operators | Clean architecture (Ionic/Angular + Node/Express), low map/infra burn, automated QA via GPS replay | Phased delivery, observability, automated alerting |

### 2.2 Detailed Target Personas

1. **Persona A — Aarav (18, Coaching Student in Talwandi / Indra Vihar)**
   - **Device:** Mid-range Android (4G/5G), conscious of storage and battery.
   - **Behavior:** Travels daily between hostel, coaching campus, City Mall, and Kota Junction Railway Station. Opens app 10 minutes before leaving hostel.
   - **Needs:** Instant "When is the next bus to Railway Station?", 10-minute arrival push alert, saved Favourite Commute widget, crowdedness indicator during class rush hours.
2. **Persona B — Sunita Devi (42, Local Resident / Daily Commuter in Gumanpura)**
   - **Device:** Entry-level Android, prefers Hindi interface.
   - **Behavior:** Visits hospital, market, or office on familiar routes; doesn't read complex maps well.
   - **Needs:** Simple Stop Timeline view ("Bus Indra Vihar pahunch gayi, Gumanpura 6 min mein"), clear delay alerts, large legible Hindi text.
3. **Persona C — Rajesh (36, Electric Bus Driver)**
   - **Device:** Budget Android (₹8k–₹12k), mounted near dashboard or kept in pocket.
   - **Behavior:** Works 8–10 hour shifts across multiple round trips; low tolerance for complex forms.
   - **Needs:** One-time login, select bus/route, tap **"Start Trip"**, optional one-tap crowd level (`Khali / Medium / Full`), tap **"End Trip"**. Must keep working silently when screen locks.
4. **Persona D — Vikram (32, Fleet Operations Manager / Admin)**
   - **Device:** Desktop Chrome / Dual Monitor at Depot Control Room.
   - **Behavior:** Manages 30–100 buses, assigns daily shifts, responds to breakdowns/traffic jams, reviews passenger complaints.
   - **Needs:** Real-time map of all buses, color-coded health (`Active / Delayed / GPS Lost / Breakdown`), quick manual override, broadcast alert tool, daily trip & GPS uptime Excel/CSV reports.

---

## 3. Business Metrics, KPIs & Success Criteria

| Category | KPI / Metric | Phase 2 Pilot Target | Phase 4 Production Target | Measurement Source |
| :--- | :--- | :--- | :--- | :--- |
| **Adoption** | Monthly Active Commuters (MAU) | 5,000+ (Kota Pilot) | 50,000+ (Kota Full) | App Analytics / Session Logs |
| **Adoption** | D7 Passenger Retention Rate | ≥ 30% | ≥ 45% | Cohort Analytics |
| **Accuracy** | **ETA Mean Absolute Error (MAE)** | ≤ 2.5 minutes | ≤ 90 seconds | Predicted ETA vs. Actual Geofence Arrival |
| **Reliability** | **Telemetry Freshness Rate** (% active trips with ping < 30s) | ≥ 90% | ≥ 96% | Telemetry Pipeline Metrics |
| **Reliability** | Platform API & WebSocket Uptime | 99.5% | 99.9% | Prometheus / Uptime Monitor |
| **Operations** | Driver Trip Compliance (% scheduled trips tracked) | ≥ 85% | ≥ 95% | Fleet Trip Reports |
| **Performance** | End-to-End GPS Latency (Driver → Passenger Screen) | ≤ 6 seconds | ≤ 3 seconds | Distributed Tracing |
| **Support** | Average Complaint First-Response Time | < 48 hours | < 12 hours | Admin Ticketing Logs |
| **Economics** | Infra + Map Cost per 1,000 MAU / month | < ₹2,500 (~\$30) | < ₹1,200 (~\$15) | Cloud Billing Dashboard |

---

## 4. Implementation & Deployment Business Models

| Dimension | Option 1: Independent Public App (Driver App Only) | Option 2: Authority-Integrated Only (OEM GPS API) | **Option 3: Hybrid Model (RECOMMENDED)** |
| :--- | :--- | :--- | :--- |
| **Data Source** | Dedicated Driver Mobile App | Existing operator AIS-140 / Fleet API | **OEM GPS API where available + Driver App fallback/augmentation** |
| **Time to Market** | Fast (weeks) if driver adoption secured | Slow (months of procurement/MoU/API approvals) | **Fast pilot via Driver App; seamless swap/merge when OEM API opens** |
| **Hardware Cost** | Zero extra hardware (uses driver phones) | Zero extra hardware | **Zero extra hardware** |
| **Rich Signals** | Occupancy toggle, incident buttons, shift attribution | Ignition, odometer, exact hardwired GPS (can't be turned off easily) | **Best of both: Hardwired GPS reliability + Driver App crowd/incident status** |
| **Multi-City Expansion** | High operational effort per city | Blocked if a city lacks APIs | **Adaptable to any city's maturity level** |

**Business Design Decision:** Adopt **Option 3 (Hybrid Model)**. Architecturally, a bus trip can receive telemetry from `SOURCE_HARDWARE_GPS`, `SOURCE_OPERATOR_API`, or `SOURCE_DRIVER_APP`, with automatic priority failover (`HARDWARE_GPS` > `OPERATOR_API` > `DRIVER_APP`) if a higher-priority feed drops for > 60 seconds.

---

## 5. Business Scope & Phased Value Delivery

### Phase 1 — Static Transit Foundation (MVP 1: Weeks 1–6)
- **In Scope:** City setup (Kota), Bus/Route/Stop/Timetable master management in Admin Portal, Passenger App (Android + PWA) with Nearby Stops, Route Viewer, Stop Timeline (scheduled times), Source-to-Destination Direct Bus Search, English + Hindi UI, Guest Mode (no mandatory login).
- **Business Value:** Immediately answers *"Which bus goes from Talwandi to Railway Station and from which stop?"* even before GPS integration closes.

### Phase 2 — Live GPS Tracking & ETA Engine (MVP 2: Weeks 7–11)
- **In Scope:** Driver App (Android Capacitor) with background foreground-service GPS streaming + offline buffer, Hybrid Telemetry Ingestion API (ready for Operator/AIS-140 webhook too), Live Tracking Map (WebSocket real-time bus movement & direction), Live Stop Timeline (Departed / Approaching / Upcoming), Live ETA Engine v1, Stale GPS safeguards, Admin Live Fleet Radar & Manual Override.
- **Business Value:** Delivers the core "Where is my Bus?" real-time promise on Kota pilot corridors.

### Phase 3 — Smart Journey Planner & Commuter Engagement (Weeks 12–15)
- **In Scope:** 1-Transfer Interchange Routing (when no direct bus exists), Alternative Faster Bus Suggestions, User Accounts (OTP/Google), Favourites (Stops, Routes, Commutes), Personalized Bus Arrival Push Alerts ("Notify 10 mins before stop"), Automated Delay Detection & Route Diversion Broadcasts.
- **Business Value:** Transforms occasional lookup tool into a daily habit-forming commute companion.

### Phase 4 — Intelligent Public Transit & Multi-City Scale (Weeks 16–20+)
- **In Scope:** Bus Occupancy Status (Driver 1-tap + optional passenger confirmation), Complaint & Feedback Ticketing System, Trip History, Executive Operational Reports (GPS uptime, punctuality, route demand heatmaps), Advanced Segment-Historical ETA v2, Microservices decomposition for high-load subsystems, Multi-City Tenant Onboarding (Jaipur, Udaipur, Jodhpur).
- **Business Value:** Institutional-grade ITS platform ready for Smart City contracts, B2G SaaS licensing, and statewide rollout.

### Explicit Out-of-Scope (Phases 1–4)
- Digital Bus Ticketing / UPI Fare Payment Gateway / QR Pass Validation *(Planned for Phase 5 / ONDC integration)*
- Automated Passenger Counting (APC) IoT door sensors *(Future hardware add-on; schema supports sensor ingestion)*
- In-app Voice Navigation Turn-by-Turn for Drivers *(Drivers know fixed routes)*
- Private Cab / Auto / E-rickshaw Ride-Hailing Booking

---

## 6. Core Business Rules & Operational Policies

| Rule ID | Domain | Business Rule Specification |
| :--- | :--- | :--- |
| **BR-01** | Telemetry Freshness | A bus is marked `LIVE` if last valid ping ≤ 30s; `LAGGING` if 31–90s; `STALE` if 91–300s (displayed greyed with exact "Last updated Xm ago" label); `OFFLINE` if > 300s (removed from live ETA rankings, falls back to scheduled timetable with disclaimer). |
| **BR-02** | Single Active Trip per Bus | One physical bus (`bus_id`) can only have **one** active trip (`status IN ('IN_PROGRESS', 'PAUSED')`) at any timestamp. Starting a new trip prompts confirmation and auto-closes any orphaned trip. |
| **BR-03** | Ghost Trip Auto-Close | If an active trip remains stationary (speed < 2 km/h) for **> 15 minutes inside a terminal/depot geofence** OR **> 30 minutes anywhere without driver override**, the system auto-transitions trip to `AUTO_COMPLETED` and flags an Admin audit warning. |
| **BR-04** | Delay Classification | Compared against scheduled stop arrival or baseline route runtime: `< 3 min` = `ON_TIME`; `3–10 min` = `SLIGHT_DELAY`; `> 10 min` = `DELAYED` (triggers passenger delay banner). |
| **BR-05** | Manual Admin Override | If a bus loses GPS temporarily, an Admin Dispatcher may manually set current stop / status (`BREAKDOWN`, `DIVERTED`, `MANUAL_TRACKING`) with mandatory reason note; override expires automatically after 30 minutes or upon fresh live GPS recovery. |
| **BR-06** | Arrival Alert Throttling | A user can hold up to **5 active arrival alerts** simultaneously. Each alert triggers **at most once** per trip when ETA crosses ≤ user threshold (`5`, `10`, `15`, or `20` min) and auto-expires after the bus departs the target stop or after 2 hours. |
| **BR-07** | Occupancy Decay | Driver-reported occupancy (`LOW`, `MODERATE`, `HIGH`) remains `FRESH` for 20 minutes or 5 stops; thereafter confidence degrades to `ESTIMATED` and resets to `UNKNOWN` at trip completion. |
| **BR-08** | Multi-Source Telemetry Priority | When both Hardware GPS and Driver App report for the same active trip, Hardware GPS coordinates take precedence if freshness ≤ 30s; Driver App still supplies trip lifecycle, occupancy, and incident events. |
| **BR-09** | Data Retention & Privacy (India DPDP Act 2023) | Raw high-frequency GPS logs are retained hot for **30 days**, aggregated into anonymized segment speed profiles, and archived/purged after **180 days**. Passenger live GPS location is **never stored permanently** on backend servers—used strictly in-memory for nearby-stop queries. |
| **BR-10** | Complaint SLA Governance | Every passenger complaint captures timestamp, bus number, route, and optional snapshot of live bus GPS. Duplicate complaints from the same user on the same trip within 15 minutes are throttled. |

---

## 7. Business Risks & Mitigation Plan

| Risk | Impact | Likelihood | Mitigation Strategy |
| :--- | :---: | :---: | :--- |
| **Operator denies OEM GPS API access** | High | High | Hybrid Model immediately deploys Driver App on pilot routes; demonstrate ridership value to unlock operator partnership. |
| **Drivers forget or refuse to run Driver App** | High | Medium | Ultra-minimal 2-tap Hindi UI, depot supervisor training, automated start-of-shift reminder push, compliance reporting to operator. |
| **Inaccurate initial route/stop data erodes trust** | High | Medium | Mandatory physical GPX verification before publishing any route to `PUBLISHED` status; "Report Wrong Stop/ETA" button in app. |
| **Runaway Google Maps billing** | Medium | High | Use MapLibre + OSM/MapTiler/Ola Maps vector tiles + centralized server-side ETA (never client-side Distance Matrix polling). |
| **Peak-hour traffic spikes (coaching dispersal)** | Medium | Medium | Redis caching of bus/stop views + Socket.IO room partitioning + CDN for static route catalogs. |

---

## 8. Infrastructure Sizing & Sustainability (Phase 1–3 Estimate)

For Kota Pilot → City-Wide Scale (**50–150 active buses**, **2,000–15,000 concurrent peak passengers**):

| Component | Recommended Setup (Cloud: AWS Mumbai `ap-south-1` / DigitalOcean Bengaluru) | Est. Monthly Cost (INR) |
| :--- | :--- | :---: |
| **Backend Compute (Node/Express + Socket.IO)** | 2× vCPU / 4 GB RAM × 2 instances behind Load Balancer (auto-scale to 4) | ₹6,500 – ₹10,000 |
| **PostgreSQL 16 + PostGIS (Managed)** | 2 vCPU / 4 GB RAM, 100 GB SSD + daily automated backups | ₹4,500 – ₹7,000 |
| **Managed Redis 7** | 1–2 GB RAM (Geo, Hot State, Socket Adapter, Streams) | ₹2,000 – ₹3,500 |
| **Map Tiles & Geocoding** | MapLibre GL + MapTiler / Ola Maps / Self-hosted Protomaps on R2/S3 | ₹1,500 – ₹4,000 |
| **Push Notifications & Monitoring** | Firebase Cloud Messaging (Free) + Grafana Cloud / Sentry Free–Pro | ₹0 – ₹2,500 |
| **SMS OTP (Auth for Phase 3)** | DLT-registered Indian SMS provider (MSG91 / Fast2SMS) | ₹1,000 – ₹3,000 |
| **Total Estimated Burn (City-Wide Kota)** | | **₹15,500 – ₹30,000 / month** |

### Long-Term Sustainability / Monetization Options
1. **B2G / Smart City SaaS Licensing:** Annual maintenance & SaaS contract with KCTSL / Urban Local Body (ULB) / E-Bus OEM operator (₹1,500–₹3,000 per bus/month for ITS dashboard + passenger app + analytics).
2. **Hyperlocal Non-Intrusive Sponsorships:** Context-aware coaching institute / hostel / retail banner slots on stop details (never blocking the live map or emergency alerts).
3. **White-Label Multi-City Platform:** Replicate to Jaipur, Udaipur, Jodhpur, Ajmer, Bikaner under a single multi-tenant backend.
