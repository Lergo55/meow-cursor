// Pure-JS zero-dependency RGBA PNG generator for the cute black-cat system tray & app icon.
const zlib = require('zlib');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function createCatIconPng(size = 32, paused = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size;

  const setPx = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= s || y >= s) return;
    const idx = (y * s + x) * 4;
    const srcA = a / 255;
    const dstA = rgba[idx + 3] / 255;
    const outA = srcA + dstA * (1 - srcA);
    if (outA <= 0) return;
    rgba[idx] = Math.round((r * srcA + rgba[idx] * dstA * (1 - srcA)) / outA);
    rgba[idx + 1] = Math.round((g * srcA + rgba[idx + 1] * dstA * (1 - srcA)) / outA);
    rgba[idx + 2] = Math.round((b * srcA + rgba[idx + 2] * dstA * (1 - srcA)) / outA);
    rgba[idx + 3] = Math.round(outA * 255);
  };

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      // Normalized coords in [0..32]
      const nx = ((x + 0.5) / s) * 32;
      const ny = ((y + 0.5) / s) * 32;

      // White die-cut circular yellow badge background
      const bgDist = Math.hypot(nx - 16, ny - 16);
      if (bgDist <= 15.2) {
        const edge = Math.max(0, Math.min(1, (15.2 - bgDist) * 1.6));
        if (paused) {
          setPx(x, y, 200, 198, 194, Math.round(edge * 255));
        } else {
          setPx(x, y, 235, 182, 58, Math.round(edge * 255));
        }
      }

      // Black cat silhouette (head ellipse + two pointed ears)
      const headDist = Math.hypot((nx - 16) / 9.2, (ny - 18.2) / 8.0);
      const inLeftEar = pointInTriangle(nx, ny, 7.6, 15.5, 9.2, 5.8, 14.8, 12.2);
      const inRightEar = pointInTriangle(nx, ny, 24.4, 15.5, 22.8, 5.8, 17.2, 12.2);
      if (headDist <= 1.0 || inLeftEar || inRightEar) {
        setPx(x, y, 22, 22, 26, 255);
      }

      // Glowing golden eye rings
      const lEye = Math.hypot(nx - 12.4, ny - 17.6);
      const rEye = Math.hypot(nx - 19.6, ny - 17.6);
      if ((lEye >= 1.35 && lEye <= 3.1) || (rEye >= 1.35 && rEye <= 3.1)) {
        if (paused) {
          setPx(x, y, 160, 160, 168, 255);
        } else {
          setPx(x, y, 244, 196, 68, 255);
        }
      }
    }
  }

  return encodePng(s, s, rgba);
}

module.exports = { createCatIconPng };
