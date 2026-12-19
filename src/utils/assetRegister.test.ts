// §11.4 / §9.G — the asset register and the shipped files are 1:1, and the
// generated credits document covers every row. This test is the gate.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

import credits from '../content/generated/credits.json';

const ROOT = process.cwd();
const REGISTER = join(ROOT, 'docs/ASSET_LICENSES.md');
const ASSET_DIR = join(ROOT, 'public/assets');

interface Row {
  id: string;
  path: string;
  category: string;
  licence: string;
  source: string;
  status: string;
}

function parseRegister(markdown: string): Row[] {
  const rows: Row[] = [];
  for (const line of markdown.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) continue;
    const cells = trimmed
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.replace(/`/g, '').trim());
    if (cells.length < 10) continue;
    const [id, path, category, , , licence, source, , status] = cells;
    if (!/^[A-Z][A-Z0-9_]+$/.test(id) || id === 'ID' || path === 'Path') continue;
    rows.push({ id, path, category, licence, source, status });
  }
  return rows;
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(relative(ROOT, full));
  }
  return out;
}

const register = parseRegister(readFileSync(REGISTER, 'utf8'));
const fileRows = register.filter((row) => row.path.startsWith('public/assets/'));
const proceduralRows = register.filter((row) => !row.path.startsWith('public/assets/'));
const files = walk(ASSET_DIR).sort();

describe('asset register ↔ files (§11.4)', () => {
  it('registers every shipped file and nothing extra', () => {
    const registered = fileRows.map((row) => row.path).sort();
    expect(files).toEqual(registered);
    // 8 authored textures + 3 generated app icons + 2 hand-authored brand SVGs.
    const textures = fileRows.filter((row) => row.path.includes('/tex/'));
    const icons = fileRows.filter((row) => row.path.includes('/icons/'));
    const brand = fileRows.filter((row) => row.path.includes('/brand/'));
    expect(textures).toHaveLength(8);
    expect(icons).toHaveLength(3);
    expect(brand).toHaveLength(2);
    expect(fileRows).toHaveLength(textures.length + icons.length + brand.length);
  });

  it('keeps every register row identifiable and licensed', () => {
    for (const row of register) {
      expect(row.id).toMatch(/^[A-Z][A-Z0-9_]+$/);
      expect(row.licence.length).toBeGreaterThan(3);
      expect(row.source.length).toBeGreaterThan(3);
    }
    expect(new Set(register.map((row) => row.id)).size).toBe(register.length);
  });

  it('registers the procedural audio rows that §11 ships instead of files', () => {
    const ids = proceduralRows.map((row) => row.id);
    expect(ids).toContain('AUD_CUES');
    expect(ids).toContain('AUD_AMBIENCE');
    expect(ids).toContain('AUD_MUSIC');
    expect(proceduralRows.every((row) => row.status === 'PROCEDURAL')).toBe(true);
  });
});

describe('generated credits (§9.G)', () => {
  it('covers every registered file and every procedural row', () => {
    const creditedPaths = credits.categories.flatMap((category) =>
      category.entries.map((entry) => entry.path),
    );
    expect(creditedPaths.sort()).toEqual(fileRows.map((row) => row.path).sort());
    expect(credits.assetCount).toBe(fileRows.length);

    const creditedProcedural = credits.procedural.map((entry) => entry.id);
    expect(creditedProcedural.sort()).toEqual(proceduralRows.map((row) => row.id).sort());
  });

  it('carries no attribution obligation because nothing is third-party', () => {
    expect(credits.attributionRequired).toEqual([]);
    // If a CC-BY row ever lands, credits must list it for the credits screen.
    const ccBy = register.filter((row) => /CC-BY/i.test(row.licence));
    expect(credits.attributionRequired).toHaveLength(ccBy.length);
  });

  it('points only at files that exist', () => {
    const fileSet = new Set(files);
    for (const category of credits.categories) {
      for (const entry of category.entries) {
        expect(fileSet.has(entry.path)).toBe(true);
        expect(entry.licence.length).toBeGreaterThan(3);
        expect(entry.source.length).toBeGreaterThan(3);
      }
    }
  });
});
