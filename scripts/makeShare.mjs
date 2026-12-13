#!/usr/bin/env node
// §17 10.4 — a shareable web build folder: the production bundle plus run
// instructions, with a manifest and no dev tooling. Static files only.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const dist = join(ROOT, 'dist');

if (!existsSync(dist)) {
  console.error('dist/ is missing — run `npm run build` first.');
  process.exit(1);
}

const out = join(ROOT, 'share', `bharatverse-${pkg.version}`);

/** Source maps stay out of a share build (§15.3: smaller payload, no dev paths). */
function stripMaps(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) stripMaps(full);
    else if (entry.name.endsWith('.map')) rmSync(full);
  }
}

function sizeOf(dir) {
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    bytes += entry.isDirectory() ? sizeOf(full) : statSync(full).size;
  }
  return bytes;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(dist, out, { recursive: true });
stripMaps(out);

const totalMb = sizeOf(out) / (1024 * 1024);

writeFileSync(
  join(out, 'RUN.txt'),
  `BHARATVERSE ${pkg.version} — shareable web build
=============================================

This folder is a static site. Serve it over HTTP; opening index.html from disk
will not work because ES modules require an origin.

  npx serve .            # or: python3 -m http.server 8080

Then open the printed URL (default http://localhost:3000 or :8080).

Requirements: a WebGL2 browser with Web Audio. Sound starts after your first
click or key press (browser autoplay policy). If the game reports "silent
browser", the audio context was blocked — reload and click once.

Known placeholders (see docs/test-reports/): primitive art, synthesised audio,
no voice, one save slot, no mobile tuning.

Built from ${pkg.version} · total payload ${totalMb.toFixed(1)} MB.
`,
);

writeFileSync(
  join(out, 'manifest.json'),
  `${JSON.stringify(
    {
      name: 'bharatverse',
      version: pkg.version,
      bytes: sizeOf(out),
      files: readdirSync(out).sort(),
    },
    null,
    2,
  )}\n`,
);

console.log(`share: ${relative(ROOT, out)} (${totalMb.toFixed(1)} MB + RUN.txt)`);
