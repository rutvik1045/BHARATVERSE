// §2.3 accessibility commitments, as checks that can actually fail in CI:
// defaults, clamps, and the CSS rules that implement motion and touch rules.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, SETTINGS_LIMITS, clampSettings } from '../store/useSettingsStore';

const css = readFileSync(join(process.cwd(), 'src/styles/theme.css'), 'utf8');

describe('§2.3 commitments', () => {
  it('offers subtitle sizes and UI scaling within the promised range', () => {
    expect(DEFAULT_SETTINGS.subtitleSize).toBe('M');
    expect(['S', 'M', 'L']).toContain(DEFAULT_SETTINGS.subtitleSize);
    expect(SETTINGS_LIMITS.uiScale).toEqual([1.0, 1.2]);
    expect(clampSettings({ uiScale: 9 }).uiScale).toBe(1.2);
    expect(clampSettings({ uiScale: 0.1 }).uiScale).toBe(1.0);
  });

  it('ships a high-contrast toggle, a shake toggle and a reduced-motion option', () => {
    expect(DEFAULT_SETTINGS.highContrast).toBe(false);
    expect(DEFAULT_SETTINGS.screenShake).toBe(true);
    expect(DEFAULT_SETTINGS.reducedMotion).toBe(false);
  });

  it('keeps independent volume sliders at the §8.9 defaults', () => {
    expect(DEFAULT_SETTINGS.master).toBeCloseTo(0.8, 5);
    expect(DEFAULT_SETTINGS.music).toBeCloseTo(0.7, 5);
    expect(DEFAULT_SETTINGS.sfx).toBeCloseTo(0.8, 5);
    expect(DEFAULT_SETTINGS.ambience).toBeCloseTo(0.65, 5);
    expect(DEFAULT_SETTINGS.ui).toBeCloseTo(0.75, 5);
    for (const value of [
      DEFAULT_SETTINGS.master,
      DEFAULT_SETTINGS.music,
      DEFAULT_SETTINGS.sfx,
      DEFAULT_SETTINGS.ambience,
      DEFAULT_SETTINGS.ui,
    ]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it('offers hold-vs-toggle for sprint and block', () => {
    expect(typeof DEFAULT_SETTINGS.sprintToggle).toBe('boolean');
    expect(typeof DEFAULT_SETTINGS.blockToggle).toBe('boolean');
    expect(DEFAULT_SETTINGS.sprintToggle).toBe(true);
    expect(DEFAULT_SETTINGS.blockToggle).toBe(false);
  });

  it('separates camera X and Y sensitivity with a 0.2–3.0 range', () => {
    expect(SETTINGS_LIMITS.sensitivity).toEqual([0.2, 3.0]);
    expect(clampSettings({ sensitivity: 9 }).sensitivity).toBe(3);
    expect(clampSettings({ sensitivityY: 0 }).sensitivityY).toBe(0.2);
  });
});

describe('CSS support for the commitments', () => {
  it('honours prefers-reduced-motion and the in-game reduced-motion class', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('.app.is-reduced-motion');
    // Animations must be explicitly switched off, not merely shorter.
    expect(css).toMatch(/\.app\.is-reduced-motion[\s\S]{0,200}animation: none/);
  });

  it('keeps 48 px touch targets on coarse pointers', () => {
    expect(css).toContain('@media (pointer: coarse)');
    expect(css).toMatch(/min-height: 48px/);
    expect(css).toMatch(/min-width: 48px/);
  });

  it('ships the high-contrast variant used by the settings toggle', () => {
    expect(css).toContain('.app.is-contrast');
    expect(css).toMatch(/\.app\.is-contrast[\s\S]{0,200}--hairline/);
  });

  it('keeps the dialog focus styles for keyboard users', () => {
    expect(css).toMatch(/:focus-visible/);
  });
});
