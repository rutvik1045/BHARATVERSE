// @vitest-environment jsdom
// §19.8 — the harness itself, end to end: query → sampler on a timer → verdict →
// report. Time is faked and the heap is stubbed, because the point under test is
// the wiring, not the machine. A real 30-minute session still needs a person.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SOAK_SAMPLE_MS } from './soakRuntime';

interface MemoryStub {
  usedJSHeapSize: number;
}

function stubMemory(): MemoryStub {
  const memory: MemoryStub = { usedJSHeapSize: 120 * 1024 * 1024 };
  Object.defineProperty(performance, 'memory', { configurable: true, get: () => memory });
  return memory;
}

/**
 * The runtime reads `debugStats` and the verdict reads what the runtime sampled,
 * so both modules must come from the same registry — reset it, then load both.
 */
async function loadRuntime() {
  vi.resetModules();
  const stats = await import('../debug/stats');
  const runtime = await import('./soakRuntime');
  stats.debugStats.fps = 60;
  return runtime;
}

describe('soak harness wiring (§19.8)', () => {
  beforeEach(() => {
    // performance.now() must be faked too: the session clock is the same clock
    // the sampler reads, and a real clock would never reach the target.
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    });
    window.history.replaceState({}, '', '/?soak=1&minutes=1');
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(performance, 'memory');
    window.history.replaceState({}, '', '/');
  });

  it('samples every ten seconds and judges the session when the target is reached', async () => {
    const memory = stubMemory();
    const runtime = await loadRuntime();
    runtime.resetSoak();

    expect(runtime.soakEnabled()).toBe(true);
    runtime.startSoak();
    expect(runtime.soakProgress()?.targetMin).toBe(1);

    // Ten samples: the first is immediate, then one per interval.
    for (let i = 0; i < 10; i++) {
      memory.usedJSHeapSize = (120 - (i % 3) * 0.6) * 1024 * 1024; // sawtooth with reclaims
      await vi.advanceTimersByTimeAsync(SOAK_SAMPLE_MS);
    }

    const report = runtime.soakReport();
    expect(report).not.toBeNull();
    if (!report) return;
    expect(report.kind).toBe('bharatverse-soak');
    expect(report.targetSec).toBe(60);
    expect(report.venue).toBe('browser · human-run');
    expect(report.userAgent.length).toBeGreaterThan(0);
    expect(report.samples.length).toBeGreaterThanOrEqual(6);
    // The sampler reads the smoothed fps the render loop writes, not its own.
    expect(report.samples[0].fps).toBe(60);
    expect(report.verdict.medianFps).toBe(60);
    expect(report.verdict.outcome).toBe('pass');
    expect(report.verdict.completed).toBe(true);
    expect(runtime.soakProgress()?.running).toBe(false); // the timer stopped itself
    expect(runtime.soakSummary()?.samples).toBe(report.samples.length);
    runtime.resetSoak();
  });

  it('records an incomplete session when it is stopped early, and says so', async () => {
    stubMemory();
    const runtime = await loadRuntime();
    runtime.resetSoak();

    runtime.startSoak();
    await vi.advanceTimersByTimeAsync(SOAK_SAMPLE_MS * 3);
    runtime.finishSoak();

    const report = runtime.soakReport();
    expect(report?.verdict.outcome).toBe('incomplete');
    expect(report?.verdict.checks[0].detail).toContain('short');
    runtime.resetSoak();
  });

  it('ignores the soak flag when it is absent, so a normal session is untouched', async () => {
    window.history.replaceState({}, '', '/');
    const runtime = await loadRuntime();
    runtime.resetSoak();
    expect(runtime.soakEnabled()).toBe(false);
    expect(runtime.soakProgress()).toBeNull();
    expect(runtime.soakReport()).toBeNull();
  });

  it('has no artifact to download before a session has been judged', async () => {
    stubMemory();
    const runtime = await loadRuntime();
    runtime.resetSoak();
    expect(runtime.downloadSoakReport()).toBe(false);
  });
});
