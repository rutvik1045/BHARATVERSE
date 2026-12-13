// Optional soak mode (`?soak=1`): samples the JS heap every 10 s and exposes the
// summary to the dev overlay. Chrome-only API; elsewhere the overlay says n/a.
import { soakTracker, type SoakSummary } from './soak';

interface MemoryInfo {
  usedJSHeapSize: number;
}

let timer: number | null = null;
let startedAt = 0;

export function soakEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('soak') === '1';
}

export function startSoak(): void {
  if (timer !== null || typeof window === 'undefined') return;
  startedAt = performance.now();
  const sample = () => {
    const memory = (performance as unknown as { memory?: MemoryInfo }).memory;
    if (!memory) return;
    soakTracker.add((performance.now() - startedAt) / 1000, memory.usedJSHeapSize / (1024 * 1024));
  };
  sample();
  timer = window.setInterval(sample, 10_000);
}

export function stopSoak(): void {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
}

export function soakSummary(): SoakSummary | null {
  return soakTracker.count > 0 ? soakTracker.summary() : null;
}
