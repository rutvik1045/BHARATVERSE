import { describe, expect, it } from 'vitest';

import {
  distance2,
  facingFromYaw,
  hasLineOfSight,
  hearingRadius,
  inSightCone,
  insideRadius,
  normalize2,
  yawFromFacing,
  type AITuning,
} from './perception';

const ai: AITuning = {
  sightAngleDeg: 100,
  sightRange: 14,
  hearingSprint: 8,
  hearingCombat: 12,
  hearingInteract: 4,
  groupAlertRadius: 15,
};

describe('sight cone (§7.4)', () => {
  it('sees straight ahead inside range', () => {
    expect(inSightCone(0, 0, 0, -1, 0, -8, 14, 100)).toBe(true);
  });

  it('rejects behind the facing direction', () => {
    expect(inSightCone(0, 0, 0, -1, 0, 8, 14, 100)).toBe(false);
  });

  it('honours the half-angle edge (50° each side of a 100° cone)', () => {
    // 49° off-centre is inside, 51° is outside.
    const inside = { x: Math.sin((49 * Math.PI) / 180) * 6, z: -Math.cos((49 * Math.PI) / 180) * 6 };
    const outside = { x: Math.sin((51 * Math.PI) / 180) * 6, z: -Math.cos((51 * Math.PI) / 180) * 6 };
    expect(inSightCone(0, 0, 0, -1, inside.x, inside.z, 14, 100)).toBe(true);
    expect(inSightCone(0, 0, 0, -1, outside.x, outside.z, 14, 100)).toBe(false);
  });

  it('rejects anything beyond the sight range', () => {
    expect(inSightCone(0, 0, 0, -1, 0, -14.5, 14, 100)).toBe(false);
    expect(inSightCone(0, 0, 0, -1, 0, -13.9, 14, 100)).toBe(true);
  });

  it('treats a target standing on the observer as seen', () => {
    expect(inSightCone(3, 3, 0, -1, 3, 3, 14, 100)).toBe(true);
  });
});

describe('hearing (§7.4)', () => {
  it('maps each noise to its radius', () => {
    expect(hearingRadius('sprint', ai)).toBe(8);
    expect(hearingRadius('combat', ai)).toBe(12);
    expect(hearingRadius('interact', ai)).toBe(4);
  });

  it('uses a closed radius test', () => {
    expect(insideRadius(0, 0, 14.99, 0, 15)).toBe(true);
    expect(insideRadius(0, 0, 15.01, 0, 15)).toBe(false);
  });
});

describe('line of sight', () => {
  it('is blocked when geometry is closer than the target', () => {
    expect(hasLineOfSight(3, 10)).toBe(false);
    expect(hasLineOfSight(null, 10)).toBe(true);
    expect(hasLineOfSight(9.9, 10)).toBe(true);
  });
});

describe('vector helpers', () => {
  it('normalises and survives zero length', () => {
    const north = normalize2(0, -5);
    expect(north.x).toBeCloseTo(0, 6);
    expect(north.z).toBeCloseTo(-1, 6);
    expect(normalize2(0, 0)).toEqual({ x: 0, z: 0 });
  });

  it('round-trips yaw ↔ facing with the game convention', () => {
    const facing = facingFromYaw(Math.PI);
    expect(facing.x).toBeCloseTo(0, 6);
    expect(facing.z).toBeCloseTo(1, 6);
    expect(yawFromFacing(facing.x, facing.z)).toBeCloseTo(Math.PI, 6);
  });

  it('measures planar distance', () => {
    expect(distance2(0, 0, 3, 4)).toBeCloseTo(5, 6);
  });
});
