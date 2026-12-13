import { describe, expect, it } from 'vitest';

import {
  cameraOffset,
  clampPitch,
  dampFactor,
  resolveCameraDistance,
  sprintFov,
  zoomClamp,
} from './cameraMath';

describe('camera pitch (§13.5)', () => {
  it('clamps to -60..+55 degrees', () => {
    expect(clampPitch(-90, -60, 55)).toBe(-60);
    expect(clampPitch(80, -60, 55)).toBe(55);
    expect(clampPitch(12, -60, 55)).toBe(12);
  });
});

describe('camera offset', () => {
  it('sits behind the player at yaw 0, pitch 0', () => {
    const offset = cameraOffset(0, 0, 4.2);
    expect(offset.x).toBeCloseTo(0, 5);
    expect(offset.y).toBeCloseTo(0, 5);
    expect(offset.z).toBeCloseTo(4.2, 5);
  });

  it('rises with pitch', () => {
    const offset = cameraOffset(0, 90, 4.2);
    expect(offset.y).toBeCloseTo(4.2, 5);
  });
});

describe('camera collision', () => {
  it('keeps the requested distance when nothing is hit', () => {
    expect(resolveCameraDistance(4.2, null, 0.25, 1)).toBe(4.2);
  });

  it('pulls in when a wall is closer, minus the probe radius', () => {
    expect(resolveCameraDistance(4.2, 2, 0.25, 1)).toBeCloseTo(1.75, 5);
  });

  it('never goes below the minimum distance', () => {
    expect(resolveCameraDistance(4.2, 0.1, 0.25, 1)).toBe(1);
  });
});

describe('damping and fov', () => {
  it('is frame-rate independent in aggregate', () => {
    const oneStep = dampFactor(12, 1 / 30);
    let remaining = 1;
    for (let i = 0; i < 30; i++) {
      remaining *= 1 - dampFactor(12, 1 / 30);
    }
    const oneSecond = 1 - remaining;
    expect(oneSecond).toBeCloseTo(1 - Math.exp(-12), 2);
    expect(oneStep).toBeGreaterThan(0);
    expect(oneStep).toBeLessThan(1);
  });

  it('kicks fov only after the sprint delay (§13.5)', () => {
    expect(sprintFov(62, 6, 1.0, 1.5)).toBe(62);
    expect(sprintFov(62, 6, 1.6, 1.5)).toBe(68);
  });

  it('clamps zoom to the spec range', () => {
    expect(zoomClamp(1, 2.8, 6)).toBe(2.8);
    expect(zoomClamp(9, 2.8, 6)).toBe(6);
  });
});
