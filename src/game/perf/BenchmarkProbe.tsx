// Samples render frames for the §8.9 Auto benchmark. Lives inside the Canvas so
// it measures real frames (not paused demand frames); the DOM dialog decides
// what to do with the suggestion.
import { useFrame } from '@react-three/fiber';

import { usePerfStore } from './perfStore';

export function BenchmarkProbe(): null {
  useFrame((_, dt) => {
    if (!usePerfStore.getState().running) return;
    usePerfStore.getState().addFrame(dt * 1000);
  });
  return null;
}
