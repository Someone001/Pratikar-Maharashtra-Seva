import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function inRoundedRect(x, y, rx, ry, rw, rh, radius) {
  if (x < rx || x >= rx + rw || y < ry || y >= ry + rh) return false;
  const dx = x < rx + radius ? rx + radius - x : x > rx + rw - radius ? x - (rx + rw - radius) : 0;
  const dy = y < ry + radius ? ry + radius - y : y > ry + rh - radius ? y - (ry + rh - radius) : 0;
  return dx * dx + dy * dy <= radius * radius;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderPratikarIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const bg = maskable ? [29, 78, 216, 255] : [255, 255, 255, 0];
  const blue = [29, 78, 216, 255]; // #1D4ED8
  const white = [255, 255, 255, 255];

  const pad = maskable ? 0 : size * 0.06;
  const rad = maskable ? 0 : size * 0.18;

  const s = (v) => v * size;
  const shieldPts = [
    [s(0.5), s(0.24)],
    [s(0.71), s(0.33)],
    [s(0.71), s(0.49)],
    [s(0.5), s(0.76)],
    [s(0.29), s(0.49)],
    [s(0.29), s(0.33)],
  ];
  const stroke = Math.max(3, size * 0.055);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let col = bg;
      const inSquare = maskable || inRoundedRect(x, y, pad, pad, size - pad * 2, size - pad * 2, rad);
      if (inSquare) {
        col = blue;
        let minD = Infinity;
        for (let i = 0; i < shieldPts.length; i++) {
          const [x1, y1] = shieldPts[i];
          const [x2, y2] = shieldPts[(i + 1) % shieldPts.length];
          minD = Math.min(minD, distToSegment(x, y, x1, y1, x2, y2));
        }
        const checkD1 = distToSegment(x, y, s(0.4), s(0.49), s(0.47), s(0.56));
        const checkD2 = distToSegment(x, y, s(0.47), s(0.56), s(0.61), s(0.42));
        if (minD <= stroke / 2 || Math.min(checkD1, checkD2) <= stroke / 2) {
          col = white;
        }
      }
      const idx = (y * size + x) * 4;
      rgba[idx] = col[0];
      rgba[idx + 1] = col[1];
      rgba[idx + 2] = col[2];
      rgba[idx + 3] = col[3];
    }
  }

  return encodePng(size, size, rgba);
}

const iconsDir = path.resolve('public/icons');
fs.mkdirSync(iconsDir, { recursive: true });
fs.writeFileSync(path.join(iconsDir, 'icon-192x192.png'), renderPratikarIcon(192, false));
fs.writeFileSync(path.join(iconsDir, 'icon-512x512.png'), renderPratikarIcon(512, false));
fs.writeFileSync(path.join(iconsDir, 'icon-maskable-512x512.png'), renderPratikarIcon(512, true));
fs.writeFileSync(path.resolve('public/apple-touch-icon.png'), renderPratikarIcon(180, false));
console.log('Generated flat white/blue Pratikar icons.');
