#!/usr/bin/env node
// §11.4 / §9.G — credits are generated from the asset register, never typed by
// hand. This script parses `docs/ASSET_LICENSES.md`, checks the table against the
// real files under `public/assets/` (1:1, both directions), and writes
// `src/content/generated/credits.json`. A mismatch exits non-zero.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const REGISTER = join(ROOT, 'docs/ASSET_LICENSES.md');
const ASSET_DIR = join(ROOT, 'public/assets');
const OUT = join(ROOT, 'src/content/generated/credits.json');

function parseRegister(markdown) {
  const rows = [];
  for (const line of markdown.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) continue;
    if (trimmed.startsWith('|---') || /^\|\s*-+/.test(trimmed)) continue;
    const cells = trimmed
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    const cleaned = cells.map((cell) => cell.replace(/`/g, '').trim());
    if (cleaned.length < 10) continue;
    const [id, path, category, format, size, licence, source, perf, status, date] = cleaned;
    if (!/^[A-Z][A-Z0-9_]+$/.test(id) || id === 'ID' || path === 'Path') continue; // header/prose
    rows.push({ id, path, category, format, size, licence, source, perf, status, date });
  }
  return rows;
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(relative(ROOT, full));
  }
  return out;
}

const markdown = readFileSync(REGISTER, 'utf8');
const rows = parseRegister(markdown);
const fileRows = rows.filter((row) => row.path.startsWith('public/assets/'));
const proceduralRows = rows.filter((row) => !row.path.startsWith('public/assets/'));
const files = walk(ASSET_DIR).sort();

const fileSet = new Set(files);
const rowSet = new Set(fileRows.map((row) => row.path));

const missingRows = files.filter((file) => !rowSet.has(file));
const missingFiles = fileRows.filter((row) => !fileSet.has(row.path)).map((row) => row.path);

if (missingRows.length || missingFiles.length) {
  if (missingRows.length) console.error('Files without a register row:', missingRows);
  if (missingFiles.length) console.error('Register rows without a file:', missingFiles);
  process.exit(1);
}

const byCategory = new Map();
for (const row of fileRows) {
  const list = byCategory.get(row.category) ?? [];
  list.push(row);
  byCategory.set(row.category, list);
}

const payload = {
  generatedBy: 'scripts/genCredits.mjs',
  source: 'docs/ASSET_LICENSES.md',
  assetCount: fileRows.length,
  attributionRequired: fileRows.filter((row) => /CC-BY/i.test(row.licence)),
  categories: [...byCategory.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, entries]) => ({
      id,
      entries: entries.map(({ id: entryId, path, licence, source, status }) => ({
        id: entryId,
        path,
        licence,
        source,
        status,
      })),
    })),
  procedural: proceduralRows.map(({ id, category, licence, source, status }) => ({
    id,
    category,
    licence,
    source,
    status,
  })),
};

mkdirSync(join(ROOT, 'src/content/generated'), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(payload, null, 2)}\n`);
console.log(
  `credits: ${fileRows.length} files registered, ${proceduralRows.length} procedural rows, 1:1 check passed`,
);
