// GDD §7.9 — one interaction ladder for every world target. Ranked agents agree
// on a single prompt so a mission door never hides behind an NPC's "Talk".
export type InteractionKind = 'mission' | 'npc' | 'pickup';

export interface InteractionCandidate {
  id: string;
  kind: InteractionKind;
  name: string;
  verb: string;
  /** 2 = mission objects, 1 = NPCs, 0 = pickups / benches / roads. */
  priority: number;
  x: number;
  y: number;
  z: number;
  distance: number;
  /** Facing dot (1 = straight ahead). */
  dot: number;
}

/** §7.9 scoring: priority dominates, facing breaks ties, distance nudges. */
export function scoreCandidate(candidate: InteractionCandidate): number {
  return candidate.priority * 10 + candidate.dot - candidate.distance * 0.05;
}

export function bestCandidate(candidates: InteractionCandidate[]): InteractionCandidate | null {
  let best: InteractionCandidate | null = null;
  let bestScore = -Infinity;
  for (const candidate of candidates) {
    const score = scoreCandidate(candidate);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
