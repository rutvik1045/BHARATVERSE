// §23.9 — reading returned evidence back. Every test here is about not fooling
// the report: a bad file must be rejected loudly, and a good one must produce the
// same numbers the game printed.
import { describe, expect, it } from 'vitest';

import {
  describeDevice,
  ingestReports,
  parseEvidence,
  renderEvidenceBlock,
  renderEvidenceRow,
} from './ingest';

const diagnostics = {
  kind: 'bharatverse-diagnostics',
  schema: 1,
  appVersion: '0.12.6-rc7',
  buildSha: 'abc1234',
  venue: 'browser · human-run',
  generatedAt: '2026-12-13T14:02:11.000Z',
  device: {
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    handheld: false,
    tier: 'high',
    memoryBudgetMb: 1600,
  },
  transitions: [
    {
      zone: 'Z2_TOWN',
      startedAtMs: 0,
      bundleMs: 900,
      sceneMs: 300,
      totalMs: 1200,
      withinBudget: true,
    },
  ],
  transitionStats: {
    count: 2,
    last: null,
    medianTotalMs: 1300,
    p95TotalMs: 2400,
    slowest: { zone: 'Z3_RIVER', totalMs: 2400 },
    overBudget: 0,
  },
  transitionBudgetMs: 3000,
  resources: [
    { name: 'GameCanvas-abc.js', transferKb: 782.4, durationMs: 240 },
    { name: 'index-abc.js', transferKb: 52.2, durationMs: 90 },
  ],
  benchmark: { medianFps: 58, p95FrameMs: 19.2, frames: 300, tier: 'high', belowFloor: false },
  soak: null,
};

const soak = {
  kind: 'bharatverse-soak',
  schema: 1,
  appVersion: '0.12.6-rc7',
  buildSha: 'abc1234',
  venue: 'browser · human-run',
  startedAt: '2026-12-13T13:00:00.000Z',
  finishedAt: '2026-12-13T13:31:00.000Z',
  targetSec: 1800,
  zone: 'Z2_TOWN',
  tier: 'high',
  handheld: false,
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Firefox/133.0',
  samples: [],
  verdict: {
    outcome: 'pass',
    completed: true,
    durationSec: 1860,
    targetSec: 1800,
    samples: 187,
    heapSamples: 187,
    growthPct: 3.4,
    growthMbPerMin: 0.4,
    reclaims: 9,
    medianFps: 57,
    checks: [],
  },
};

describe('ingesting a returned report (§23.9)', () => {
  it('reads a diagnostics file into the numbers the game printed', () => {
    const result = parseEvidence(diagnostics, 'diag.json');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.row.appVersion).toBe('0.12.6-rc7');
    expect(result.row.takenAt).toBe('2026-12-13T14:02:11.000Z');
    expect(result.row.transition).toEqual({ count: 2, medianMs: 1300, p95Ms: 2400, overBudget: 0 });
    expect(result.row.benchmark).toEqual({ medianFps: 58, p95FrameMs: 19.2, tier: 'high' });
    expect(result.row.soak).toBeNull();
    expect(result.row.fetchedKb).toBe(835); // 782.4 + 52.2, rounded
    expect(result.row.device).toBe('Chrome · Windows · desktop · high tier');
  });

  it('reads a soak file, including the verdict, from the same ingester', () => {
    const result = parseEvidence(soak, 'soak.json');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.row.soak).toEqual({
      outcome: 'pass',
      minutes: 31,
      growthPct: 3.4,
      medianFps: 57,
    });
    expect(result.row.transition).toBeNull();
    expect(result.row.device).toBe('Firefox · macOS · desktop · high tier');
    expect(result.row.takenAt).toBe('2026-12-13T13:31:00.000Z');
  });

  it('rejects anything that is not a Bharatverse report', () => {
    expect(parseEvidence({ hello: 'world' }, 'x.json')).toMatchObject({
      ok: false,
      reason: expect.stringContaining('unknown kind'),
    });
    expect(parseEvidence('a string', 'x.json')).toMatchObject({ ok: false });
    expect(parseEvidence(null, 'x.json')).toMatchObject({ ok: false });
    const wrongBuild = parseEvidence({ ...diagnostics, appVersion: undefined }, 'x.json');
    expect(wrongBuild.ok).toBe(false);
    if (!wrongBuild.ok) expect(wrongBuild.reason).toContain('Bharatverse');
  });

  it('refuses a schema from another version rather than guessing', () => {
    const future = parseEvidence({ ...diagnostics, schema: 2 }, 'x.json');
    expect(future.ok).toBe(false);
    if (!future.ok) {
      expect(future.reason).toContain('schema 2');
      expect(future.reason).toContain('update the ingester');
    }
  });

  it('refuses a file whose numbers are all missing — dashes are not evidence', () => {
    const empty = parseEvidence(
      { ...diagnostics, transitionStats: null, benchmark: null, soak: null },
      'x.json',
    );
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.reason).toContain('no transitions, benchmark or soak');
  });

  it('separates what it accepted from what it did not, without dropping either', () => {
    const outcome = ingestReports([
      { source: 'good.json', json: diagnostics },
      { source: 'bad.json', json: { kind: 'something-else' } },
      { source: 'soak.json', json: soak },
    ]);
    expect(outcome.rows.map((row) => row.source)).toEqual(['good.json', 'soak.json']);
    expect(outcome.rejected).toEqual([
      { source: 'bad.json', reason: expect.stringContaining('unknown kind') },
    ]);
  });
});

describe('evidence table rendering (§23.9)', () => {
  it('writes a row a reader can check against the file', () => {
    const result = parseEvidence(diagnostics, 'diag.json');
    if (!result.ok) throw new Error('fixture should parse');
    const row = renderEvidenceRow(result.row);
    expect(row).toContain('| 2026-12-13 14:02 |');
    expect(row).toContain('0.12.6-rc7 (abc1234)');
    expect(row).toContain('1300 / 2400 ms · 2 loads');
    expect(row).toContain('58 fps · p95 19.2 ms · high');
    expect(row).toContain('835 kB');
    expect(row).toContain('diag.json');
  });

  it('marks the soak verdict and the over-budget loads in the same cells', () => {
    const soakRow = parseEvidence(
      { ...soak, verdict: { ...soak.verdict, outcome: 'fail', growthPct: 41.2 } },
      'soak.json',
    );
    if (!soakRow.ok) throw new Error('fixture should parse');
    expect(renderEvidenceRow(soakRow.row)).toContain('fail · 31 min · heap +41.2% · 57 fps');

    const overBudget = parseEvidence(
      {
        ...diagnostics,
        transitionStats: { ...diagnostics.transitionStats, overBudget: 1, medianTotalMs: 4200 },
      },
      'slow.json',
    );
    if (!overBudget.ok) throw new Error('fixture should parse');
    expect(renderEvidenceRow(overBudget.row)).toContain('1 over 3 s');
  });

  it('emits the header once and keeps rejections visible as comments', () => {
    const block = renderEvidenceBlock(
      ingestReports([
        { source: 'good.json', json: diagnostics },
        { source: 'bad.json', json: {} },
      ]),
    );
    expect(block.split('\n')[0]).toContain('| Taken | Build |');
    expect(block).toContain('good.json');
    expect(block).toContain('<!-- rejected bad.json');
    expect(block).not.toContain('| rejected');

    const continuation = renderEvidenceBlock({ rows: [], rejected: [] }, false);
    expect(continuation).toBe('');
  });

  it('escapes pipes so an odd file name cannot break the table', () => {
    // `describeDevice` never copies the raw UA, so the cell that can carry a
    // pipe is the source name — and a pipe there would split the row in two.
    const result = parseEvidence(diagnostics, 'session|1.json');
    if (!result.ok) throw new Error('fixture should parse');
    const row = renderEvidenceRow(result.row);
    expect(row).toContain('\\|');
    expect(row.split('|').length).toBeGreaterThanOrEqual(9);
  });
});

describe('device description', () => {
  it('names the browser and platform without the noise', () => {
    expect(
      describeDevice(
        'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0.0 Mobile Safari/537.36',
        true,
        'low',
      ),
    ).toBe('Chrome · Android · handheld · low tier');
    expect(
      describeDevice(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2) AppleWebKit/605.1.15 Safari/604.1',
        true,
        'low',
      ),
    ).toBe('Safari · iOS · handheld · low tier');
    expect(describeDevice('', false, 'medium')).toBe(
      'unknown browser · unknown OS · desktop · medium tier',
    );
    expect(
      describeDevice(
        'Mozilla/5.0 (X11; Linux x86_64) Chrome/131 Safari/537.36 Edg/131',
        false,
        'high',
      ),
    ).toBe('Edge · Linux · desktop · high tier');
  });
});
