// GDD §8.9 "Auto" — a real 5-second frame-time sample, not a guess from the user
// agent string. The class is clock-driven and pure enough to unit-test: the
// caller feeds frame deltas, it returns a tier once the window closes.
import { suggestTier, type BenchmarkSummary, type Tier } from './quality';

export const BENCHMARK_SECONDS = 5;
const WARMUP_MS = 400;

export class FrameBenchmark {
  private samples: number[] = [];
  private elapsedMs = 0;
  private done = false;
  private summary: BenchmarkSummary | null = null;

  constructor(readonly durationSec: number = BENCHMARK_SECONDS) {}

  add(dtMs: number): void {
    if (this.done) return;
    if (!Number.isFinite(dtMs) || dtMs <= 0) return;
    this.elapsedMs += dtMs;
    if (this.elapsedMs < WARMUP_MS) return; // first frames include shader compile
    this.samples.push(dtMs);
    if (this.elapsedMs >= this.durationSec * 1000) {
      this.summary = suggestTier(this.samples);
      this.done = true;
    }
  }

  progress(): number {
    return Math.min(1, this.elapsedMs / (this.durationSec * 1000));
  }

  running(): boolean {
    return !this.done;
  }

  result(): BenchmarkSummary | null {
    return this.summary;
  }
}

export interface BenchmarkOutcome extends BenchmarkSummary {
  tier: Tier;
}

/** One-line copy for the confirm dialog, so the number shown is the number used. */
export function describeBenchmark(summary: BenchmarkSummary): string {
  if (summary.frames === 0) {
    return 'No frames were sampled — the game may have been paused. Apply the Low preset or try again in play.';
  }
  const label = summary.tier === 'high' ? 'High' : summary.tier === 'medium' ? 'Medium' : 'Low';
  return `Suggested preset: ${label}. Median ${summary.medianFps} fps, 95th-percentile frame ${summary.p95FrameMs} ms over ${summary.frames} frames.${
    summary.belowFloor
      ? ' This machine is below the 30 fps floor: the Low preset is recommended.'
      : ''
  }`;
}
