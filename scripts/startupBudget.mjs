#!/usr/bin/env node
// §15.1 / §23.1 — what a player actually downloads before the menu paints.
// Reads the built index.html, gzips every file it loads up front, and fails if
// the total grows past the budget. This is the closest thing to a cold-load
// measurement that works without a browser: bytes, not seconds.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');

/** Startup JS + CSS ceiling. Baseline on 2026-12-13: 327.2 kB script + 7.6 kB
 *  style = 334.8 kB gzip, so these numbers leave ~25 kB of headroom before a
 *  regression trips the gate. */
const BUDGET_KB = { script: 340, style: 12, total: 360 };

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('dist/ is missing — run `npm run build` first.');
  process.exit(1);
}

const html = readFileSync(join(DIST, 'index.html'), 'utf8');

function attr(tag, name) {
  const match = tag.match(new RegExp(`${name}="([^"]+)"`));
  return match ? match[1] : null;
}

const refs = [];
for (const tag of html.match(/<(script|link)\b[^>]*>/g) ?? []) {
  const href = attr(tag, 'href') ?? attr(tag, 'src');
  if (!href) continue;
  const rel = attr(tag, 'rel');
  const isScript = tag.startsWith('<script');
  const isPreload = rel === 'modulepreload';
  const isStyle = rel === 'stylesheet';
  if (!isScript && !isPreload && !isStyle) continue;
  refs.push({ href, kind: isStyle ? 'style' : 'script' });
}

const rows = [];
for (const ref of refs) {
  const path = join(DIST, ref.href.replace(/^\//, ''));
  if (!existsSync(path)) {
    console.error(`index.html references a missing file: ${ref.href}`);
    process.exit(1);
  }
  const raw = readFileSync(path);
  const gzip = gzipSync(raw, { level: 9 }).length;
  rows.push({ ...ref, raw: raw.length, gzip, bytes: statSync(path).size });
}

const totals = rows.reduce(
  (acc, row) => {
    if (row.kind === 'style') acc.style += row.gzip;
    else acc.script += row.gzip;
    acc.raw += row.raw;
    return acc;
  },
  { script: 0, style: 0, raw: 0 },
);

const kb = (bytes) => (bytes / 1024).toFixed(1);

console.log('Startup payload (files referenced by dist/index.html):');
for (const row of rows) {
  console.log(
    `  ${kb(row.gzip).padStart(7)} kB gzip  ${kb(row.raw).padStart(8)} kB raw  ${row.href}`,
  );
}
console.log(
  `\nscript ${kb(totals.script)} kB · style ${kb(totals.style)} kB · total ${kb(totals.script + totals.style)} kB gzip`,
);
console.log(
  `budget: script ≤ ${BUDGET_KB.script} kB · style ≤ ${BUDGET_KB.style} kB · total ≤ ${BUDGET_KB.total} kB`,
);

const breaches = [];
if (totals.script / 1024 > BUDGET_KB.script) breaches.push(`script ${kb(totals.script)} kB`);
if (totals.style / 1024 > BUDGET_KB.style) breaches.push(`style ${kb(totals.style)} kB`);
if ((totals.script + totals.style) / 1024 > BUDGET_KB.total) {
  breaches.push(`total ${kb(totals.script + totals.style)} kB`);
}

if (breaches.length > 0) {
  console.error(`\nRESULT: budget breached — ${breaches.join(', ')}`);
  process.exit(1);
}

console.log('\nRESULT: startup payload within budget');
