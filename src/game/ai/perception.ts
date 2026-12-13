// GDD §7.4 perception maths. Pure functions: the director supplies world data,
// these decide "can it see/hear that?" — no Rapier, no three.

export interface Point2 {
  x: number;
  z: number;
}

export type HearingEvent = 'sprint' | 'combat' | 'interact';

export interface AITuning {
  sightAngleDeg: number;
  sightRange: number;
  hearingSprint: number;
  hearingCombat: number;
  hearingInteract: number;
  groupAlertRadius: number;
}

export function normalize2(x: number, z: number): Point2 {
  const length = Math.hypot(x, z);
  if (length < 1e-6) return { x: 0, z: 0 };
  return { x: x / length, z: z / length };
}

export function distance2(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

/**
 * Cone test. `facing` is a unit vector; the cone is symmetric around it.
 * A target exactly on the edge counts as seen.
 */
export function inSightCone(
  originX: number,
  originZ: number,
  facingX: number,
  facingZ: number,
  targetX: number,
  targetZ: number,
  range: number,
  angleDeg: number,
): boolean {
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const distance = Math.hypot(dx, dz);
  if (distance > range) return false;
  if (distance < 1e-4) return true;
  const facing = normalize2(facingX, facingZ);
  if (facing.x === 0 && facing.z === 0) return true;
  const dot = (facing.x * dx + facing.z * dz) / distance;
  return dot >= Math.cos((angleDeg * Math.PI) / 360) - 1e-9;
}

export function hearingRadius(event: HearingEvent, tuning: AITuning): number {
  switch (event) {
    case 'sprint':
      return tuning.hearingSprint;
    case 'combat':
      return tuning.hearingCombat;
    case 'interact':
      return tuning.hearingInteract;
  }
}

export function insideRadius(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  radius: number,
): boolean {
  return distance2(ax, az, bx, bz) <= radius;
}

/** Facing vector from a yaw using the game's convention (0 faces −Z). */
export function facingFromYaw(yaw: number): Point2 {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

/** Yaw that faces a direction (inverse of `facingFromYaw`). */
export function yawFromFacing(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/** Line-of-sight helper: samples are already cast; this only judges the range. */
export function hasLineOfSight(obstructionDistance: number | null, targetDistance: number): boolean {
  if (obstructionDistance === null) return true;
  return obstructionDistance > targetDistance - 0.35;
}
