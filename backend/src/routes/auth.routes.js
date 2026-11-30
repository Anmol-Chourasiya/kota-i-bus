const crypto = require('node:crypto');
const express = require('express');
const { queryAll, queryOne, runSql } = require('../db/database');
const {
  hashPassword,
  verifyPassword,
  signToken,
  requireUserAuth,
  requireAdminAuth,
} = require('../services/auth.service');

function seedDefaultAccounts() {
  const now = new Date().toISOString();

  // Default Admin Accounts for Kota Control Room POC
  const admins = [
    { id: 'adm_super_1', name: 'Kota Fleet Admin', email: 'admin@kotabus.in', pass: 'kota@2026', role: 'SUPER_ADMIN' },
    { id: 'adm_ops_1', name: 'Kota Control Dispatcher', email: 'ops@kotabus.in', pass: 'kota@2026', role: 'DISPATCHER' },
  ];
  for (const a of admins) {
    const exists = queryOne('SELECT id FROM admin_users WHERE email = ?', [a.email]);
    if (!exists) {
      runSql(
        `INSERT INTO admin_users (id, name, email, password_hash, role, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [a.id, a.name, a.email, hashPassword(a.pass), a.role, now]
      );
    }
  }

  // Default Demo Student Account
  const demoUser = queryOne('SELECT id FROM users WHERE phone = ?', ['9829111222']);
  if (!demoUser) {
    runSql(
      `INSERT INTO users (id, name, phone, email, password_hash, role, coaching_or_area, created_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, 'STUDENT', ?, ?, ?)`,
      [
        'usr_demo_kota',
        'Aarav Sharma (Kota Student)',
        '9829111222',
        'student@kotabus.in',
        hashPassword('student123'),
        'Talwandi, Kota',
        now,
        now,
      ]
    );
  }
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    role: u.role,
    area: u.coaching_or_area,
    createdAt: u.created_at,
    lastLoginAt: u.last_login_at,
  };
}

function normalizePhone(raw = '') {
  return String(raw).replace(/\D/g, '').slice(-10);
}

function migrateGuestData(guestClientId, userId) {
  if (!guestClientId || guestClientId === userId) return;
  try {
    runSql('UPDATE favorites SET client_id = ? WHERE client_id = ?', [userId, guestClientId]);
    runSql('UPDATE arrival_alerts SET client_id = ? WHERE client_id = ?', [userId, guestClientId]);
  } catch {}
}

function createAuthRouter() {
  seedDefaultAccounts();
  const router = express.Router();

  // =========================================================
  // 1. PASSENGER / STUDENT AUTH (Phone OTP + Password)
  // =========================================================

  // Request 6-digit OTP (POC returns demoOtp cleanly so no SMS gateway needed)
  router.post('/otp/request', (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    if (phone.length < 10) {
      return res.status(400).json({ success: false, error: 'Please enter a valid 10-digit mobile number.' });
    }
    const code = '123456'; // Deterministic POC demo OTP for smooth testing
    const expiresAt = Date.now() + 10 * 60 * 1000;
    runSql(
      `INSERT INTO otp_codes (phone, code, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(phone) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at`,
      [phone, code, expiresAt]
    );
    res.json({
      success: true,
      data: {
        phone,
        message: 'OTP sent successfully (POC Demo OTP: 123456)',
        demoOtp: code,
        expiresInSec: 600,
      },
    });
  });

  // Verify OTP & Sign In / Auto-Register Kota Commuter
  router.post('/otp/verify', (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    const otp = String(req.body?.otp || '').trim();
    const name = String(req.body?.name || '').trim();
    const area = String(req.body?.area || 'Talwandi, Kota').trim();
    const guestClientId = req.body?.guestClientId || '';

    if (phone.length < 10 || !otp) {
      return res.status(400).json({ success: false, error: 'Phone number and OTP are required.' });
    }

    const saved = queryOne('SELECT * FROM otp_codes WHERE phone = ?', [phone]);
    const validDemo = otp === '123456' && (!saved || saved.code === otp);
    if (!validDemo && (!saved || saved.code !== otp || saved.expires_at < Date.now())) {
      return res.status(401).json({ success: false, error: 'Invalid or expired OTP (Use demo OTP: 123456).' });
    }

    runSql('DELETE FROM otp_codes WHERE phone = ?', [phone]);
    const now = new Date().toISOString();
    let user = queryOne('SELECT * FROM users WHERE phone = ?', [phone]);
    if (!user) {
      const id = `usr_${crypto.randomBytes(4).toString('hex')}`;
      runSql(
        `INSERT INTO users (id, name, phone, role, coaching_or_area, created_at, last_login_at)
         VALUES (?, ?, ?, 'STUDENT', ?, ?, ?)`,
        [id, name || `Kota Commuter ${phone.slice(-4)}`, phone, area, now, now]
      );
      user = queryOne('SELECT * FROM users WHERE id = ?', [id]);
    } else {
      runSql("UPDATE users SET last_login_at = ?, name = COALESCE(NULLIF(?, ''), name) WHERE id = ?", [now, name, user.id]);
      user = queryOne('SELECT * FROM users WHERE id = ?', [user.id]);
    }

    migrateGuestData(guestClientId, user.id);

    const token = signToken({ kind: 'USER', sub: user.id, phone: user.phone, name: user.name, role: user.role });
    res.json({ success: true, data: { token, user: sanitizeUser(user) } });
  });

  // Classic Register (Name + Phone + Email + Password)
  router.post('/register', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const phone = normalizePhone(req.body?.phone);
    const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
    const password = String(req.body?.password || '');
    const area = String(req.body?.area || 'Talwandi, Kota').trim();
    const guestClientId = req.body?.guestClientId || '';

    if (!name || phone.length < 10 || password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Name, valid 10-digit phone, and password (min 6 chars) are required.',
      });
    }

    const exists = queryOne('SELECT id FROM users WHERE phone = ? OR (? IS NOT NULL AND email = ?)', [phone, email, email]);
    if (exists) {
      return res.status(409).json({ success: false, error: 'An account with this phone or email already exists.' });
    }

    const id = `usr_${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    runSql(
      `INSERT INTO users (id, name, phone, email, password_hash, role, coaching_or_area, created_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, 'STUDENT', ?, ?, ?)`,
      [id, name, phone, email, hashPassword(password), area, now, now]
    );
    const user = queryOne('SELECT * FROM users WHERE id = ?', [id]);
    migrateGuestData(guestClientId, user.id);

    const token = signToken({ kind: 'USER', sub: user.id, phone: user.phone, name: user.name, role: user.role });
    res.status(201).json({ success: true, data: { token, user: sanitizeUser(user) } });
  });

  // Classic Login (Phone or Email + Password)
  router.post('/login', (req, res) => {
    const identifier = String(req.body?.identifier || req.body?.phone || req.body?.email || '').trim();
    const password = String(req.body?.password || '');
    const guestClientId = req.body?.guestClientId || '';

    if (!identifier || !password) {
      return res.status(400).json({ success: false, error: 'Phone/email and password are required.' });
    }

    const cleanPhone = normalizePhone(identifier);
    const user = queryOne(
      'SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR phone = ?',
      [identifier, cleanPhone]
    );

    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials (Demo student: 9829111222 / student123).',
      });
    }

    runSql('UPDATE users SET last_login_at = ? WHERE id = ?', [new Date().toISOString(), user.id]);
    migrateGuestData(guestClientId, user.id);

    const token = signToken({ kind: 'USER', sub: user.id, phone: user.phone, name: user.name, role: user.role });
    res.json({ success: true, data: { token, user: sanitizeUser(user) } });
  });

  // Current Logged-In User Profile
  router.get('/me', requireUserAuth, (req, res) => {
    const user = queryOne('SELECT * FROM users WHERE id = ?', [req.user.sub]);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    const favoritesCount = queryOne('SELECT COUNT(*) AS cnt FROM favorites WHERE client_id = ?', [user.id])?.cnt || 0;
    const alertsCount = queryOne('SELECT COUNT(*) AS cnt FROM arrival_alerts WHERE client_id = ?', [user.id])?.cnt || 0;
    res.json({
      success: true,
      data: {
        user: sanitizeUser(user),
        stats: { favoritesCount, alertsCount },
      },
    });
  });

  // =========================================================
  // 2. ADMIN PORTAL AUTH
  // =========================================================
  router.post('/admin/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const admin = queryOne('SELECT * FROM admin_users WHERE LOWER(email) = ? AND is_active = 1', [email]);
    if (!admin || !verifyPassword(password, admin.password_hash)) {
      return res.status(401).json({
        success: false,
        error: 'Invalid Admin email or password (Demo: admin@kotabus.in / kota@2026).',
      });
    }

    const token = signToken({
      kind: 'ADMIN',
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    res.json({
      success: true,
      data: {
        token,
        admin: {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
        },
      },
    });
  });

  router.get('/admin/me', requireAdminAuth, (req, res) => {
    res.json({ success: true, data: { admin: req.admin } });
  });

  return router;
}

module.exports = { createAuthRouter };
