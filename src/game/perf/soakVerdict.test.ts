// §19.8 — the thirty-minute soak judged as a pass/fail, not as a glance.
// All of this is pure: series in, verdict out, no clock and no browser.
import { describe, expect, it } from 'vitest';

import {
  HEAP_GROWTH_LIMIT_PCT,
  SOAK_FPS_FLOOR,
  SOAK_TARGET_SEC,
  describeVerdict,
  judgeSoak,
  median,
  type SoakSample,
} from './soakVerdict';

/** 30 minutes at one sample per 10 s, the cadence the harness records. */
function series(
  heap: (t: number) => number,
  fps: number | null = 58,
  durationSec = SOAK_TARGET_SEC,
): SoakSample[] {
  const samples: SoakSample[] = [];
  for (let t = 0; t <= durationSec; t += 10) samples.push({ atSec: t, heapMb: heap(t), fps });
  return samples;
}

describe('judging a soak session (§19.8)', () => {
  it('passes a flat half-hour with real collections in it', () => {
    // Sawtooth: allocates ~4 MB a minute, collects it back. A healthy session.
    const verdict = judgeSoak(series((t) => 120 + (t % 60) * 0.06));
    expect(verdict.outcome).toBe('pass');
    expect(verdict.completed).toBe(true);
    expect(verdict.durationSec).toBe(1800);
    expect(verdict.samples).toBe(181);
    expect(verdict.checks.map((check) => check.state)).toEqual(['pass', 'pass', 'pass', 'pass']);
    expect(verdict.growthPct).toBeLessThan(HEAP_GROWTH_LIMIT_PCT);
    expect(verdict.reclaims).toBeGreaterThan(0);
  });

  it('fails the 15% cap even when the session is otherwise healthy', () => {
    const verdict = judgeSoak(series((t) => 110 + (t % 60) * 0.4 + t * 0.02));
    expect(verdict.outcome).toBe('fail');
    const growth = verdict.checks.find((check) => check.id === 'heap-growth');
    expect(growth?.state).toBe('fail');
    // It still collected memory (the sawtooth), so the failure is the size, not the pattern.
    expect(verdict.reclaims).toBeGreaterThan(0);
  });

  it('fails a heap that only ever climbs, even under the percentage cap', () => {
    const climbing = series((t) => 200 + t * 0.01); // +18 MB ≈ +9%, never a drop
    const verdict = judgeSoak(climbing);
    expect(verdict.growthPct).toBeLessThan(HEAP_GROWTH_LIMIT_PCT);
    expect(verdict.reclaims).toBe(0);
    expect(verdict.checks.find((check) => check.id === 'heap-reclaim')?.state).toBe('fail');
    expect(verdict.outcome).toBe('fail');
  });

  it('refuses to call a short session a pass', () => {
    const verdict = judgeSoak(series((t) => 120 + (t % 60) * 0.02, 60, 600));
    expect(verdict.outcome).toBe('incomplete');
    expect(verdict.completed).toBe(false);
    expect(verdict.checks.find((check) => check.id === 'duration')?.detail).toContain('short');
  });

  it('fails the frame-rate floor and skips it when fps was never recorded', () => {
    const slow = judgeSoak(series((t) => 120 + (t % 60) * 0.02, 22));
    expect(slow.checks.find((check) => check.id === 'fps-floor')?.state).toBe('fail');
    expect(slow.outcome).toBe('fail');
    expect(SOAK_FPS_FLOOR).toBe(27);

    const unmeasured = judgeSoak(series((t) => 120 + (t % 60) * 0.02, null));
    expect(unmeasured.checks.find((check) => check.id === 'fps-floor')?.state).toBe('skip');
    expect(unmeasured.medianFps).toBeNull();
    expect(unmeasured.outcome).toBe('pass');
  });

  it('says nothing rather than something when there is no session', () => {
    expect(judgeSoak([]).outcome).toBe('incomplete');
    const single = judgeSoak([{ atSec: 0, heapMb: 100, fps: 60 }]);
    expect(single.outcome).toBe('incomplete');
    expect(single.checks).toHaveLength(1);
    expect(single.checks[0].state).toBe('fail');
  });

  it('ignores impossible samples instead of scoring them', () => {
    const verdict = judgeSoak([
      { atSec: 0, heapMb: 100, fps: 60 },
      { atSec: 10, heapMb: Number.NaN, fps: 60 },
      { atSec: 20, heapMb: -5, fps: 60 },
      { atSec: 30, heapMb: 101, fps: 60 },
    ]);
    // Timestamps survive; the two impossible heap readings are not scored as heap.
    expect(verdict.samples).toBe(4);
    expect(verdict.heapSamples).toBe(2);
    expect(verdict.durationSec).toBe(30);
    expect(verdict.checks.find((check) => check.id === 'heap-growth')?.detail).toContain(
      '100 → 101 MB',
    );
  });

  it('reports the same numbers it judges', () => {
    const verdict = judgeSoak(series((t) => 120 + (t % 60) * 0.02));
    const line = describeVerdict(verdict);
    expect(line.startsWith('PASS')).toBe(true);
    expect(line).toContain('30 min');
    expect(line).toContain('median 58 fps');
    expect(describeVerdict(judgeSoak(series((t) => 120 + t * 0.5))).startsWith('FAIL')).toBe(true);
    expect(describeVerdict(judgeSoak(series(() => 120, 58, 300))).startsWith('INCOMPLETE')).toBe(
      true,
    );
  });
});

describe('median helper', () => {
  it('handles odd, even and empty input', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});
