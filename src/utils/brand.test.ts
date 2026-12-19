// @vitest-environment jsdom
// §17 12.3 — the brand assets are vector, self-contained, palette-true and
// actually wired into the shell.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const mark = read('public/assets/brand/mark.svg');
const logo = read('public/assets/brand/logo.svg');
const menu = read('src/ui/MenuScreen.tsx');
const html = read('index.html');

const PALETTE = ['#2B2320', '#C9A24B', '#EDE7CF', '#7B6BD6', '#1B4E57'];

function parse(svg: string) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  return doc;
}

describe('brand assets (§17 12.3)', () => {
  it('ships a well-formed mark and lock-up', () => {
    for (const svg of [mark, logo]) {
      const doc = parse(svg);
      expect(doc.documentElement.tagName.toLowerCase()).toBe('svg');
      expect(doc.documentElement.getAttribute('viewBox')).toBeTruthy();
      expect(doc.querySelector('title')?.textContent?.trim().length ?? 0).toBeGreaterThan(3);
    }
  });

  it('uses only the GDD palette and no external references', () => {
    for (const svg of [mark, logo]) {
      expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
      expect(svg).not.toContain('<image');
      for (const hex of PALETTE) {
        if (hex === '#EDE7CF' || hex === '#C9A24B' || hex === '#2B2320') {
          expect(svg.toLowerCase()).toContain(hex.toLowerCase());
        }
      }
      // No colours outside the palette family (brass-deep is the only variant).
      const used = [...svg.matchAll(/#[0-9a-fA-F]{6}/g)].map((match) => match[0].toUpperCase());
      expect(new Set([...used, ...PALETTE, '#968A30', '#140F0D']).size).toBe(
        new Set([...PALETTE, '#968A30', '#140F0D']).size,
      );
    }
  });

  it('wires the mark into the menu and the favicon', () => {
    expect(menu).toContain('/assets/brand/mark.svg');
    expect(menu).toMatch(/className="menu__mark"[\s\S]{0,120}aria-hidden="true"/);
    expect(html).toContain('rel="icon" type="image/svg+xml" href="/assets/brand/mark.svg"');
  });

  it('keeps the wordmark as text, not a baked image', () => {
    const doc = parse(logo);
    const text = doc.querySelector('text')?.textContent ?? '';
    expect(text).toContain('BHARATVERSE');
    // The menu still renders its own h1 so screen readers get a heading.
    expect(menu).toContain('<h1>BHARATVERSE</h1>');
  });
});
