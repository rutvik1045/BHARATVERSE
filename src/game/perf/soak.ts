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
  /**
   * The very first sample, kept even after the ring buffer drops it. A 30-minute
   * session at one sample per 10 s is 181 points, so the ring shifts — and a
   * growth figure measured from the *second* point is not the growth §19.8 asks
   * about.
   */
  private first: HeapSample | null = null;

  constructor(readonly maxSamples = 200) {}

  add(atSec: number, heapMb: number): void {
    if (!Number.isFinite(atSec) || !Number.isFinite(heapMb) || heapMb <= 0) return;
    const last = this.samples[this.samples.length - 1] ?? this.first;
    if (last && atSec <= last.atSec) return; // monotonic clock only
    if (!this.first) this.first = { atSec, heapMb };
    this.samples.push({ atSec, heapMb });
    if (this.samples.length > this.maxSamples) this.samples.shift();
  }

  /** Oldest sample this tracker ever accepted, whether or not it is still buffered. */
  baseline(): HeapSample | null {
    return this.first ? { ...this.first } : null;
  }

  /** Buffered samples, oldest first — the series the verdict is computed from. */
  series(): HeapSample[] {
    return this.samples.map((sample) => ({ ...sample }));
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
    const first = this.first ?? this.samples[0];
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
    this.first = null;
  }
}

export const soakTracker = new SoakTracker();
