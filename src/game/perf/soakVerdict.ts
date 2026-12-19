// §19.8 / §15.3 — the 30-minute soak, judged rather than eyeballed.
//
// The tracker (`soak.ts`) answers "how fast is memory growing"; this module
// answers the question the gate actually asks: did the session pass? It is pure
// and clock-free so the rules have tests, and so a recorded session can be
// re-judged later from its JSON without re-running anything.
//
// What it does NOT do: run for thirty minutes. That needs a browser and a
// person; the harness in `soakRuntime.ts` records one, this decides it.

export interface SoakSample {
  /** Seconds since the session started. Monotonic. */
  atSec: number;
  heapMb: number;
  /** Smoothed fps at the sample instant; null when no frame data was available. */
  fps: number | null;
}

export interface SoakCheck {
  id: 'duration' | 'heap-growth' | 'heap-reclaim' | 'fps-floor';
  label: string;
  state: 'pass' | 'fail' | 'skip';
  detail: string;
}

export type SoakOutcome = 'pass' | 'fail' | 'incomplete';

export interface SoakVerdict {
  outcome: SoakOutcome;
  /** True only when the session actually reached the target duration. */
  completed: boolean;
  durationSec: number;
  targetSec: number;
  /** Every sample with a usable timestamp, heap-reading or not. */
  samples: number;
  /** Samples that actually carried a heap reading (Chrome only). */
  heapSamples: number;
  growthPct: number;
  growthMbPerMin: number;
  /** Samples where the heap dropped by at least `HEAP_GC_DROP_MB` — evidence GC ran. */
  reclaims: number;
  medianFps: number | null;
  checks: SoakCheck[];
}

/** §19.8: "30-min soak per zone". */
export const SOAK_TARGET_MIN = 30;
export const SOAK_TARGET_SEC = SOAK_TARGET_MIN * 60;

/** §19.8: "heap growth ≤15%". */
export const HEAP_GROWTH_LIMIT_PCT = 15;

/**
 * A drop this large is a collection, not sampling noise. Used for §19.8's
 * "non-monotonic": a heap that only ever climbs for thirty minutes is a leak
 * even when the total stays under the percentage cap.
 */
export const HEAP_GC_DROP_MB = 0.5;

/**
 * §15.1's 30 fps floor, judged at the gate's own market threshold (11.G says
 * "≥27 fps median"), so a pass here cannot contradict the gate text.
 */
export const SOAK_FPS_FLOOR = 27;

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function round(value: number, places = 1): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function judgeSoak(samples: SoakSample[], targetSec = SOAK_TARGET_SEC): SoakVerdict {
  // A sample without a sane timestamp is noise. A sample without a heap reading
  // is not — Firefox and Safari hide `performance.memory`, and a session that
  // recorded fps for thirty minutes still says something true.
  const usable = samples
    .filter((sample) => Number.isFinite(sample.atSec))
    .map((sample) => ({
      atSec: sample.atSec,
      heapMb: Number.isFinite(sample.heapMb) && sample.heapMb > 0 ? sample.heapMb : 0,
      fps: sample.fps,
    }));
  const heaps = usable.filter((sample) => sample.heapMb > 0);

  if (usable.length < 2) {
    return {
      outcome: 'incomplete',
      completed: false,
      durationSec: 0,
      targetSec,
      samples: usable.length,
      heapSamples: heaps.length,
      growthPct: 0,
      growthMbPerMin: 0,
      reclaims: 0,
      medianFps: null,
      checks: [
        {
          id: 'duration',
          label: 'Ran the full session',
          state: 'fail',
          detail: `Only ${usable.length} sample(s) recorded — the session did not run.`,
        },
      ],
    };
  }

  const first = usable[0];
  const last = usable[usable.length - 1];
  const durationSec = last.atSec - first.atSec;
  const completed = durationSec >= targetSec;

  const heapFirst = heaps[0];
  const heapLast = heaps[heaps.length - 1];
  const growthPct =
    heapFirst && heapLast ? ((heapLast.heapMb - heapFirst.heapMb) / heapFirst.heapMb) * 100 : 0;
  const heapSpanSec = heapFirst && heapLast ? heapLast.atSec - heapFirst.atSec : 0;
  const growthMbPerMin =
    heapSpanSec > 0 && heapFirst && heapLast
      ? ((heapLast.heapMb - heapFirst.heapMb) / heapSpanSec) * 60
      : 0;

  let reclaims = 0;
  for (let i = 1; i < heaps.length; i++) {
    if (heaps[i].heapMb < heaps[i - 1].heapMb - HEAP_GC_DROP_MB) reclaims += 1;
  }

  const fpsSamples = usable
    .map((sample) => sample.fps)
    .filter(
      (value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0,
    );
  const medianFps = median(fpsSamples);

  const minutes = round(durationSec / 60, 1);
  const heapReadable = heaps.length >= 2;
  const checks: SoakCheck[] = [
    {
      id: 'duration',
      label: `Ran ${SOAK_TARGET_MIN} minutes`,
      state: completed ? 'pass' : 'fail',
      detail: completed
        ? `${minutes} min recorded (target ${SOAK_TARGET_MIN}).`
        : `${minutes} min recorded — ${round((targetSec - durationSec) / 60, 1)} min short, so nothing below can be read as a pass.`,
    },
    {
      id: 'heap-growth',
      label: `Heap growth ≤ ${HEAP_GROWTH_LIMIT_PCT}%`,
      state: !heapReadable ? 'skip' : growthPct <= HEAP_GROWTH_LIMIT_PCT ? 'pass' : 'fail',
      detail:
        heapFirst && heapLast
          ? `${round(heapFirst.heapMb, 1)} → ${round(heapLast.heapMb, 1)} MB (${growthPct >= 0 ? '+' : ''}${round(growthPct)}%, ${round(growthMbPerMin, 2)} MB/min).`
          : 'This browser does not expose `performance.memory` — run the soak in Chrome or Edge to judge the heap.',
    },
    {
      id: 'heap-reclaim',
      label: 'Heap goes down somewhere (GC is reclaiming)',
      state: !heapReadable ? 'skip' : reclaims > 0 ? 'pass' : 'fail',
      detail: !heapReadable
        ? 'No heap readings to inspect.'
        : reclaims > 0
          ? `${reclaims} drop(s) of ≥${HEAP_GC_DROP_MB} MB — memory is being collected, not just accumulating under the cap.`
          : 'The heap never dropped once: growth under 15% would still be a leak that has not been collected.',
    },
    {
      id: 'fps-floor',
      label: `Median ≥ ${SOAK_FPS_FLOOR} fps`,
      state: medianFps === null ? 'skip' : medianFps >= SOAK_FPS_FLOOR ? 'pass' : 'fail',
      detail:
        medianFps === null
          ? 'No fps samples — this session recorded memory only.'
          : `Median ${round(medianFps)} fps across ${fpsSamples.length} samples.`,
    },
  ];

  const outcome: SoakOutcome = !completed
    ? 'incomplete'
    : checks.some((check) => check.state === 'fail')
      ? 'fail'
      : 'pass';

  return {
    outcome,
    completed,
    durationSec,
    targetSec,
    samples: usable.length,
    heapSamples: heaps.length,
    growthPct: round(growthPct),
    growthMbPerMin: round(growthMbPerMin, 2),
    reclaims,
    medianFps: medianFps === null ? null : round(medianFps),
    checks,
  };
}

/** One line for the overlay and the console — same numbers as the verdict. */
export function describeVerdict(verdict: SoakVerdict): string {
  const minutes = round(verdict.durationSec / 60, 1);
  const heap = `${verdict.growthPct >= 0 ? '+' : ''}${verdict.growthPct}%`;
  const fps = verdict.medianFps === null ? 'fps n/a' : `median ${verdict.medianFps} fps`;
  const head =
    verdict.outcome === 'pass' ? 'PASS' : verdict.outcome === 'fail' ? 'FAIL' : 'INCOMPLETE';
  return `${head} · ${minutes} min · heap ${heap} (${verdict.growthMbPerMin} MB/min) · ${fps}`;
}
