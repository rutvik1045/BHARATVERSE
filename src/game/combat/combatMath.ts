// Pure combat maths (GDD §7.3). No Rapier, no three — everything here is
// unit-tested so frame windows stay honest when the numbers are tuned.

export type MovePhase = 'windup' | 'active' | 'recovery' | 'done';

export interface MoveFrameData {
  id: string;
  label: string;
  comboIndex: number;
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  stamina: number;
  reach: number;
  arcDeg: number;
  hitStop: number;
  staggerFrames: number;
  chainAtRecoveryPct: number;
  knockdown: boolean;
  cameraShake: number;
}

export interface DodgeFrameData {
  windup: number;
  iFrames: number;
  recovery: number;
  stamina: number;
  distance: number;
  repeatPenaltyPct: number;
  repeatWindowFrames: number;
}

export interface BlockFrameData {
  staminaPerSecond: number;
  staminaPerBlockedHit: number;
  damageChip: number;
}

export function totalFrames(move: MoveFrameData): number {
  return move.windup + move.active + move.recovery;
}

/** Frame 0 is the first windup frame. */
export function phaseForFrame(move: MoveFrameData, frame: number): MovePhase {
  if (frame < 0) return 'done';
  if (frame < move.windup) return 'windup';
  if (frame < move.windup + move.active) return 'active';
  if (frame < totalFrames(move)) return 'recovery';
  return 'done';
}

/**
 * Chain window: input may cancel recovery once `chainAtRecoveryPct` of it has
 * elapsed (§7.3 "light 2 chain at ≥60% recovery").
 */
export function inChainWindow(move: MoveFrameData, frame: number): boolean {
  const recoveryStart = move.windup + move.active;
  if (frame < recoveryStart) return false;
  const recoveryFrames = move.recovery;
  const elapsed = frame - recoveryStart;
  return elapsed >= Math.ceil((recoveryFrames * move.chainAtRecoveryPct) / 100);
}

/** Dodge i-frames are absolute frames 3..12 from dodge start (§7.3/§19.3). */
export function isDodgeInvulnerable(dodge: DodgeFrameData, frame: number): boolean {
  return frame >= dodge.windup && frame < dodge.windup + dodge.iFrames;
}

export function dodgeIsComplete(dodge: DodgeFrameData, frame: number): boolean {
  return frame >= dodge.windup + dodge.iFrames + dodge.recovery;
}

/** Arc test used by the weapon query: is the target inside reach + arc? */
export function targetInArc(
  forwardX: number,
  forwardZ: number,
  toTargetX: number,
  toTargetZ: number,
  reach: number,
  arcDeg: number,
): boolean {
  const distance = Math.hypot(toTargetX, toTargetZ);
  if (distance > reach || distance === 0) return false;
  const dot = (forwardX * toTargetX + forwardZ * toTargetZ) / distance;
  const halfArc = Math.cos((arcDeg * Math.PI) / 360);
  return dot >= halfArc;
}

/** Attacks are locked out until stamina climbs back to 25 ("winded", §7.3). */
export function windedRecovered(stamina: number, threshold: number): boolean {
  return stamina >= threshold;
}

/** +40% stagger resistance after 3 consecutive staggers (§7.3 composure). */
export function staggerDuration(
  baseFrames: number,
  composureStacks: number,
  limit: number,
  multiplier: number,
): number {
  return composureStacks >= limit ? Math.round(baseFrames * multiplier) : baseFrames;
}

export function damageAfterAssist(damage: number, assistMode: boolean, multiplier: number): number {
  return assistMode ? Math.round(damage * multiplier) : damage;
}

/** XP table from §7.2: cumulative thresholds for levels 1..N. */
export function xpToNextLevel(level: number, table: number[]): number {
  if (level <= 0) return table[0] ?? 100;
  return table[Math.min(level - 1, table.length - 1)] ?? table[table.length - 1];
}

export function applyXp(
  state: { level: number; xp: number },
  amount: number,
  table: number[],
): { level: number; xp: number; leveledUp: boolean } {
  let { level, xp } = state;
  xp += amount;
  let leveledUp = false;
  let threshold = xpToNextLevel(level, table);
  while (xp >= threshold && level < table.length + 1) {
    xp -= threshold;
    level += 1;
    leveledUp = true;
    threshold = xpToNextLevel(level, table);
  }
  return { level, xp, leveledUp };
}
