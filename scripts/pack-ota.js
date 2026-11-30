const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.join(__dirname, '..');
const BUNDLES_DIR = path.join(ROOT, 'backend', 'ota-bundles');
const STAMP_ONLY = process.argv.includes('--stamp-only');

if (!STAMP_ONLY && !fs.existsSync(BUNDLES_DIR)) {
  fs.mkdirSync(BUNDLES_DIR, { recursive: true });
}

// Pure zero-dependency CRC32 + ZIP builder (works on Windows, Linux, macOS & Docker!)
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function collectFiles(dir, base = '') {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, rel));
    } else {
      results.push({ full, rel });
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel));
}

/**
 * Normalize index.html for Capacitor native WebView (served at https://localhost/)
 * so relative JS/CSS chunks never 404 on deep Angular routes like /tabs/home or /track/:id.
 */
function normalizeNativeIndexHtml(rawBuf) {
  const html = rawBuf.toString('utf8').replace(/<base\s+href="[^"]*"\s*\/?>/i, '<base href="/">');
  return Buffer.from(html, 'utf8');
}

function computeContentHash(files) {
  const hash = crypto.createHash('sha256');
  for (const f of files) {
    if (f.rel === 'version.json') continue;
    let content = fs.readFileSync(f.full);
    if (f.rel === 'index.html') {
      content = normalizeNativeIndexHtml(content);
    }
    hash.update(f.rel);
    hash.update('\0');
    hash.update(content);
  }
  return hash.digest('hex').slice(0, 8);
}

function createZipFromEntries(entries, outZipPath) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const raw = entry.buffer;
    const compressed = zlib.deflateRawSync(raw);
    const crc = crc32(raw);
    const nameBuf = Buffer.from(entry.rel, 'utf8');

    // Local File Header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central Directory Header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(outZipPath, Buffer.concat([...localParts, centralBuf, eocd]));
}

const APPS = [
  {
    name: 'passenger',
    pkgPath: path.join(ROOT, 'mobile-app', 'package.json'),
    distDir: path.join(ROOT, 'mobile-app', 'www', 'browser'),
  },
  {
    name: 'driver',
    pkgPath: path.join(ROOT, 'driver-app', 'package.json'),
    distDir: path.join(ROOT, 'driver-app', 'www', 'browser'),
  },
];

const manifestPath = path.join(BUNDLES_DIR, 'manifest.json');
const existingManifest = !STAMP_ONLY && fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  : {};

const commitRef = (process.env.RENDER_GIT_COMMIT || process.env.GITHUB_SHA || '').slice(0, 7);

for (const app of APPS) {
  if (!fs.existsSync(app.distDir)) {
    console.warn(`[OTA] Skipping ${app.name}: build folder not found at ${app.distDir}`);
    continue;
  }

  const pkg = JSON.parse(fs.readFileSync(app.pkgPath, 'utf8'));
  const version = pkg.version || '1.0.0';
  const files = collectFiles(app.distDir);
  const shortHash = computeContentHash(files);
  const buildHash = `${version}-${shortHash}`;
  const builtAt = new Date().toISOString();

  const versionDoc = {
    appName: app.name,
    version,
    buildHash,
    builtAt,
  };
  const versionBuf = Buffer.from(JSON.stringify(versionDoc, null, 2), 'utf8');

  // Always stamp version.json into distDir so both hosted web & native APKs know their exact buildHash!
  fs.writeFileSync(path.join(app.distDir, 'version.json'), versionBuf);

  if (STAMP_ONLY) {
    console.log(`[OTA] Stamped ${app.name} version.json (${buildHash})`);
    continue;
  }

  // Build native OTA ZIP with normalized <base href="/"> inside index.html (web distDir remains untouched!)
  const zipEntries = [];
  for (const f of files) {
    if (f.rel === 'version.json') continue;
    let buf = fs.readFileSync(f.full);
    if (f.rel === 'index.html') {
      buf = normalizeNativeIndexHtml(buf);
    }
    zipEntries.push({ rel: f.rel, buffer: buf });
  }
  zipEntries.push({ rel: 'version.json', buffer: versionBuf });

  const bundleFile = `${app.name}-latest.zip`;
  const zipDest = path.join(BUNDLES_DIR, bundleFile);
  createZipFromEntries(zipEntries, zipDest);
  const zipBuf = fs.readFileSync(zipDest);
  const sizeBytes = zipBuf.length;
  const sizeKb = Math.round(sizeBytes / 1024);
  const checksum = crypto.createHash('sha256').update(zipBuf).digest('hex');

  existingManifest[app.name] = {
    appName: app.name,
    version,
    buildHash,
    bundleFile,
    checksum,
    sizeBytes,
    builtAt,
    releaseNotes: commitRef
      ? `Automatic live update (build ${shortHash} • commit ${commitRef})`
      : `Automatic live update (build ${shortHash})`,
  };

  console.log(`[OTA] Packed ${app.name} v${version} (${buildHash}) -> ${bundleFile} (${sizeKb} KB, sha256=${checksum.slice(0, 12)}..., native base-href=/)`);
}

if (!STAMP_ONLY) {
  fs.writeFileSync(manifestPath, JSON.stringify(existingManifest, null, 2));
  console.log(`[OTA] Updated manifest -> ${path.relative(ROOT, manifestPath)}`);
}
