// Cross-platform app icon builder for MeowCursor:
// - If custom artwork (build/icon-source.png + pre-baked icons) is present, preserves it and
//   ensures build/icon.icns & build/icon.ico stay packed from build/icons/*.png without overwriting
//   the custom artwork with procedural fallback art.
// - Falls back to procedural generation only if custom icons are absent.
const fs = require('fs');
const path = require('path');
const { createCatIconPng } = require('../src/main/trayIcon');

function buildIcoFromPngs(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const entries = [];
  let offset = 6 + count * 16;

  for (let i = 0; i < count; i++) {
    const buf = pngBuffers[i];
    const sz = sizes[i];
    const entry = Buffer.alloc(16);
    entry[0] = sz >= 256 ? 0 : sz;
    entry[1] = sz >= 256 ? 0 : sz;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += buf.length;
  }

  return Buffer.concat([header, ...entries, ...pngBuffers]);
}

function buildIcnsFromPngMap(pngBySize) {
  const specs = [
    ['icp4', 16],   // 16x16
    ['icp5', 32],   // 32x32
    ['ic11', 32],   // 16x16@2x
    ['ic12', 64],   // 32x32@2x
    ['ic07', 128],  // 128x128
    ['ic13', 256],  // 128x128@2x
    ['ic08', 256],  // 256x256
    ['ic14', 512],  // 256x256@2x
    ['ic09', 512],  // 512x512
    ['ic10', 1024]  // 512x512@2x (Retina 1024px)
  ];

  const chunks = [];
  let totalLen = 8;
  for (const [tag, sz] of specs) {
    const png = pngBySize[sz];
    if (!png) continue;
    const chunkHeader = Buffer.alloc(8);
    chunkHeader.write(tag, 0, 4, 'ascii');
    chunkHeader.writeUInt32BE(8 + png.length, 4);
    chunks.push(chunkHeader, png);
    totalLen += 8 + png.length;
  }

  const fileHeader = Buffer.alloc(8);
  fileHeader.write('icns', 0, 4, 'ascii');
  fileHeader.writeUInt32BE(totalLen, 4);
  return Buffer.concat([fileHeader, ...chunks]);
}

const projectRoot = path.resolve(__dirname, '..');
const buildDir = path.join(projectRoot, 'build');
const linuxIconsDir = path.join(buildDir, 'icons');
fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(linuxIconsDir, { recursive: true });

const customSource = path.join(buildDir, 'icon-source.png');
const allSizes = [512, 256, 128, 64, 48, 32, 16];

if (fs.existsSync(customSource)) {
  const pngBySize = { 1024: fs.readFileSync(customSource) };
  let allLinuxPresent = true;
  for (const sz of allSizes) {
    const p = path.join(linuxIconsDir, `${sz}x${sz}.png`);
    if (fs.existsSync(p)) {
      pngBySize[sz] = fs.readFileSync(p);
    } else {
      allLinuxPresent = false;
    }
  }
  if (!pngBySize[512] && fs.existsSync(path.join(buildDir, 'icon.png'))) {
    pngBySize[512] = fs.readFileSync(path.join(buildDir, 'icon.png'));
  }

  // Always pack fresh Retina ICNS from the custom PNG pyramid
  const icns = buildIcnsFromPngMap(pngBySize);
  fs.writeFileSync(path.join(buildDir, 'icon.icns'), icns);

  // Only rebuild icon.ico if missing (preserves handcrafted build/icon.ico)
  const icoPath = path.join(buildDir, 'icon.ico');
  if (!fs.existsSync(icoPath) && allLinuxPresent) {
    const icoSizes = [256, 64, 48, 32, 16];
    fs.writeFileSync(icoPath, buildIcoFromPngs(icoSizes.map((s) => pngBySize[s]), icoSizes));
  }

  console.log(
    `Using custom artwork build/icon-source.png -> verified build/icon.ico (${fs.statSync(icoPath).size}B), build/icon.icns (${icns.length}B), build/icon.png (${fs.statSync(path.join(buildDir, 'icon.png')).size}B)`
  );
  process.exit(0);
}

// Fallback procedural generation when custom icon-source.png is absent
const pngBySize = {};
for (const sz of allSizes) {
  pngBySize[sz] = createCatIconPng(sz, false);
  fs.writeFileSync(path.join(linuxIconsDir, `${sz}x${sz}.png`), pngBySize[sz]);
}

const icoSizes = [256, 64, 48, 32, 16];
const ico = buildIcoFromPngs(icoSizes.map((s) => pngBySize[s]), icoSizes);
const icns = buildIcnsFromPngMap(pngBySize);

fs.writeFileSync(path.join(buildDir, 'icon.ico'), ico);
fs.writeFileSync(path.join(buildDir, 'icon.icns'), icns);
fs.writeFileSync(path.join(buildDir, 'icon.png'), pngBySize[512]);

console.log(
  `Generated fallback build/icon.ico (${ico.length}B), build/icon.icns (${icns.length}B), build/icon.png (${pngBySize[512].length}B)`
);
