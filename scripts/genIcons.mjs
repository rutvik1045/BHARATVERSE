#!/usr/bin/env node
// §17 11.3 — app icons, generated from the GDD palette (§10.6) with no assets
// downloaded and no image library installed. Writes PNGs with a small encoder
// (RGBA, filter 0, zlib) so the repo stays dependency-free.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT_DIR = join(ROOT, 'public/assets/icons');

// Palette (§10.6): night, sandstone, brass, teal, aether, ink.
const C = {
  night: [20, 15, 13],
  ink: [43, 35, 32],
  brass: [201, 162, 75],
  brassDeep: [150, 116, 48],
  teal: [27, 78, 87],
  aether: [123, 107, 214],
  sand: [237, 227, 207],
};

function buffer(size) {
  return { size, data: new Uint8Array(size * size * 4) };
}

function blend(canvas, x, y, color, alpha = 1) {
  if (x < 0 || y < 0 || x >= canvas.size || y >= canvas.size || alpha <= 0) return;
  const i = (y * canvas.size + x) * 4;
  const a = Math.min(1, alpha);
  for (let channel = 0; channel < 3; channel += 1) {
    canvas.data[i + channel] = Math.round(
      canvas.data[i + channel] * (1 - a) + color[channel] * a,
    );
  }
  canvas.data[i + 3] = Math.max(canvas.data[i + 3], Math.round(255 * a));
}

function fillRect(canvas, x0, y0, w, h, color, alpha = 1) {
  for (let y = Math.round(y0); y < Math.round(y0 + h); y += 1) {
    for (let x = Math.round(x0); x < Math.round(x0 + w); x += 1) blend(canvas, x, y, color, alpha);
  }
}

function fillCircle(canvas, cx, cy, r, color, alpha = 1) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y += 1) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x += 1) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= r) blend(canvas, x, y, color, alpha * (d > r - 1 ? 0.55 : 1));
    }
  }
}

function fillRing(canvas, cx, cy, r, thickness, color, alpha = 1) {
  for (let y = Math.floor(cy - r - thickness); y <= Math.ceil(cy + r + thickness); y += 1) {
    for (let x = Math.floor(cx - r - thickness); x <= Math.ceil(cx + r + thickness); x += 1) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= r && d >= r - thickness) blend(canvas, x, y, color, alpha);
    }
  }
}

/** Torana silhouette: two pillars, an arch and a lintel — the game's gate mark. */
function drawEmblem(canvas, scale) {
  const s = canvas.size;
  const E = s * scale; // emblem height
  const cx = s / 2;
  const groundY = s / 2 + E * 0.46;
  const pillarH = E * 0.62;
  const pillarW = E * 0.11;
  const gap = E * 0.28;
  // Band thickness equals the pillar width so the arch's inner edge lands
  // exactly on the pillars' inner faces — no notch where they meet.
  const band = pillarW;
  const radius = gap / 2 + pillarW;
  const archY = groundY - pillarH;

  // Arch band sitting on the pillars.
  fillRing(canvas, cx, archY, radius, band, C.brass, 0.98);
  // Pillars, flush with the arch's outer edge.
  fillRect(canvas, cx - gap / 2 - pillarW, archY, pillarW, pillarH, C.brass, 0.98);
  fillRect(canvas, cx + gap / 2, archY, pillarW, pillarH, C.brass, 0.98);
  // Lintel across the top of the arch.
  fillRect(
    canvas,
    cx - radius - pillarW * 0.75,
    archY - radius - band * 0.95,
    (radius + pillarW * 0.75) * 2,
    band * 0.75,
    C.brassDeep,
    1,
  );
  // Aether orb in the doorway.
  fillCircle(canvas, cx, archY + pillarH * 0.45, E * 0.1, C.aether, 0.95);
  fillCircle(canvas, cx, archY + pillarH * 0.45, E * 0.05, C.sand, 0.9);
  // Ground line.
  fillRect(canvas, cx - radius - pillarW * 0.9, groundY, (radius + pillarW * 0.9) * 2, E * 0.03, C.teal, 0.9);
}

function makeIcon(size, { maskable = false } = {}) {
  const canvas = buffer(size);
  // Rounded-square plate: draw a circle, then trim to a squircle by insetting.
  const inset = maskable ? size * 0.06 : size * 0.04;
  fillRect(canvas, inset, inset, size - inset * 2, size - inset * 2, C.night, 1);
  // Vertical dusk gradient.
  for (let y = Math.round(inset); y < size - inset; y += 1) {
    const t = (y - inset) / (size - inset * 2);
    const shade = [C.ink[0] + (C.teal[0] - C.ink[0]) * t, C.ink[1] + (C.teal[1] - C.ink[1]) * t, C.ink[2] + (C.teal[2] - C.ink[2]) * t];
    for (let x = Math.round(inset); x < size - inset; x += 1) blend(canvas, x, y, shade, 0.5);
  }
  // Maskable icons keep every mark inside the 80% safe circle.
  drawEmblem(canvas, maskable ? 0.54 : 0.62);
  return canvas;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng(canvas) {
  const { size, data } = canvas;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    Buffer.from(data.buffer, y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT_DIR, { recursive: true });
const targets = [
  { name: 'app-192.png', size: 192, maskable: false },
  { name: 'app-512.png', size: 512, maskable: false },
  { name: 'maskable-512.png', size: 512, maskable: true },
];

for (const target of targets) {
  const png = encodePng(makeIcon(target.size, { maskable: target.maskable }));
  const path = join(OUT_DIR, target.name);
  writeFileSync(path, png);
  console.log(`${target.name}: ${target.size}² ${(png.length / 1024).toFixed(1)} KB`);
}
console.log(`icons written to public/assets/icons (${targets.length} files)`);
