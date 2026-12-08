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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter type 0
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

function renderNotepadIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const bg = maskable ? [254, 243, 199, 255] : [250, 246, 238, 255]; // #FEF3C7 or #FAF6EE
  const paper = [255, 251, 235, 255]; // #FFFBEB
  const border = [217, 119, 6, 255]; // #D97706
  const topBand = [180, 83, 9, 255]; // #B45309
  const lineCol = [217, 119, 6, 255]; // #D97706

  const pad = maskable ? size * 0.2 : size * 0.14;
  const rx = pad;
  const ry = pad * 0.85;
  const rw = size - pad * 2;
  const rh = size - pad * 1.7;
  const rad = size * 0.07;
  const stroke = Math.max(2, Math.round(size * 0.025));
  const bandH = rh * 0.2;

  const lineY1 = ry + rh * 0.4;
  const lineY2 = ry + rh * 0.56;
  const lineY3 = ry + rh * 0.72;
  const lineH = Math.max(2, Math.round(size * 0.032));
  const lineX1 = rx + rw * 0.16;
  const lineX2 = rx + rw * 0.84;
  const lineX2Short = rx + rw * 0.62;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let col = bg;
      const onSheet = inRoundedRect(x, y, rx, ry, rw, rh, rad);
      if (onSheet) {
        const onInner = inRoundedRect(
          x,
          y,
          rx + stroke,
          ry + stroke,
          rw - stroke * 2,
          rh - stroke * 2,
          Math.max(1, rad - stroke),
        );
        if (!onInner) {
          col = border;
        } else if (y < ry + bandH) {
          col = topBand;
        } else {
          col = paper;
          const onLine1 = y >= lineY1 && y < lineY1 + lineH && x >= lineX1 && x <= lineX2;
          const onLine2 = y >= lineY2 && y < lineY2 + lineH && x >= lineX1 && x <= lineX2;
          const onLine3 = y >= lineY3 && y < lineY3 + lineH && x >= lineX1 && x <= lineX2Short;
          if (onLine1 || onLine2 || onLine3) {
            col = lineCol;
          }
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

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'notes-192x192.png'), renderNotepadIcon(192, false));
fs.writeFileSync(path.join(outDir, 'notes-512x512.png'), renderNotepadIcon(512, false));
fs.writeFileSync(path.join(outDir, 'notes-maskable-512x512.png'), renderNotepadIcon(512, true));
fs.writeFileSync(path.join(outDir, 'notes-apple-touch-icon.png'), renderNotepadIcon(180, false));
console.log('Generated original Notes icons.');
