const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.join(__dirname, '..');
const BUNDLES_DIR = path.join(ROOT, 'backend', 'ota-bundles');
if (!fs.existsSync(BUNDLES_DIR)) {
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
  return results;
}

function createZipFromDir(sourceDir, outZipPath) {
  const files = collectFiles(sourceDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const f of files) {
    const raw = fs.readFileSync(f.full);
    const compressed = zlib.deflateRawSync(raw);
    const crc = crc32(raw);
    const nameBuf = Buffer.from(f.rel, 'utf8');

    // Local File Header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4);         // version needed
    localHeader.writeUInt16LE(0, 6);          // flags
    localHeader.writeUInt16LE(8, 8);          // method: deflate
    localHeader.writeUInt16LE(0, 10);         // time
    localHeader.writeUInt16LE(0, 12);         // date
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
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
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

for (const app of APPS) {
  if (!fs.existsSync(app.distDir)) {
    console.warn(`[OTA] Skipping ${app.name}: build folder not found at ${app.distDir}`);
    continue;
  }

  const pkg = JSON.parse(fs.readFileSync(app.pkgPath, 'utf8'));
  const version = pkg.version || '1.0.0';
  const buildHash = `${version}-${crypto.randomBytes(3).toString('hex')}`;
  const manifest = {
    appName: app.name,
    version,
    buildHash,
    builtAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.join(app.distDir, 'version.json'), JSON.stringify(manifest, null, 2));

  const zipDest = path.join(BUNDLES_DIR, `${app.name}-latest.zip`);
  createZipFromDir(app.distDir, zipDest);
  const sizeKb = Math.round(fs.statSync(zipDest).size / 1024);
  console.log(`[OTA] Packed ${app.name} v${version} (${buildHash}) -> ${path.basename(zipDest)} (${sizeKb} KB)`);
}
