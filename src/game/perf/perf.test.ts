// §15.1/§15.2 quality tiers, the Auto benchmark, instancing budgets and soak
// evidence — the parts of Phase 10 that can be proved without a GPU.
import { beforeEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';

import { DEFAULT_SETTINGS, clampSettings, useSettingsStore } from '../../store/useSettingsStore';
import { zoneById } from '../../utils/contentSchema';
import {
  QUALITY_PROFILES,
  activeProfile,
  presetPatch,
  profileFor,
  suggestTier,
  tierFromSettings,
} from './quality';
import { FrameBenchmark, describeBenchmark } from './benchmark';
import { adoptBenchmarkTier, applyQualityPreset } from './applyPreset';
import { groupPropsByMaterial, instanceBudget, matrixFor } from '../world/instancing';
import { SoakTracker } from './soak';
import { fxCaps, setFxCapScale } from '../combat/fx';

describe('quality profiles (§15.1)', () => {
  it('scales render scale, shadows, lights and FX monotonically', () => {
    const low = profileFor('low');
    const medium = profileFor('medium');
    const high = profileFor('high');
    expect(low.renderScale).toBeLessThan(medium.renderScale);
    expect(medium.renderScale).toBeLessThanOrEqual(high.renderScale);
    expect(low.shadows).toBe('off');
    expect(medium.shadows).toBe('low');
    expect(high.shadows).toBe('high');
    expect(low.antialias).toBe(false);
    expect(high.antialias).toBe(true);
    expect(low.postFx).toBe(false);
    expect(high.postFx).toBe(true);
    expect(low.maxPointLights).toBe(0);
    expect(high.maxPointLights).toBeLessThanOrEqual(3);
    expect(low.fxCapScale).toBeLessThan(high.fxCapScale);
  });

  it('writes only the knobs a preset owns', () => {
    const patch = presetPatch('low');
    expect(patch).toEqual({
      quality: 'low',
      renderScale: 0.6,
      shadows: 'off',
      antialias: false,
      postFx: false,
    });
    expect('sensitivity' in patch).toBe(false);
  });

  it('resolves auto through the benchmarked tier', () => {
    expect(tierFromSettings({ quality: 'auto', autoTier: 'high' })).toBe('high');
    expect(tierFromSettings({ quality: 'low', autoTier: 'high' })).toBe('low');
    expect(activeProfile({ quality: 'auto', autoTier: 'low' }).tier).toBe('low');
  });

  it('keeps every profile inside the settings clamps', () => {
    for (const tier of ['low', 'medium', 'high'] as const) {
      const clamped = clampSettings({ ...DEFAULT_SETTINGS, ...presetPatch(tier) });
      expect(clamped.renderScale).toBe(QUALITY_PROFILES[tier].renderScale);
      expect(clamped.quality).toBe(tier);
    }
  });
});

describe('preset application', () => {
  beforeEach(() => {
    useSettingsStore.setState(DEFAULT_SETTINGS);
  });

  it('applies a preset and keeps the resolved tier', () => {
    applyQualityPreset('high');
    const state = useSettingsStore.getState();
    expect(state.quality).toBe('high');
    expect(state.renderScale).toBe(1);
    expect(state.shadows).toBe('high');
    expect(state.antialias).toBe(true);
  });

  it('adopts a benchmark tier as auto without losing the choice', () => {
    applyQualityPreset('high');
    adoptBenchmarkTier('medium');
    const state = useSettingsStore.getState();
    expect(state.quality).toBe('auto');
    expect(state.autoTier).toBe('medium');
    expect(state.renderScale).toBe(0.9);
    expect(state.shadows).toBe('low');
  });

  it('auto with no measurement falls back to the stored tier', () => {
    useSettingsStore.setState({ ...DEFAULT_SETTINGS, autoTier: 'low' });
    applyQualityPreset('auto');
    expect(useSettingsStore.getState().quality).toBe('auto');
    expect(useSettingsStore.getState().renderScale).toBe(0.6);
  });
});

describe('benchmark (§8.9 Auto)', () => {
  const frames = (fps: number, count: number, jitter = 0): number[] =>
    Array.from({ length: count }, (_, i) => 1000 / fps + (i % 3 === 0 ? jitter : 0));

  it('recommends high only for a 60 fps median with a tight p95', () => {
    const summary = suggestTier(frames(60, 120));
    expect(summary.tier).toBe('high');
    expect(summary.medianFps).toBeCloseTo(60, 0);
    // A stable 60 fps median with occasional 45 ms spikes cannot be high.
    expect(suggestTier(frames(60, 120, 30)).tier).not.toBe('high');
  });

  it('recommends medium at the 30 fps floor and low below it', () => {
    expect(suggestTier(frames(40, 120)).tier).toBe('medium');
    const low = suggestTier(frames(22, 120));
    expect(low.tier).toBe('low');
    expect(low.belowFloor).toBe(true);
  });

  it('refuses to guess from too few samples', () => {
    const summary = suggestTier(frames(60, 10));
    expect(summary.tier).toBe('low');
    expect(summary.frames).toBe(10);
    expect(describeBenchmark(summary)).toContain('Suggested preset: Low');
    expect(describeBenchmark(suggestTier([]))).toContain('No frames were sampled');
  });

  it('ignores warm-up frames and stops at the window', () => {
    const benchmark = new FrameBenchmark(1);
    benchmark.add(250); // warm-up window, ignored
    expect(benchmark.progress()).toBeCloseTo(0.25, 2);
    for (let i = 0; i < 50; i += 1) benchmark.add(16.7);
    expect(benchmark.running()).toBe(false);
    expect(benchmark.result()?.frames).toBeGreaterThan(30);
    expect(benchmark.progress()).toBe(1);
    // Further frames after completion cannot change the result.
    const result = benchmark.result();
    benchmark.add(500);
    expect(benchmark.result()).toBe(result);
  });

  it('describes the numbers it actually used', () => {
    const text = describeBenchmark(suggestTier(frames(58, 120)));
    expect(text).toContain('Suggested preset: High');
    expect(text).toContain('Median');
    expect(text).toContain('95th-percentile');
  });
});

describe('instancing (§15.1 draw calls)', () => {
  it('groups zone props by material', () => {
    const gate = zoneById('Z1_GATE');
    const groups = groupPropsByMaterial(gate);
    expect(groups.length).toBe(new Set(gate.props.map((prop) => prop.material)).size);
    expect(groups.reduce((sum, group) => sum + group.props.length, 0)).toBe(gate.props.length);
    expect(groups.length).toBeLessThan(gate.props.length);
  });

  it('composes translation, scale and YXZ rotation', () => {
    const matrix = matrixFor({
      id: 'probe',
      position: [3, 2, -4],
      rotation: [0, Math.PI / 2, 0],
      scale: [2, 1, 6],
    });
    const centre = new Vector3(0, 0, 0).applyMatrix4(matrix);
    expect(centre.x).toBeCloseTo(3, 5);
    expect(centre.y).toBeCloseTo(2, 5);
    expect(centre.z).toBeCloseTo(-4, 5);

    // A 90° yaw swaps the X and Z extents: local +X lands on world −Z.
    const xEdge = new Vector3(1, 0, 0).applyMatrix4(matrix);
    expect(xEdge.x).toBeCloseTo(3, 5);
    expect(xEdge.z).toBeCloseTo(-4 - 2, 5);
    const zEdge = new Vector3(0, 0, 1).applyMatrix4(matrix);
    expect(zEdge.x).toBeCloseTo(3 + 6, 5);
  });

  it('keeps every shipped zone inside the PC budget', () => {
    for (const id of ['Z1_GATE', 'Z2_TOWN', 'Z3_RIVER', 'Z_COMBAT_ARENA', 'Z_TEST_RANGE']) {
      const budget = instanceBudget(zoneById(id));
      expect(budget.drawCalls).toBeLessThanOrEqual(150);
      expect(budget.materials).toBeLessThanOrEqual(120);
      expect(budget.triangles).toBeLessThanOrEqual(800_000);
      expect(budget.drawCalls).toBeLessThan(budget.props);
    }
  });

  it('scales the FX pool caps with the quality tier', () => {
    setFxCapScale(1);
    expect(fxCaps()).toEqual({ sparks: 12, numbers: 10 });
    setFxCapScale(0.5);
    expect(fxCaps()).toEqual({ sparks: 6, numbers: 5 });
    setFxCapScale(0);
    expect(fxCaps().sparks).toBeGreaterThanOrEqual(2);
    setFxCapScale(1);
  });
});

describe('soak tracker (§15.3)', () => {
  it('reports flat memory as stable after five minutes', () => {
    const tracker = new SoakTracker();
    for (let t = 0; t <= 600; t += 30) tracker.add(t, 120 + (t % 60 === 0 ? 0.5 : 0));
    const summary = tracker.summary();
    expect(summary.stable).toBe(true);
    expect(summary.spanSec).toBe(600);
    expect(summary.growthMbPerMin).toBeLessThan(2);
  });

  it('flags a leak as unstable and bounds its sample ring', () => {
    const tracker = new SoakTracker(10);
    for (let t = 0; t <= 600; t += 30) tracker.add(t, 100 + t * 0.05);
    const summary = tracker.summary();
    expect(summary.stable).toBe(false);
    expect(summary.growthMbPerMin).toBeGreaterThan(2);
    expect(tracker.count).toBe(10);
  });

  it('keeps the true first sample as its baseline after the ring shifts', () => {
    // 30 min at 10 s is 181 points; a ring of 20 must not measure growth from
    // its second point (that is the difference between 15% and 14.2%).
    const tracker = new SoakTracker(20);
    for (let t = 0; t <= 1800; t += 10) tracker.add(t, 100 + t * 0.01);
    expect(tracker.count).toBe(20);
    expect(tracker.baseline()).toEqual({ atSec: 0, heapMb: 100 });
    const summary = tracker.summary();
    expect(summary.firstMb).toBe(100);
    expect(summary.spanSec).toBe(1800);
    expect(tracker.series()).toHaveLength(20);
    expect(tracker.series().at(-1)?.atSec).toBe(1800);
  });

  it('drops its baseline when reset, so a second session is not judged on the first', () => {
    const tracker = new SoakTracker();
    tracker.add(0, 150);
    tracker.reset();
    expect(tracker.baseline()).toBeNull();
    expect(tracker.series()).toEqual([]);
  });

  it('ignores non-monotonic and nonsensical samples', () => {
    const tracker = new SoakTracker();
    tracker.add(10, 100);
    tracker.add(5, 200);
    tracker.add(20, Number.NaN);
    tracker.add(20, -3);
    expect(tracker.count).toBe(1);
    expect(tracker.summary().stable).toBe(false);
  });
});
