// Generates the project's authored placeholder textures (no external assets).
// Output: public/assets/tex/*.png — 512x512, palette-locked to GDD §10.6.
// Every generated file is registered in docs/ASSET_LICENSES.md (authored, CC0-equivalent).
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'tex');
const SIZE = 512;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic value noise, 3 octaves.
function makeNoise(seed) {
  const rnd = mulberry32(seed);
  const grid = 128;
  const cells = new Float32Array(grid * grid);
  for (let i = 0; i < cells.length; i++) cells[i] = rnd();
  const sample = (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const at = (ix, iy) => cells[(((iy % grid) + grid) % grid) * grid + (((ix % grid) + grid) % grid)];
    const a = at(x0, y0);
    const b = at(x0 + 1, y0);
    const c = at(x0, y0 + 1);
    const d = at(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  return (x, y) => {
    let v = 0;
    let amp = 0.55;
    let freq = 1;
    for (let o = 0; o < 3; o++) {
      v += sample(x * freq, y * freq) * amp;
      amp *= 0.5;
      freq *= 2.13;
    }
    return v;
  };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function makeTexture(name, baseHex, variant) {
  const base = hexToRgb(baseHex);
  const noise = makeNoise(variant.seed);
  const rgba = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;
      const n = noise(u * variant.freq, v * variant.freq);
      let shade = 0.86 + (n - 0.5) * variant.contrast;
      if (variant.bands) shade += Math.sin(v * Math.PI * 2 * variant.bands) * 0.03;
      if (variant.block) {
        const bx = Math.floor(u * variant.block);
        const by = Math.floor(v * variant.block);
        const joint =
          Math.abs(u * variant.block - bx - 0.5) > 0.46 || Math.abs(v * variant.block - by - 0.5) > 0.46;
        if (joint) shade *= 0.9;
        if ((bx + by) % 2 === 0) shade *= 1.015;
      }
      if (variant.jali) {
        const gx = (u * 8) % 1;
        const gy = (v * 8) % 1;
        const d = Math.hypot(gx - 0.5, gy - 0.5);
        if (d > 0.33 && d < 0.42) shade *= 1.12;
      }
      const i = (y * SIZE + x) * 4;
      rgba[i] = clamp01((base[0] / 255) * shade) * 255;
      rgba[i + 1] = clamp01((base[1] / 255) * shade) * 255;
      rgba[i + 2] = clamp01((base[2] / 255) * shade) * 255;
      rgba[i + 3] = 255;
    }
  }
  const file = join(OUT_DIR, `${name}.png`);
  writeFileSync(file, encodePng(SIZE, SIZE, rgba));
  console.log(`wrote ${file}`);
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

mkdirSync(OUT_DIR, { recursive: true });

// Materials sampled from the GDD palette (§10.6).
makeTexture('tex_sandstone_light_512', '#EDE3CF', { seed: 11, freq: 4, contrast: 0.16, bands: 6, block: 4 });
makeTexture('tex_sandstone_mid_512', '#D9C3A0', { seed: 23, freq: 5, contrast: 0.22, block: 6 });
makeTexture('tex_ash_brown_512', '#2B2320', { seed: 37, freq: 6, contrast: 0.5 });
makeTexture('tex_terracotta_512', '#C4553B', { seed: 41, freq: 4, contrast: 0.18, jali: true });
makeTexture('tex_brass_512', '#C9A24B', { seed: 53, freq: 3, contrast: 0.12, bands: 14 });
makeTexture('tex_teal_512', '#1B4E57', { seed: 67, freq: 4, contrast: 0.2 });
makeTexture('tex_olive_512', '#6E7B4F', { seed: 71, freq: 7, contrast: 0.3 });
makeTexture('tex_aether_512', '#7B6BD6', { seed: 83, freq: 2, contrast: 0.35, jali: true });
