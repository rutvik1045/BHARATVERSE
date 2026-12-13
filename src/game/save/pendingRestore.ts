// A save cannot teleport a live scene by itself: the save UI applies stores, then
// asks the game to load a zone. This module carries the small payload the zone
// scene consumes on mount (position, vitals, playtime).
export interface PendingRestore {
  zone: string;
  pos: [number, number, number];
  rotY: number;
  hp: number;
  hpMax: number;
  stamina: number;
  level: number;
  xp: number;
  playtimeSec: number;
}

let pending: PendingRestore | null = null;

export function setPendingRestore(restore: PendingRestore | null): void {
  pending = restore;
}

export function consumePendingRestore(): PendingRestore | null {
  const value = pending;
  pending = null;
  return value;
}

export function peekPendingRestore(): PendingRestore | null {
  return pending;
}
