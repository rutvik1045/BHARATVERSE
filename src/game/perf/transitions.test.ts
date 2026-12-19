// §13.6 / §15.2 — the zone-transition timer, checked against a fake clock.
// This is the instrument BUG-004 needed: the app times its own transition, so
// the number no longer depends on someone watching DevTools.
import { beforeEach, describe, expect, it } from 'vitest';

import {
  TRANSITION_BUDGET_MS,
  TRANSITION_RING,
  beginTransition,
  describeTransitions,
  markBundlesReady,
  markSceneReady,
  pendingTransition,
  resetTransitions,
  transitionStats,
  transitions,
} from './transitions';

function run(zone: string, bundleMs: number, sceneMs: number, at = 0): void {
  beginTransition(zone, at);
  markBundlesReady(at + bundleMs);
  markSceneReady(at + bundleMs + sceneMs);
}

describe('zone transition timing (§13.6)', () => {
  beforeEach(resetTransitions);

  it('splits one transition into bundle time and scene time', () => {
    run('Z2_TOWN', 700, 450);
    const [record] = transitions();
    expect(record.zone).toBe('Z2_TOWN');
    expect(record.bundleMs).toBe(700);
    expect(record.sceneMs).toBe(450);
    expect(record.totalMs).toBe(1150);
    expect(record.withinBudget).toBe(true);
  });

  it('sticks to the real marks even if they arrive out of order or twice', () => {
    beginTransition('Z1_GATE', 100);
    markSceneReady(150); // no bundles yet: ignored, not scored as a 50 ms load
    markBundlesReady(400);
    markBundlesReady(900); // second call ignored
    markSceneReady(1000);
    markSceneReady(2000); // already closed
    const [record] = transitions();
    expect(record.bundleMs).toBe(300);
    expect(record.sceneMs).toBe(600);
    expect(record.totalMs).toBe(900);
  });

  it('keeps only the newest transitions and reports the closed ones', () => {
    for (let i = 0; i < TRANSITION_RING + 3; i++) run(`Z${i}`, 100, 100, i * 10_000);
    expect(transitions()).toHaveLength(TRANSITION_RING);
    expect(transitionStats().count).toBe(TRANSITION_RING);
  });

  it('computes median, p95, slowest and over-budget counts from closed records only', () => {
    run('A', 400, 100); // 500
    run('B', 800, 200); // 1000
    run('C', 2500, 900); // 3400 — over budget
    beginTransition('D', 100_000); // never finishes: must not be counted

    const stats = transitionStats();
    expect(stats.count).toBe(3);
    expect(stats.medianTotalMs).toBe(1000);
    expect(stats.p95TotalMs).toBe(3400);
    expect(stats.slowest).toEqual({ zone: 'C', totalMs: 3400 });
    expect(stats.overBudget).toBe(1);
    expect(stats.last?.zone).toBe('C');
  });

  it('never reports a transition as on time when the scene has not drawn', () => {
    beginTransition('Z3_RIVER', 0);
    markBundlesReady(2000);
    expect(transitions()).toHaveLength(0);
    expect(transitionStats().count).toBe(0);
    expect(pendingTransition()).toEqual({ zone: 'Z3_RIVER', startedAtMs: 0 });
    expect(describeTransitions()).toBeNull();
  });

  it('describes the same numbers the stats carry', () => {
    run('Z2_TOWN', 1600, 500);
    run('Z1_GATE', 900, 300);
    const line = describeTransitions();
    expect(line).toContain('last 1.2 s');
    expect(line).toContain('median 1.6 s');
    expect(line).toContain('2 loads');
    expect(line).toContain('in budget');
    expect(TRANSITION_BUDGET_MS).toBe(3000);
  });

  it('drops an unfinished transition when a new one begins (no half-records)', () => {
    beginTransition('Z1_GATE', 0);
    markBundlesReady(500);
    beginTransition('Z2_TOWN', 600);
    markBundlesReady(1000);
    markSceneReady(1100);
    const [record] = transitions();
    expect(record.zone).toBe('Z2_TOWN');
    expect(record.bundleMs).toBe(400);
    expect(transitions()).toHaveLength(1);
  });
});
