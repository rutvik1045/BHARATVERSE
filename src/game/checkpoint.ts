// GDD §8.11 — checkpoint identity. One checkpoint per zone; missions set one when
// they start and complete, and zone entry seeds the first one. Deliberately
// in-memory: the disk save lands in Phase 8.
export type CheckpointPosition = [number, number, number];

export interface Checkpoint {
  zoneId: string;
  pos: CheckpointPosition;
}

let checkpoint: Checkpoint | null = null;

export function setCheckpoint(zoneId: string, pos: CheckpointPosition): void {
  checkpoint = { zoneId, pos: [pos[0], pos[1], pos[2]] };
}

/** Returns the checkpoint position when it belongs to `zoneId`, else `fallback`. */
export function checkpointFor(zoneId: string, fallback: CheckpointPosition): CheckpointPosition {
  if (checkpoint && checkpoint.zoneId === zoneId) return [...checkpoint.pos] as CheckpointPosition;
  return fallback;
}

export function currentCheckpoint(): Checkpoint | null {
  return checkpoint ? { zoneId: checkpoint.zoneId, pos: [...checkpoint.pos] as CheckpointPosition } : null;
}

export function resetCheckpoint(): void {
  checkpoint = null;
}
