// Generates a high-resolution multi-size Windows .ico (256, 64, 48, 32, 16) + 256px PNG for MeowCursor.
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
    entry[0] = sz >= 256 ? 0 : sz; // width (0 means 256)
    entry[1] = sz >= 256 ? 0 : sz; // height
    entry[2] = 0; // color palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(buf.length, 8); // image size
    entry.writeUInt32LE(offset, 12); // image offset
    entries.push(entry);
    offset += buf.length;
  }

  return Buffer.concat([header, ...entries, ...pngBuffers]);
}

const projectRoot = path.resolve(__dirname, '..');
const buildDir = path.join(projectRoot, 'build');
fs.mkdirSync(buildDir, { recursive: true });

const sizes = [256, 64, 48, 32, 16];
const pngs = sizes.map((sz) => createCatIconPng(sz, false));
const ico = buildIcoFromPngs(pngs, sizes);

fs.writeFileSync(path.join(buildDir, 'icon.ico'), ico);
fs.writeFileSync(path.join(buildDir, 'icon.png'), pngs[0]);
console.log(`Generated build/icon.ico (${ico.length} bytes) and build/icon.png (${pngs[0].length} bytes)`);
