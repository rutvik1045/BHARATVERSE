// Benchmark state for the UI: starts on demand, samples from the render loop and
// exposes the suggestion so a dialog can confirm it (§8.9 Auto flow).
import { create } from 'zustand';

import { FrameBenchmark } from './benchmark';
import type { BenchmarkSummary } from './quality';

interface PerfState {
  running: boolean;
  progress: number;
  result: BenchmarkSummary | null;
  start: () => void;
  addFrame: (dtMs: number) => void;
  clear: () => void;
}

let benchmark: FrameBenchmark | null = null;

export const usePerfStore = create<PerfState>((set, get) => ({
  running: false,
  progress: 0,
  result: null,
  start: () => {
    benchmark = new FrameBenchmark();
    set({ running: true, progress: 0, result: null });
  },
  addFrame: (dtMs) => {
    if (!benchmark || !get().running) return;
    benchmark.add(dtMs);
    const progress = benchmark.progress();
    const result = benchmark.result();
    if (result) {
      benchmark = null;
      set({ running: false, progress: 1, result });
    } else {
      set({ progress });
    }
  },
  clear: () => {
    benchmark = null;
    set({ running: false, progress: 0, result: null });
  },
}));
