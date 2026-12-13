import { describe, expect, it } from 'vitest';

import { clampSettings, DEFAULT_SETTINGS, resolveQuality, resolvedShadows } from './useSettingsStore';

describe('settings clamping (§8.9)', () => {
  it('keeps defaults inside their own limits', () => {
    const clamped = clampSettings({});
    expect(clamped).toEqual(DEFAULT_SETTINGS);
  });

  it('clamps sensitivity to 0.2–3.0', () => {
    expect(clampSettings({ sensitivity: 0 }).sensitivity).toBe(0.2);
    expect(clampSettings({ sensitivity: 12 }).sensitivity).toBe(3);
    expect(clampSettings({ sensitivity: 1.4 }).sensitivity).toBe(1.4);
  });

  it('clamps render scale to 0.5–1.0', () => {
    expect(clampSettings({ renderScale: 0.1 }).renderScale).toBe(0.5);
    expect(clampSettings({ renderScale: 4 }).renderScale).toBe(1);
  });

  it('falls back to a valid subtitle size', () => {
    // @ts-expect-error testing an invalid persisted value
    expect(clampSettings({ subtitleSize: 'XL' }).subtitleSize).toBe('M');
  });

  it('resolves auto quality provisionally to medium until the Phase-10 benchmark', () => {
    expect(resolveQuality({ ...DEFAULT_SETTINGS, quality: 'auto' })).toBe('medium');
    expect(resolveQuality({ ...DEFAULT_SETTINGS, quality: 'high' })).toBe('high');
    expect(resolvedShadows({ ...DEFAULT_SETTINGS, quality: 'low' })).toBe('off');
  });
});
