import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const shieldSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F5C4D"/>
      <stop offset="100%" stop-color="#0A3B33"/>
    </linearGradient>
    <linearGradient id="shield" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDFCF8"/>
      <stop offset="100%" stop-color="#E7F3EE"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="116" fill="url(#bg)"/>
  <path d="M256 76 L396 132 V246 C396 342 335 416 256 444 C177 416 116 342 116 246 V132 Z" fill="url(#shield)"/>
  <path d="M204 260 L242 298 L318 214" fill="none" stroke="#0F5C4D" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tag = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([tag, data])), 0);
  return Buffer.concat([len, tag, data, crcBuf]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function inShield(nx, ny) {
  if (ny < 0.148 || ny > 0.868) return false;
  const dx = Math.abs(nx - 0.5);
  if (ny < 0.258) {
    const t = (ny - 0.148) / (0.258 - 0.148);
    return dx <= 0.273 * t;
  }
  if (ny <= 0.48) return dx <= 0.273;
  const t = (ny - 0.48) / (0.868 - 0.48);
  const halfW = 0.273 * Math.pow(Math.max(0, 1 - t), 0.72);
  return dx <= halfW;
}

function inRoundedRect(nx, ny, radius) {
  const cx = Math.max(radius, Math.min(1 - radius, nx));
  const cy = Math.max(radius, Math.min(1 - radius, ny));
  return Math.hypot(nx - cx, ny - cy) <= radius;
}

function renderShieldPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowOffset = y * (size * 4 + 1);
    raw[rowOffset] = 0;
    const ny = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const idx = rowOffset + 1 + x * 4;
      if (!inRoundedRect(nx, ny, 0.22)) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      const grad = (nx + ny) * 0.5;
      let r = Math.round(15 * (1 - grad) + 10 * grad);
      let g = Math.round(92 * (1 - grad) + 59 * grad);
      let b = Math.round(77 * (1 - grad) + 51 * grad);

      if (inShield(nx, ny)) {
        r = Math.round(253 * (1 - ny) + 231 * ny);
        g = Math.round(252 * (1 - ny) + 243 * ny);
        b = Math.round(248 * (1 - ny) + 238 * ny);

        const d1 = distToSegment(nx, ny, 0.398, 0.508, 0.473, 0.582);
        const d2 = distToSegment(nx, ny, 0.473, 0.582, 0.621, 0.418);
        if (Math.min(d1, d2) <= 0.036) {
          r = 15;
          g = 92;
          b = 77;
        }
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = 255;
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const webIconsDir = path.join(rootDir, "apps", "web", "public", "icons");
const extIconsDir = path.join(rootDir, "apps", "extension", "public", "icons");
fs.mkdirSync(webIconsDir, { recursive: true });
fs.mkdirSync(extIconsDir, { recursive: true });

fs.writeFileSync(path.join(webIconsDir, "icon.svg"), shieldSvg);
for (const size of [192, 512]) {
  fs.writeFileSync(path.join(webIconsDir, `icon-${size}.png`), renderShieldPng(size));
}
for (const size of [16, 32, 48, 128]) {
  fs.writeFileSync(path.join(extIconsDir, `icon-${size}.png`), renderShieldPng(size));
}

console.log("Generated ScamShield PNG and SVG icons for PWA and Chrome Extension.");
