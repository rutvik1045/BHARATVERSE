// Pure movement maths (GDD §13.4). Kept free of three/rapier so the feel
// numbers can be unit-tested without a GPU or a physics world.

export interface HorizontalVelocity {
  x: number;
  z: number;
}

export interface MoveIntent {
  /** -1..1, +1 = camera-right */
  x: number;
  /** -1..1, +1 = camera-forward */
  z: number;
  sprint: boolean;
}

export interface MovementTuning {
  walkSpeed: number;
  runSpeed: number;
  sprintSpeed: number;
  acceleration: number;
  deceleration: number;
  airControl: number;
}

export interface Axis2 {
  x: number;
  z: number;
}

/** Applies a radial deadzone with hysteresis (GDD §9.4). */
export function applyDeadzone(
  x: number,
  z: number,
  previousMagnitude: number,
  deadzone: number,
  hysteresis: number,
): { x: number; z: number; magnitude: number } {
  const magnitude = Math.hypot(x, z);
  const threshold = previousMagnitude > 0 ? deadzone - hysteresis : deadzone;
  if (magnitude <= threshold || magnitude === 0) {
    return { x: 0, z: 0, magnitude: 0 };
  }
  // Rescale so movement starts from 0 at the deadzone edge (no jump to speed).
  const scaled = Math.min(1, (magnitude - threshold) / (1 - threshold));
  const nx = (x / magnitude) * scaled;
  const nz = (z / magnitude) * scaled;
  return { x: nx, z: nz, magnitude: scaled };
}

/** Camera-relative direction. Yaw 0 = camera behind player looking down -Z. */
export function cameraRelativeDirection(x: number, z: number, yaw: number): Axis2 {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  // right = (cos, -sin), forward = (-sin, -cos)
  const wx = x * cos - z * sin;
  const wz = -x * sin - z * cos;
  const length = Math.hypot(wx, wz);
  if (length > 1) return { x: wx / length, z: wz / length };
  return { x: wx, z: wz };
}

export function maxSpeedFor(intent: MoveIntent, tuning: MovementTuning): number {
  const base = intent.sprint ? tuning.sprintSpeed : tuning.runSpeed;
  const magnitude = Math.min(1, Math.hypot(intent.x, intent.z));
  return base * magnitude;
}

/**
 * Frame-rate independent approach to a target velocity.
 * Grounded: full acceleration/deceleration. Airborne: scaled by airControl.
 */
export function stepHorizontal(
  current: HorizontalVelocity,
  direction: Axis2,
  maxSpeed: number,
  tuning: MovementTuning,
  dt: number,
  grounded: boolean,
): HorizontalVelocity {
  const targetX = direction.x * maxSpeed;
  const targetZ = direction.z * maxSpeed;
  const hasInput = direction.x !== 0 || direction.z !== 0;
  const control = grounded ? 1 : tuning.airControl;
  const rate = (hasInput ? tuning.acceleration : tuning.deceleration) * control;
  const maxDelta = rate * dt;

  const dx = targetX - current.x;
  const dz = targetZ - current.z;
  const distance = Math.hypot(dx, dz);

  if (distance <= maxDelta || distance === 0) {
    return { x: targetX, z: targetZ };
  }
  return {
    x: current.x + (dx / distance) * maxDelta,
    z: current.z + (dz / distance) * maxDelta,
  };
}

export type LocomotionState = 'idle' | 'walk' | 'run' | 'sprint' | 'jump' | 'fall' | 'land';

export function classifyLocomotion(
  speed: number,
  grounded: boolean,
  verticalVelocity: number,
  sprinting: boolean,
  tuning: MovementTuning,
): LocomotionState {
  if (!grounded) return verticalVelocity > 0.2 ? 'jump' : 'fall';
  if (speed < 0.15) return 'idle';
  if (speed < tuning.walkSpeed + 0.3) return 'walk';
  if (sprinting && speed > tuning.runSpeed + 0.2) return 'sprint';
  return 'run';
}

export function horizontalSpeed(v: HorizontalVelocity): number {
  return Math.hypot(v.x, v.z);
}

/** Seconds until a grounded player reaches top speed — used by the feel sheet. */
export function timeToTopSpeed(tuning: MovementTuning, sprint: boolean): number {
  const target = sprint ? tuning.sprintSpeed : tuning.runSpeed;
  return target / tuning.acceleration;
}
