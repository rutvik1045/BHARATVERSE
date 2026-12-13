// GDD §15.1 / §8.9 — quality tiers as data, not as scattered if-statements. A
// preset sets the knobs it actually owns; the individual settings stay editable
// afterwards, which is what §8.9's table promises.
import type { QualityTier, Settings, ShadowQuality } from '../../store/useSettingsStore';

export type Tier = QualityTier;

export interface QualityProfile {
  tier: Tier;
  /** Multiplier on the canvas DPR cap (§15.1 render scale ranges). */
  renderScale: number;
  shadows: ShadowQuality;
  shadowMapSize: 512 | 1024 | 2048;
  antialias: boolean;
  postFx: boolean;
  /** Multiplier on the fog far distance: shorter draw distance on weaker GPUs. */
  fogScale: number;
  /** Extra Aether point lights allowed per zone (§15.1: ≤ 3 visible). */
  maxPointLights: number;
  /** Scale applied to pooled FX budgets. */
  fxCapScale: number;
  /** Texture anisotropy requested from the loader. */
  anisotropy: number;
}

export const QUALITY_PROFILES: Record<Tier, QualityProfile> = {
  low: {
    tier: 'low',
    renderScale: 0.6,
    shadows: 'off',
    shadowMapSize: 512,
    antialias: false,
    postFx: false,
    fogScale: 0.7,
    maxPointLights: 0,
    fxCapScale: 0.5,
    anisotropy: 2,
  },
  medium: {
    tier: 'medium',
    renderScale: 0.9,
    shadows: 'low',
    shadowMapSize: 1024,
    antialias: true,
    postFx: true,
    fogScale: 1,
    maxPointLights: 2,
    fxCapScale: 1,
    anisotropy: 4,
  },
  high: {
    tier: 'high',
    renderScale: 1,
    shadows: 'high',
    shadowMapSize: 2048,
    antialias: true,
    postFx: true,
    fogScale: 1.25,
    maxPointLights: 3,
    fxCapScale: 1,
    anisotropy: 8,
  },
};

export function profileFor(tier: Tier): QualityProfile {
  return QUALITY_PROFILES[tier];
}

/** Resolved tier for the current settings (`auto` uses the benchmarked tier). */
export function tierFromSettings(settings: Pick<Settings, 'quality' | 'autoTier'>): Tier {
  if (settings.quality === 'auto') return settings.autoTier;
  return settings.quality;
}

export function activeProfile(settings: Pick<Settings, 'quality' | 'autoTier'>): QualityProfile {
  return profileFor(tierFromSettings(settings));
}

/** The knobs a preset writes when the player picks it (§8.9 Display table). */
export function presetPatch(
  tier: Tier,
): Pick<Settings, 'quality' | 'renderScale' | 'shadows' | 'antialias' | 'postFx'> {
  const profile = QUALITY_PROFILES[tier];
  return {
    quality: tier,
    renderScale: profile.renderScale,
    shadows: profile.shadows,
    antialias: profile.antialias,
    postFx: profile.postFx,
  };
}

export interface BenchmarkSummary {
  tier: Tier;
  frames: number;
  medianFps: number;
  p95FrameMs: number;
  /** True when the machine cannot hold the §15.1 30 fps floor. */
  belowFloor: boolean;
}

/**
 * §15.1 / §8.9 "Auto" — tier from measured frame times. High needs a 60 fps
 * median with a p95 frame under 20 ms; medium needs the 30 fps floor; anything
 * worse (or too few samples) lands on low rather than guessing upward.
 */
export function suggestTier(frameDeltasMs: number[]): BenchmarkSummary {
  const usable = frameDeltasMs.filter((dt) => Number.isFinite(dt) && dt > 0 && dt < 1000);
  if (usable.length < 30) {
    return { tier: 'low', frames: usable.length, medianFps: 0, p95FrameMs: 0, belowFloor: true };
  }
  const sorted = [...usable].sort((a, b) => a - b);
  const medianFrame = sorted[Math.floor(sorted.length / 2)];
  const p95Frame = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  const medianFps = 1000 / medianFrame;
  const belowFloor = medianFps < 28;

  let tier: Tier = 'low';
  if (medianFps >= 55 && p95Frame <= 20) tier = 'high';
  else if (medianFps >= 30 && p95Frame <= 34) tier = 'medium';

  return {
    tier,
    frames: usable.length,
    medianFps: Math.round(medianFps * 10) / 10,
    p95FrameMs: Math.round(p95Frame * 10) / 10,
    belowFloor,
  };
}
