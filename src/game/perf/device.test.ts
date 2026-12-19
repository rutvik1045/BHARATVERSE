// §15.1 (Android column) / §17 11.2 — device rules, tested on snapshots.
import { describe, expect, it } from 'vitest';

import {
  MOBILE_LIMITS,
  PC_LIMITS,
  backingScale,
  isHandheld,
  profileForDevice,
  type DeviceSnapshot,
} from './device';

const pc: DeviceSnapshot = {
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131',
  maxTouchPoints: 0,
  coarsePointer: false,
  devicePixelRatio: 1,
};

const android: DeviceSnapshot = {
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/131 Mobile',
  maxTouchPoints: 5,
  coarsePointer: true,
  deviceMemoryGb: 4,
  devicePixelRatio: 2.6,
};

const ipadDesktopUA: DeviceSnapshot = {
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15',
  maxTouchPoints: 2,
  coarsePointer: true,
  devicePixelRatio: 2,
};

describe('device detection (§15.1 Android)', () => {
  it('treats a mobile UA as handheld and a desktop as not', () => {
    expect(isHandheld(android)).toBe(true);
    expect(isHandheld(pc)).toBe(false);
  });

  it('recognises an iPad reporting a desktop UA from touch points alone', () => {
    expect(isHandheld(ipadDesktopUA)).toBe(true);
  });

  it('does not call a touchscreen laptop a handheld', () => {
    expect(isHandheld({ ...pc, maxTouchPoints: 10, coarsePointer: false })).toBe(false);
  });

  it('caps DPR at 1.5 and render scale at 0.7 on handhelds', () => {
    const profile = profileForDevice(android);
    expect(profile.dprCap).toBe(MOBILE_LIMITS.dprCap);
    expect(profile.renderScaleRange).toEqual(MOBILE_LIMITS.renderScale);
    expect(profile.memoryBudgetMb).toBe(700);
    expect(profile.suggestedTier).toBe('low');
  });

  it('keeps desktop at DPR 2, scale 1.0 and the 1.6 GB budget', () => {
    const profile = profileForDevice(pc);
    expect(profile.dprCap).toBe(PC_LIMITS.dprCap);
    expect(profile.renderScaleRange).toEqual(PC_LIMITS.renderScale);
    expect(profile.memoryBudgetMb).toBe(1600);
    expect(profile.suggestedTier).toBe('medium');
  });

  it('never lets a 3× phone render at 3×', () => {
    const profile = profileForDevice(android);
    expect(backingScale(android.devicePixelRatio, 0.7, profile.dprCap)).toBeCloseTo(1.05, 5);
    // Desktop at 1× and full scale stays 1×.
    expect(backingScale(1, 1, profileForDevice(pc).dprCap)).toBeCloseTo(1, 5);
    // A fractional scale cannot push the backing store below half resolution.
    expect(backingScale(0.5, 0.5, profileForDevice(pc).dprCap)).toBe(0.5);
  });

  it('survives missing or nonsense values', () => {
    const odd = profileForDevice({
      userAgent: '',
      maxTouchPoints: 0,
      coarsePointer: false,
      devicePixelRatio: Number.NaN,
    });
    expect(odd.handheld).toBe(false);
    // Nonsense falls back to 1× rather than producing a NaN framebuffer.
    expect(backingScale(Number.NaN, Number.NaN, odd.dprCap)).toBe(1);
  });
});
