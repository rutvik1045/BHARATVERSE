// §19.8 soak mode — `?soak=1&minutes=30` records a real session and judges it.
//
// The browser part is deliberately thin: sample, stop, judge, hand the tester a
// file. The rules live in `soakVerdict.ts` (pure, tested) and the ring buffer in
// `soak.ts`, so the only untested code here is the interval and the download.
//
// A person still has to sit through the thirty minutes. This turns that sitting
// into a pass/fail artifact instead of a glance at an overlay.
import { APP_VERSION, BUILD_SHA } from '../../utils/buildInfo';
import { debugStats } from '../debug/stats';
import { currentDeviceProfile } from './device';
import { soakTracker, type SoakSummary } from './soak';
import { SOAK_TARGET_MIN, judgeSoak, type SoakSample, type SoakVerdict } from './soakVerdict';
import { resolveQuality, useSettingsStore } from '../../store/useSettingsStore';
import { useUiStore } from '../../store/useUiStore';

/** One sample per 10 s: 181 points across the 30-minute session. */
export const SOAK_SAMPLE_MS = 10_000;
/** A tester may want a quick 2-minute smoke run of the harness itself. */
export const SOAK_MAX_MINUTES = 120;

interface MemoryInfo {
  usedJSHeapSize: number;
}

export interface SoakRunReport {
  kind: 'bharatverse-soak';
  schema: 1;
  appVersion: string;
  buildSha: string;
  /** Where this ran. Never "CI": no machine in this repository runs 30 minutes of 3D. */
  venue: 'browser · human-run';
  startedAt: string;
  finishedAt: string | null;
  targetSec: number;
  zone: string;
  /** Effective quality tier at the end of the session (`auto` resolved, not raw). */
  tier: string;
  handheld: boolean;
  userAgent: string;
  samples: SoakSample[];
  verdict: SoakVerdict;
}

let timer: number | null = null;
let startedAt = 0;
let startedWallIso: string | null = null;
let targetMin = SOAK_TARGET_MIN;
let samples: SoakSample[] = [];
let current: SoakRunReport | null = null;

/** `?minutes=` is clamped: a typo must not produce a 10-hour session or a 5-second one. */
export function parseSoakMinutes(search: string): number {
  const raw = new URLSearchParams(search).get('minutes');
  if (raw === null || raw.trim() === '') return SOAK_TARGET_MIN;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return SOAK_TARGET_MIN;
  return Math.min(Math.max(Math.round(value), 1), SOAK_MAX_MINUTES);
}

export function soakEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('soak') === '1';
}

/** The report body, built from already-collected values so it is testable. */
export function createSoakReport(input: {
  samples: SoakSample[];
  targetSec: number;
  zone: string;
  tier: string;
  handheld: boolean;
  userAgent: string;
  startedAt: string;
  finishedAt: string | null;
  appVersion: string;
  buildSha: string;
}): SoakRunReport {
  return {
    kind: 'bharatverse-soak',
    schema: 1,
    appVersion: input.appVersion,
    buildSha: input.buildSha,
    venue: 'browser · human-run',
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    targetSec: input.targetSec,
    zone: input.zone,
    tier: input.tier,
    handheld: input.handheld,
    userAgent: input.userAgent,
    samples: input.samples,
    verdict: judgeSoak(input.samples, input.targetSec),
  };
}

export function startSoak(): void {
  if (timer !== null || typeof window === 'undefined') return;
  targetMin = parseSoakMinutes(window.location.search);
  startedAt = performance.now();
  startedWallIso = new Date().toISOString();
  samples = [];
  current = null;
  soakTracker.reset();

  const sample = () => {
    const atSec = (performance.now() - startedAt) / 1000;
    const memory = (performance as unknown as { memory?: MemoryInfo }).memory;
    // fps is smoothed by `recordFrame`; 0 means "no frames yet" (loading, paused).
    const fps = debugStats.fps > 0 ? Math.round(debugStats.fps * 10) / 10 : null;
    if (memory) {
      const heapMb = memory.usedJSHeapSize / (1024 * 1024);
      samples.push({ atSec, heapMb, fps });
      // The tracker takes heap only; the report keeps the fps column beside it.
      soakTracker.add(atSec, heapMb);
    } else if (fps !== null) {
      // Still worth logging frames on a browser that hides `performance.memory`
      // (Firefox, Safari): the verdict will skip the heap checks, not fake them.
      samples.push({ atSec, heapMb: 0, fps });
    }
    if (atSec >= targetMin * 60) finishSoak();
  };

  sample();
  timer = window.setInterval(sample, SOAK_SAMPLE_MS);
}

/** Stops sampling and judges whatever was recorded — used on completion and on unmount. */
export function finishSoak(): SoakRunReport | null {
  if (typeof window === 'undefined') return current;
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  if (samples.length === 0) return current;

  const profile = currentDeviceProfile();
  current = createSoakReport({
    // A browser without `performance.memory` records heap-less samples; drop them
    // from the report so the verdict is honest rather than zero-filled.
    samples: samples.filter((sample) => sample.heapMb > 0),
    targetSec: targetMin * 60,
    zone: useUiStore.getState().activeZone,
    tier: resolveQuality(useSettingsStore.getState()),
    handheld: profile.handheld,
    userAgent: typeof navigator === 'undefined' ? 'node' : navigator.userAgent,
    startedAt: startedWallIso ?? new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    buildSha: BUILD_SHA,
  });

  // The console copy is what a tester pastes into the feedback form when the
  // download is blocked by a browser setting.
  console.info('[soak]', current.verdict.outcome.toUpperCase(), current.verdict.checks);

  return current;
}

export function stopSoak(): void {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
}

/** Live progress for the overlay: elapsed and target, in minutes. */
export function soakProgress(): { minutes: number; targetMin: number; running: boolean } | null {
  if (startedWallIso === null) return null;
  return {
    minutes: Math.round(((performance.now() - startedAt) / 60000) * 10) / 10,
    targetMin,
    running: timer !== null,
  };
}

/** Live growth line for the overlay, from the tracker the sampler feeds. */
export function soakSummary(): SoakSummary | null {
  return soakTracker.count > 0 ? soakTracker.summary() : null;
}

export function soakReport(): SoakRunReport | null {
  return current;
}

export function soakFileName(report: SoakRunReport): string {
  const stamp = report.finishedAt?.slice(0, 19).replaceAll(':', '-') ?? 'partial';
  return `bharatverse-soak-${report.appVersion}-${stamp}.json`;
}

/**
 * Hand the tester the artifact. A click is required — a timer-triggered download
 * is blocked by default in Chrome, and a silent failure would be worse than a
 * button that says what it does.
 */
export function downloadSoakReport(target?: Document | null): boolean {
  const report = current;
  if (!report) return false;
  // `null` is an explicit "no document" (tests, non-DOM callers); only
  // `undefined` means "use the real one".
  const doc = target === undefined ? (typeof document === 'undefined' ? null : document) : target;
  if (!doc || typeof URL === 'undefined' || typeof Blob === 'undefined') return false;

  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = doc.createElement('a') as HTMLAnchorElement;
  anchor.href = url;
  anchor.download = soakFileName(report);
  anchor.rel = 'noopener';
  doc.body?.append(anchor as unknown as HTMLElement);
  anchor.click();
  doc.body?.removeChild(anchor as unknown as HTMLElement);
  URL.revokeObjectURL(url);
  return true;
}

/** Tests reset module state through this; the game never calls it. */
export function resetSoak(): void {
  stopSoak();
  startedAt = 0;
  startedWallIso = null;
  targetMin = SOAK_TARGET_MIN;
  samples = [];
  current = null;
  soakTracker.reset();
}
