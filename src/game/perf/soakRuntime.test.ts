// §19.8 — the harness around the soak. Everything here is the part that can be
// tested without sitting in front of the game: query parsing, report shape and
// the file name a tester will be asked to send back.
import { describe, expect, it } from 'vitest';

import {
  SOAK_MAX_MINUTES,
  SOAK_SAMPLE_MS,
  createSoakReport,
  parseSoakMinutes,
  soakFileName,
} from './soakRuntime';
import { SOAK_TARGET_MIN, SOAK_TARGET_SEC, judgeSoak, type SoakSample } from './soakVerdict';

function flatSeries(durationSec = SOAK_TARGET_SEC): SoakSample[] {
  const samples: SoakSample[] = [];
  for (let t = 0; t <= durationSec; t += 10)
    samples.push({ atSec: t, heapMb: 120 + (t % 60) * 0.04, fps: 60 });
  return samples;
}

describe('soak session parameters (§19.8)', () => {
  it('defaults to thirty minutes and clamps anything a tester types', () => {
    expect(parseSoakMinutes('')).toBe(SOAK_TARGET_MIN);
    expect(parseSoakMinutes('?soak=1')).toBe(SOAK_TARGET_MIN);
    expect(parseSoakMinutes('?soak=1&minutes=5')).toBe(5);
    expect(parseSoakMinutes('?minutes=0')).toBe(SOAK_TARGET_MIN);
    expect(parseSoakMinutes('?minutes=-4')).toBe(SOAK_TARGET_MIN);
    expect(parseSoakMinutes('?minutes=abc')).toBe(SOAK_TARGET_MIN);
    expect(parseSoakMinutes('?minutes=9999')).toBe(SOAK_MAX_MINUTES);
  });

  it('samples at a cadence that covers the session without a ring overflow', () => {
    const samples = SOAK_TARGET_SEC / (SOAK_SAMPLE_MS / 1000) + 1;
    expect(samples).toBe(181);
  });
});

describe('the artifact a tester sends back', () => {
  const report = () =>
    createSoakReport({
      samples: flatSeries(),
      targetSec: SOAK_TARGET_SEC,
      zone: 'Z2_TOWN',
      tier: 'low',
      handheld: false,
      userAgent: 'test-agent',
      startedAt: '2026-12-13T10:00:00.000Z',
      finishedAt: '2026-12-13T10:30:02.000Z',
      appVersion: '0.12.4-rc5',
      buildSha: 'abc1234',
    });

  it('carries the session, the venue and the verdict together', () => {
    const body = report();
    expect(body.kind).toBe('bharatverse-soak');
    expect(body.schema).toBe(1);
    expect(body.venue).toBe('browser · human-run');
    expect(body.zone).toBe('Z2_TOWN');
    expect(body.targetSec).toBe(1800);
    expect(body.samples).toHaveLength(181);
    expect(body.verdict.outcome).toBe('pass');
    expect(body.verdict).toEqual(judgeSoak(body.samples, body.targetSec));
  });

  it('is honest about a session that ended early', () => {
    const partial = createSoakReport({
      samples: flatSeries(420),
      targetSec: SOAK_TARGET_SEC,
      zone: 'Z1_GATE',
      tier: 'medium',
      handheld: true,
      userAgent: 'test-agent',
      startedAt: '2026-12-13T10:00:00.000Z',
      finishedAt: null,
      appVersion: '0.12.4-rc5',
      buildSha: 'abc1234',
    });
    expect(partial.verdict.outcome).toBe('incomplete');
    expect(partial.finishedAt).toBeNull();
  });

  it('names the file so two sessions cannot be confused', () => {
    expect(soakFileName(report())).toBe('bharatverse-soak-0.12.4-rc5-2026-12-13T10-30-02.json');
  });
});
