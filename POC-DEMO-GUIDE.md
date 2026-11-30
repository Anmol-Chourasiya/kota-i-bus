# KotaBus — Lightweight Monolithic POC Guide (3 Separate Apps)

This guide explains how to run, demonstrate, and submit the **Kota-specific Lightweight Monolithic POC** powered by a single **Node.js + Express + Socket.IO + Built-in SQLite** backend serving **three separate frontend apps**.

---

## 1. Architecture Overview (Zero External DB / Zero Paid Map API Key)

| App / Layer | Folder | Stack | Single-Server URL | Dev URL |
| :--- | :--- | :--- | :--- | :--- |
| **Monolithic Backend** | `backend/` | Node.js 22 + Express + Socket.IO + Native `node:sqlite` | `http://localhost:3000/` | `:3000` |
| **Student / Passenger App** | `mobile-app/` | Ionic 8 + Angular 19 + Capacitor 6 + Leaflet (Carto Voyager) | `http://localhost:3000/app/` | `:4200` |
| **Separate Driver App** | `driver-app/` | Ionic 8 + Angular 19 + Capacitor 6 (High-Contrast Cockpit) | `http://localhost:3000/driver/` | `:4400` |
| **Admin Command Center** | `admin-portal/` | Angular 19 + Leaflet + Socket.IO | `http://localhost:3000/admin/` | `:4300` |

> **Data Notice:** All 15 Kota bus stops, 6 directional routes (`101`, `105`, `108` Up/Down), electric buses, and live simulated trajectories use real Kota landmark coordinates for illustrative POC demonstration purposes.

---

## 2. Google Maps API Key Setup (Optional — 1 Line!)

All three apps (**Passenger App**, **Driver App**, and **Admin Command Center**) automatically load **Google Maps JavaScript API** when you paste your key into `.env` at the project root:

```env
PORT=3000
GOOGLE_MAPS_API_KEY=AIzaSyYourGoogleMapsApiKeyHere
```

1. Enable **Maps JavaScript API** in Google Cloud Console.
2. Paste your key into `.env` (see `.env.example`) and run `npm start`.
3. If left blank, all maps automatically render with the built-in clean vector-style fallback map so the POC never fails offline or without a key.

---

## 3. Quick Start (1-Command Run)

**Prerequisite:** Node.js **v22+**.

### Option A — Single-Server Submission Mode (Recommended for Evaluators)
Serve **all three apps + launcher hub + live Socket.IO API** from one single Express process on port `3000`:

```bash
npm run install:all
npm run build
npm start
```

Open:
- **Launcher Hub:** `http://localhost:3000/`
- **Student / Passenger App (Rapido/Uber UI):** `http://localhost:3000/app/`
- **Separate Driver App:** `http://localhost:3000/driver/`
- **Admin Fleet Command Center:** `http://localhost:3000/admin/`

### Option B — Hot-Reload Development Mode (All 4 Processes)
```bash
npm run dev
```

### Option C — Packaging Separate Android APKs (Capacitor)
```bash
# Student / Passenger APK (in.kotaibus.tracker)
cd mobile-app && npm run build && npx cap add android && npx cap sync android

# Separate Driver APK (in.kotaibus.driver)
cd driver-app && npm run build && npx cap add android && npx cap sync android
```

---

## 3. 5-Minute Live POC Demo Script

Open three browser tabs/windows side-by-side:
1. **Student App:** `http://localhost:3000/app/` *(auto-framed like a modern phone on desktop, full-bleed native on mobile!)*
2. **Driver App:** `http://localhost:3000/driver/`
3. **Admin Command Center:** `http://localhost:3000/admin/`

### Demo Highlights
1. **Rapido / Uber Student Experience (`/app/`):**
   - Full-bleed clean Carto Voyager map of Kota with floating location & **हिंदी / EN** toggle.
   - Uber-style **"Where are you going?"** search bar + 1-tap Kota student hub tiles (`Station`, `Allen Hub`, `City Mall`, `Landmark`).
   - Dual-pin **From → To** connector with searchable modal stop picker, Rapido-style live bus selection cards, and **1-Transfer Interchange** (`Coral Park → Landmark City` via `Nayapura Bus Stand`).
   - **Live Bus Tracking** with route polyline, smooth moving bus pill, railway-style stop timeline, tap-to-set **"My Stop"**, **"Notify Me"** live Socket.IO alerts, favourites, and **"Report Issue"**.
2. **Separate Driver Captain App (`/driver/`):**
   - Demo login pre-filled: Phone `9829000101` | PIN `1234` (Rajesh Sharma).
   - Tap **GO LIVE • START TRIP** → use **Advance Bus +380m (Indoor Demo)** or **Live Phone GPS**, toggle 1-tap **Crowd Level** (`Seats Free / Moderate / Crowded`), report **Traffic / Breakdown**, and finish with 1-tap **Start Return Route**.
3. **Admin Control Room (`/admin/`):**
   - Real-time Kota Fleet Radar map, **GPS Simulator Controls (`Pause/Resume`, `1x / 2x / 5x`, `Reset`)**, **Manual Bus Override** (for GPS failure fallback), Buses & Stops CRUD, live Bilingual Service Alert broadcast, and Complaint resolution queue.
