const crypto = require('node:crypto');

const AUTH_SECRET = process.env.JWT_SECRET || 'kota-ibus-poc-secret-key-2026';

function hashPassword(password) {
  return crypto.createHmac('sha256', AUTH_SECRET).update(String(password)).digest('hex');
}

function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  return hashPassword(password) === storedHash;
}

function signToken(payload, ttlSeconds = 7 * 24 * 3600) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(
    JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  try {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url');
    if (sig !== expected) return null;
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function extractBearer(req) {
  const hdr = req.headers.authorization || '';
  if (hdr.startsWith('Bearer ')) return hdr.slice(7).trim();
  return null;
}

function requireAdminAuth(req, res, next) {
  const token = extractBearer(req);
  const decoded = verifyToken(token);
  if (!decoded || decoded.kind !== 'ADMIN') {
    return res.status(401).json({
      success: false,
      error: 'Admin authentication required. Please sign in at /api/auth/admin/login.',
    });
  }
  req.admin = decoded;
  next();
}

function optionalUserAuth(req, res, next) {
  const token = extractBearer(req);
  const decoded = verifyToken(token);
  if (decoded && decoded.kind === 'USER') {
    req.user = decoded;
  }
  next();
}

function requireUserAuth(req, res, next) {
  const token = extractBearer(req);
  const decoded = verifyToken(token);
  if (!decoded || decoded.kind !== 'USER') {
    return res.status(401).json({
      success: false,
      error: 'User authentication required. Please sign in.',
    });
  }
  req.user = decoded;
  next();
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  requireAdminAuth,
  requireUserAuth,
  optionalUserAuth,
};
