// §8.3 — touch UI is shown on coarse pointers only; this hook is the single
// place that answers the question, so the layout and the tests agree.
import { useEffect, useState } from 'react';

export function coarsePointerNow(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(coarsePointerNow);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(pointer: coarse)');
    const listener = (event: MediaQueryListEvent) => setCoarse(event.matches);
    query.addEventListener?.('change', listener);
    return () => query.removeEventListener?.('change', listener);
  }, []);

  return coarse;
}
