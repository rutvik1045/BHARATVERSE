// §15.3 / §19.8 — soak evidence, in a form that can be checked in CI and shown in
// the overlay. A 30-minute session is not possible headlessly, so the tracker is
// pure: the game (or a test) feeds it heap samples and it reports growth.
export interface HeapSample {
  atSec: number;
  heapMb: number;
}

export interface SoakSummary {
  samples: number;
  spanSec: number;
  firstMb: number;
  lastMb: number;
  maxMb: number;
  growthMbPerMin: number;
  /** Flat-ish: under 2 MB/min growth across at least 5 minutes. */
  stable: boolean;
}

export class SoakTracker {
  private samples: HeapSample[] = [];

  constructor(readonly maxSamples = 180) {}

  add(atSec: number, heapMb: number): void {
    if (!Number.isFinite(atSec) || !Number.isFinite(heapMb) || heapMb <= 0) return;
    const last = this.samples[this.samples.length - 1];
    if (last && atSec <= last.atSec) return; // monotonic clock only
    this.samples.push({ atSec, heapMb });
    if (this.samples.length > this.maxSamples) this.samples.shift();
  }

  get count(): number {
    return this.samples.length;
  }

  summary(): SoakSummary {
    if (this.samples.length < 2) {
      const only = this.samples[0]?.heapMb ?? 0;
      return {
        samples: this.samples.length,
        spanSec: 0,
        firstMb: only,
        lastMb: only,
        maxMb: only,
        growthMbPerMin: 0,
        stable: false,
      };
    }
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const spanSec = last.atSec - first.atSec;
    const maxMb = Math.max(...this.samples.map((sample) => sample.heapMb));
    const growthMbPerMin = spanSec > 0 ? ((last.heapMb - first.heapMb) / spanSec) * 60 : 0;
    return {
      samples: this.samples.length,
      spanSec,
      firstMb: first.heapMb,
      lastMb: last.heapMb,
      maxMb,
      growthMbPerMin: Math.round(growthMbPerMin * 100) / 100,
      stable: spanSec >= 300 && growthMbPerMin <= 2,
    };
  }

  reset(): void {
    this.samples = [];
  }
}

export const soakTracker = new SoakTracker();
