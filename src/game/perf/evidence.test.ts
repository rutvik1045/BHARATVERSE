// §19.8 / §23.9 — the diagnostics bundle a tester sends back. Pure assembly,
// plus the resource filter that decides which numbers are worth shipping.
import { describe, expect, it } from 'vitest';

import { buildDiagnostics, collectResources, diagnosticsFileName } from './evidence';
import type { DiagnosticsInput } from './evidence';
import type { SoakRunReport } from './soakRuntime';
import type { TransitionStats, ZoneTransition } from './transitions';

const transition: ZoneTransition = {
  zone: 'Z2_TOWN',
  startedAtMs: 0,
  bundleMs: 900,
  sceneMs: 300,
  totalMs: 1200,
  withinBudget: true,
};

const stats: TransitionStats = {
  count: 1,
  last: transition,
  medianTotalMs: 1200,
  p95TotalMs: 1200,
  slowest: { zone: 'Z2_TOWN', totalMs: 1200 },
  overBudget: 0,
};

function base(overrides: Partial<DiagnosticsInput> = {}): DiagnosticsInput {
  return {
    userAgent: 'test-agent',
    handheld: false,
    tier: 'high',
    memoryBudgetMb: 1600,
    transitions: [transition],
    transitionStats: stats,
    resources: [{ name: 'GameCanvas-abc.js', transferKb: 782.4, durationMs: 240 }],
    benchmark: { medianFps: 58, p95FrameMs: 19.2, frames: 300, tier: 'high', belowFloor: false },
    soak: null,
    generatedAt: '2026-12-13T11:00:00.000Z',
    appVersion: '0.12.5-rc6',
    buildSha: 'abc1234',
    ...overrides,
  };
}

function fakeSoak(): SoakRunReport {
  return {
    kind: 'bharatverse-soak',
    schema: 1,
    appVersion: '0.12.5-rc6',
    buildSha: 'abc1234',
    venue: 'browser · human-run',
    startedAt: '2026-12-13T10:00:00.000Z',
    finishedAt: '2026-12-13T10:30:00.000Z',
    targetSec: 1800,
    zone: 'Z2_TOWN',
    tier: 'high',
    handheld: false,
    userAgent: 'test-agent',
    samples: [],
    verdict: {
      outcome: 'pass',
      completed: true,
      durationSec: 1800,
      targetSec: 1800,
      samples: 181,
      heapSamples: 181,
      growthPct: 2.1,
      growthMbPerMin: 0.3,
      reclaims: 12,
      medianFps: 58,
      checks: [],
    },
  };
}

describe('diagnostics bundle (§19.8 / §23.9)', () => {
  it('states where it came from and carries every number the form asks for', () => {
    const report = buildDiagnostics(base());
    expect(report.kind).toBe('bharatverse-diagnostics');
    expect(report.schema).toBe(1);
    expect(report.venue).toBe('browser · human-run');
    expect(report.appVersion).toBe('0.12.5-rc6');
    expect(report.device).toEqual({
      userAgent: 'test-agent',
      handheld: false,
      tier: 'high',
      memoryBudgetMb: 1600,
    });
    expect(report.transitions).toEqual([transition]);
    expect(report.transitionStats.medianTotalMs).toBe(1200);
    expect(report.transitionBudgetMs).toBe(3000);
    expect(report.benchmark?.medianFps).toBe(58);
    expect(report.resources).toHaveLength(1);
  });

  it('embeds a soak verdict when one exists and says nothing when it does not', () => {
    expect(buildDiagnostics(base()).soak).toBeNull();
    const withSoak = buildDiagnostics(base({ soak: fakeSoak() }));
    expect(withSoak.soak?.verdict.outcome).toBe('pass');
    expect(withSoak.soak?.targetSec).toBe(1800);
  });

  it('survives a tab with no benchmark and no transitions yet', () => {
    const report = buildDiagnostics(
      base({
        benchmark: null,
        transitions: [],
        transitionStats: {
          count: 0,
          last: null,
          medianTotalMs: null,
          p95TotalMs: null,
          slowest: null,
          overBudget: 0,
        },
        resources: [],
      }),
    );
    expect(report.benchmark).toBeNull();
    expect(report.transitions).toEqual([]);
    expect(report.transitionStats.count).toBe(0);
    expect(report.resources).toEqual([]);
  });

  it('names the file after the build and the moment it was taken', () => {
    expect(diagnosticsFileName(buildDiagnostics(base()))).toBe(
      'bharatverse-diagnostics-0.12.5-rc6-2026-12-13T11-00-00.json',
    );
  });
});

describe('resource timings worth shipping', () => {
  const entry = (name: string, duration: number, transferSize = 1024): PerformanceEntry =>
    ({
      name,
      entryType: 'resource',
      startTime: 0,
      duration,
      transferSize,
      toJSON: () => ({}),
    }) as unknown as PerformanceEntry;

  it('keeps hashed JS and CSS, drops images, fonts and cache-busted duplicates', () => {
    const list = collectResources([
      entry('https://game.test/assets/index-abc.js', 120, 52_000),
      entry('https://game.test/assets/index-abc.css?v=2', 40, 8_000),
      entry('https://game.test/assets/logo.svg', 10),
      entry('https://game.test/assets/icons/app-192.png', 10),
    ]);
    expect(list.map((row) => row.name)).toEqual(['index-abc.js', 'index-abc.css']);
    expect(list[0].transferKb).toBe(50.8);
    expect(list[0].durationMs).toBe(120);
  });

  it('sorts the slowest fetch first, because that is the one that hurt', () => {
    const list = collectResources([
      entry('/assets/a.js', 30),
      entry('/assets/b.js', 900),
      entry('/assets/c.css', 300),
    ]);
    expect(list.map((row) => row.name)).toEqual(['b.js', 'c.css', 'a.js']);
  });

  it('reports zero bytes rather than NaN when the browser hides transfer size', () => {
    // Cross-origin or cached-without-timing resources come back without the field.
    const hidden = {
      name: '/assets/a.js',
      entryType: 'resource',
      startTime: 0,
      duration: 30,
      toJSON: () => ({}),
    } as unknown as PerformanceEntry;
    const list = collectResources([hidden]);
    expect(list[0].transferKb).toBe(0);
    expect(Number.isFinite(list[0].transferKb)).toBe(true);
  });
});
