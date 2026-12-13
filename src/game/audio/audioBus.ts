// A tiny queue between gameplay and the audio engine. Gameplay emits cues and
// never touches Web Audio; the engine drains the queue on its tick. Pure module:
// tests inject cues and assert the planner/drain behaviour without a sound card.
import type { CueId } from './audioCues';

export interface QueuedCue {
  cue: CueId;
  /** Extra dB on top of the cue's base level. */
  gainDb?: number;
  /** Surface tag for footstep variation (§11.2: 4 surfaces × 3 variants). */
  surface?: 'stone' | 'dirt' | 'wood' | 'water';
  /** 0..1 scale, used by UI and mission chimes. */
  intensity?: number;
}

let queue: QueuedCue[] = [];

export function emitCue(cue: CueId, options: Omit<QueuedCue, 'cue'> = {}): void {
  // Bounded so a paused tab cannot grow this without limit.
  if (queue.length >= 32) queue.shift();
  queue.push({ cue, ...options });
}

export function drainCues(): QueuedCue[] {
  const drained = queue;
  queue = [];
  return drained;
}

export function pendingCueCount(): number {
  return queue.length;
}

export function resetCueQueue(): void {
  queue = [];
}
