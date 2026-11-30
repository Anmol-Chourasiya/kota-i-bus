const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { queryAll, queryOne, runSql } = require('../db/database');
const { requireAdminAuth } = require('../services/auth.service');

const BUNDLES_DIR = path.join(__dirname, '..', '..', 'ota-bundles');
if (!fs.existsSync(BUNDLES_DIR)) {
  fs.mkdirSync(BUNDLES_DIR, { recursive: true });
}

function seedDefaultReleases() {
  for (const appName of ['passenger', 'driver']) {
    const existing = queryOne('SELECT id FROM ota_releases WHERE app_name = ? LIMIT 1', [appName]);
    if (!existing) {
      runSql(
        `INSERT INTO ota_releases (id, app_name, version, build_hash, release_notes, mandatory, bundle_file, is_active, published_at)
         VALUES (?, ?, '1.0.0', 'initial-1.0.0', 'Initial Kota Live Bus Tracker release', 0, ?, 1, ?)`,
        [`ota_${appName}_init`, appName, `${appName}-latest.zip`, new Date().toISOString()]
      );
    }
  }
}

function compareSemver(a = '0.0.0', b = '0.0.0') {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

function createOtaRouter(io) {
  seedDefaultReleases();
  const router = express.Router();

  // Client check endpoint (used by Passenger App, Driver App, and Capacitor Native Updater)
  router.get('/check', (req, res) => {
    const appName = req.query.app === 'driver' ? 'driver' : 'passenger';
    const currentVersion = String(req.query.version || '1.0.0');
    const currentHash = String(req.query.buildHash || '');

    const latest = queryOne(
      `SELECT * FROM ota_releases WHERE app_name = ? AND is_active = 1 ORDER BY published_at DESC LIMIT 1`,
      [appName]
    );

    if (!latest) {
      return res.json({ success: true, data: { updateAvailable: false } });
    }

    const versionNewer = compareSemver(latest.version, currentVersion) > 0;
    const hashChanged = Boolean(currentHash && latest.build_hash && latest.build_hash !== currentHash);
    const updateAvailable = versionNewer || hashChanged;

    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host');
    const bundleExists = latest.bundle_file && fs.existsSync(path.join(BUNDLES_DIR, latest.bundle_file));

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      success: true,
      data: {
        appName,
        updateAvailable,
        latestVersion: latest.version,
        buildHash: latest.build_hash,
        mandatory: Boolean(latest.mandatory),
        releaseNotes: latest.release_notes,
        publishedAt: latest.published_at,
        bundleUrl: bundleExists ? `${proto}://${host}/api/ota/bundles/${latest.bundle_file}` : null,
      },
    });
  });

  // Download zipped web bundle for Capacitor Native Live Update (@capgo/capacitor-updater)
  router.get('/bundles/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    const filePath = path.join(BUNDLES_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'OTA bundle not found. Run npm run pack:ota first.' });
    }
    res.download(filePath, safeName);
  });

  // Admin: list OTA release history
  router.get('/releases', requireAdminAuth, (req, res) => {
    const rows = queryAll(`SELECT * FROM ota_releases ORDER BY published_at DESC LIMIT 30`);
    const enriched = rows.map((r) => ({
      ...r,
      bundleReady: Boolean(r.bundle_file && fs.existsSync(path.join(BUNDLES_DIR, r.bundle_file))),
    }));
    res.json({ success: true, data: enriched });
  });

  // Admin: publish a new Hot / Live Update & push immediately via Socket.IO
  router.post('/releases', requireAdminAuth, (req, res) => {
    const {
      appName = 'passenger',
      version,
      releaseNotes = 'UI improvements and live Kota bus tracking fixes',
      mandatory = false,
    } = req.body || {};

    if (!['passenger', 'driver'].includes(appName)) {
      return res.status(400).json({ success: false, error: 'appName must be passenger or driver' });
    }
    if (!version || !/^\d+\.\d+\.\d+$/.test(String(version).trim())) {
      return res.status(400).json({ success: false, error: 'Semantic version required (e.g. 1.0.2)' });
    }

    const id = `ota_${crypto.randomBytes(4).toString('hex')}`;
    const buildHash = `${version}-${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    const bundleFile = `${appName}-latest.zip`;

    runSql(
      `INSERT INTO ota_releases (id, app_name, version, build_hash, release_notes, mandatory, bundle_file, is_active, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [id, appName, String(version).trim(), buildHash, releaseNotes, mandatory ? 1 : 0, bundleFile, now]
    );

    const created = queryOne('SELECT * FROM ota_releases WHERE id = ?', [id]);

    // Real-Time Hot Update Broadcast to all connected mobile clients!
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host');
    const bundleExists = fs.existsSync(path.join(BUNDLES_DIR, bundleFile));
    io.emit('app:update_available', {
      appName,
      latestVersion: created.version,
      buildHash: created.build_hash,
      mandatory: Boolean(created.mandatory),
      releaseNotes: created.release_notes,
      publishedAt: created.published_at,
      bundleUrl: bundleExists ? `${proto}://${host}/api/ota/bundles/${bundleFile}` : null,
    });

    res.status(201).json({ success: true, data: created });
  });

  return router;
}

module.exports = { createOtaRouter, BUNDLES_DIR };
