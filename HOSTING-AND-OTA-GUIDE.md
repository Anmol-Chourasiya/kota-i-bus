# Kota Live Bus Tracker — Cloud Hosting & Hot/Live Updates (OTA) Guide

This project is packaged as a **single lightweight Dockerized monolith** serving:
- **`/`** — POC Launcher Hub
- **`/app/`** — Student / Passenger Mobile App (Ionic + Angular)
- **`/driver/`** — Separate Driver Captain App (Ionic + Angular)
- **`/admin/`** — Admin Fleet Command Center (Angular)
- **`/api/*` & `/socket.io`** — Node 22 + Express + Socket.IO + Built-in SQLite + Self-Hosted OTA Engine

---

## 1. Recommended Cloud Hosting Options

Because the app uses **persistent WebSockets (`Socket.IO`)** and **local SQLite (`backend/data/kota-ibus.sqlite`)**, deploy it on a persistent container host (not serverless functions like Vercel):

### Option A — Railway.app (Fastest 2-Minute Deploy, WebSockets + Persistent Volume)
1. Push this repository to GitHub.
2. In Railway, click **New Project → Deploy from GitHub Repo** (`railway.json` & `Dockerfile` are auto-detected!).
3. Add a **Volume** mounted at `/app/backend/data` (keeps your SQLite database & OTA `.zip` bundles intact across redeploys).
4. In **Variables**, add:
   - `GOOGLE_MAPS_API_KEY=AIzaSy...`
5. Railway generates your live HTTPS domain automatically (e.g., `https://kota-bus.up.railway.app`):
   - Student App: `https://kota-bus.up.railway.app/app/`
   - Driver App: `https://kota-bus.up.railway.app/driver/`
   - Admin Portal: `https://kota-bus.up.railway.app/admin/`

### Option B — Render.com (1-Click Blueprint via `render.yaml`)
1. Push repository to GitHub.
2. Open Render Dashboard → **New → Blueprint** → select your repo (reads `render.yaml` automatically).
3. Enter your `GOOGLE_MAPS_API_KEY` when prompted and click **Apply**.
4. *(Tip: On Render's Free tier without a paid disk, simply remove the `disk:` block in `render.yaml` — SQLite still auto-seeds Kota routes cleanly on every container boot!)*

### Option C — Any VPS (AWS EC2, DigitalOcean, Hostinger) via Docker
```bash
docker build -t kota-bus-poc .
docker run -d --name kota-bus \
  -p 3000:3000 \
  -e GOOGLE_MAPS_API_KEY="AIzaSyYourKeyHere" \
  -v kota_bus_data:/app/backend/data \
  --restart unless-stopped \
  kota-bus-poc
```
Put **Caddy** or **Nginx + Certbot** in front for automatic HTTPS + WebSocket upgrade (`Upgrade` / `Connection` headers).

### Option D — Instant Public POC Link From Your Laptop (Zero Cloud Signup!)
Need to share a live HTTPS link with Kota reviewers in 30 seconds?
```bash
npm start
# In a second terminal:
npx cloudflared tunnel --url http://localhost:3000
```
Cloudflare immediately gives you a live `https://xxxx.trycloudflare.com` URL with full WebSocket support!

> **Google Maps API Key Security Tip:** In Google Cloud Console → **Credentials → Application restrictions → Websites**, restrict your key to `https://your-domain.com/*` and `http://localhost:3000/*`.

---

## 2. How Hot Updates / Live Updates (OTA) Work

You do **NOT** need a paid Ionic Appflow subscription. A complete **self-hosted Live Updates engine** is already wired across Backend, Passenger App, Driver App, and Admin Portal!

### A. Instant Web / PWA Hot Updates (Works Live Right Now!)
1. Deploy updated frontend code (or test live immediately on your running server).
2. Open **Admin Command Center (`/admin/`) → Live Updates (OTA)** tab.
3. Choose **Passenger App** or **Driver App**, enter a new semantic version (e.g., `1.0.1`), write short release notes, select **Optional** or **Mandatory (auto-applies in 3s)**, and click **Push Hot Update Live**.
4. Every open Student or Driver app immediately receives the `app:update_available` Socket.IO push and shows the sleek emerald **Update Ready** bar.
5. Express serves `index.html` and `version.json` with `Cache-Control: no-store` while hashed JS/CSS bundles are cached `immutable` for 1 year — so tapping **Update** cleanly swaps in the new build with zero stale cache bugs.

### B. Live Hot Updates Inside Installed Capacitor Android / iOS APKs (No Play Store Re-Upload!)
Every time you run `npm run build`, `scripts/pack-ota.js` automatically zips your built Angular apps into:
- `backend/data/ota-bundles/passenger-latest.zip` → served at `https://your-domain/api/ota/bundles/passenger-latest.zip`
- `backend/data/ota-bundles/driver-latest.zip` → served at `https://your-domain/api/ota/bundles/driver-latest.zip`

To activate zero-Play-Store native hot swaps inside your Capacitor Android APK:
1. Install the open-source self-hosted updater plugin in `mobile-app/` (and/or `driver-app/`):
   ```bash
   cd mobile-app
   npm install @capgo/capacitor-updater
   npx cap sync android
   ```
2. Set `server.url` or point `API_BASE` to your hosted HTTPS backend (e.g., `https://kota-bus.up.railway.app`).
3. `LiveUpdateService` (`mobile-app/src/app/core/live-update.service.ts`) **already detects `@capgo/capacitor-updater` automatically**! Whenever you push a new release in Admin → **Live Updates (OTA)**, installed Android APKs silently download `bundleUrl` (`.zip`), call `CapacitorUpdater.set(bundle)`, and hot-swap the Angular/Ionic UI without rebuilding or re-submitting to Google Play Store!
