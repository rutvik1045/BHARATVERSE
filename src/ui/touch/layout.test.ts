// §8.3 / §11.1 — the ergonomics gate, as tests. These are the numbers a human
// would check with a thumb; they are checked here because no device is attached.
import { describe, expect, it } from 'vitest';

import {
  TOUCH_LIMITS,
  TOUCH_SPEC,
  gapBetween,
  pivotOf,
  reachOf,
  touchLayout,
  withinBounds,
} from './layout';

const DEVICES = [
  { name: 'pixel-class 390×844', width: 390, height: 844, insets: { top: 24, bottom: 16 } },
  { name: 'small android 360×640', width: 360, height: 640, insets: { top: 24, bottom: 0 } },
  { name: 'tall 412×915', width: 412, height: 915, insets: { top: 28, bottom: 20 } },
  { name: 'tablet 800×1280', width: 800, height: 1280, insets: { top: 24, bottom: 16 } },
] as const;

describe('touch layout (§8.3)', () => {
  it('uses the spec sizes for every target', () => {
    const layout = touchLayout({ width: 390, height: 844 });
    const sizes = Object.fromEntries(layout.buttons.map((b) => [b.id, b.size]));
    expect(sizes).toEqual({
      attack: TOUCH_SPEC.attack,
      jump: TOUCH_SPEC.jump,
      dodge: TOUCH_SPEC.dodge,
      block: TOUCH_SPEC.block,
      interact: TOUCH_SPEC.interact,
    });
    expect(layout.stick.size).toBe(TOUCH_SPEC.stick);
    // Every target clears the 48 px floor from §2.3.
    for (const button of layout.buttons)
      expect(button.size).toBeGreaterThanOrEqual(TOUCH_LIMITS.minTarget);
  });

  it('keeps at least an 8 px gap between every pair of targets', () => {
    for (const device of DEVICES) {
      const layout = touchLayout(device);
      for (let i = 0; i < layout.buttons.length; i += 1) {
        for (let j = i + 1; j < layout.buttons.length; j += 1) {
          const gap = gapBetween(layout.buttons[i], layout.buttons[j]);
          expect(
            gap,
            `${device.name}: ${layout.buttons[i].id}↔${layout.buttons[j].id}`,
          ).toBeGreaterThanOrEqual(TOUCH_LIMITS.minGap - 0.001);
        }
      }
      // The stick must not collide with the cluster either.
      const stickRight = layout.stick.cx + layout.stick.size / 2;
      const clusterLeft = Math.min(...layout.buttons.map((b) => b.cx - b.size / 2));
      expect(stickRight).toBeLessThan(clusterLeft);
    }
  });

  it('keeps every button inside the safe area on 16:9 through 21:9', () => {
    for (const device of DEVICES) {
      const layout = touchLayout(device);
      expect(withinBounds(layout, device.width, device.height)).toBe(true);
      const bottomMost = Math.max(...layout.buttons.map((b) => b.cy + b.size / 2));
      expect(bottomMost).toBeLessThanOrEqual(device.height - (device.insets?.bottom ?? 0));
    }
  });

  it('keeps the cluster inside a comfortable thumb reach', () => {
    for (const device of DEVICES) {
      const layout = touchLayout(device);
      const reaches = layout.buttons.map((b) => reachOf(layout, b));
      expect(Math.min(...reaches)).toBeLessThan(80); // Attack is the resting target.
      expect(Math.max(...reaches)).toBeLessThanOrEqual(TOUCH_LIMITS.maxReach);
      const mean = reaches.reduce((sum, value) => sum + value, 0) / reaches.length;
      expect(mean).toBeLessThan(160);
    }
  });

  it('stacks the cluster in the bottom band, clear of the top-right mini-map', () => {
    for (const device of DEVICES) {
      const layout = touchLayout(device);
      const topMost = Math.min(...layout.buttons.map((b) => b.cy - b.size / 2));
      expect(topMost).toBeGreaterThan(device.height * 0.55);
    }
  });

  it('mirrors exactly when the mirrored layout is chosen', () => {
    const normal = touchLayout({ width: 390, height: 844 });
    const mirrored = touchLayout({ width: 390, height: 844, mirrored: true });
    expect(mirrored.mirrored).toBe(true);
    expect(mirrored.stick.cx).toBeCloseTo(390 - normal.stick.cx, 6);
    normal.buttons.forEach((button, index) => {
      expect(mirrored.buttons[index].id).toBe(button.id);
      expect(mirrored.buttons[index].cx).toBeCloseTo(390 - button.cx, 6);
      expect(mirrored.buttons[index].cy).toBeCloseTo(button.cy, 6);
    });
    expect(pivotOf(mirrored).x).toBeLessThan(390 / 2);
  });

  it('honours safe-area insets', () => {
    const layout = touchLayout({ width: 412, height: 915, insets: { bottom: 34, left: 12 } });
    const bottomMost = Math.max(...layout.buttons.map((b) => b.cy + b.size / 2));
    expect(bottomMost).toBeCloseTo(915 - 34 - TOUCH_SPEC.edge, 6);
    expect(layout.stick.cx - layout.stick.size / 2).toBeCloseTo(12 + TOUCH_SPEC.edge, 6);
  });

  it('survives a nonsense viewport instead of producing NaN positions', () => {
    const layout = touchLayout({ width: Number.NaN, height: -5 });
    for (const button of layout.buttons) {
      expect(Number.isFinite(button.cx)).toBe(true);
      expect(Number.isFinite(button.cy)).toBe(true);
    }
    expect(Number.isFinite(layout.stick.radius)).toBe(true);
  });
});
