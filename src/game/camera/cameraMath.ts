// Camera maths from GDD §13.5, pure and testable.

export const DEG2RAD = Math.PI / 180;

export function clampPitch(pitchDeg: number, minDeg: number, maxDeg: number): number {
  return Math.min(maxDeg, Math.max(minDeg, pitchDeg));
}

/** Offset from the look pivot to the camera (yaw 0 → behind the player, +Z). */
export function cameraOffset(
  yaw: number,
  pitchDeg: number,
  distance: number,
): { x: number; y: number; z: number } {
  const pitch = pitchDeg * DEG2RAD;
  const cosPitch = Math.cos(pitch);
  return {
    x: Math.sin(yaw) * cosPitch * distance,
    y: Math.sin(pitch) * distance,
    z: Math.cos(yaw) * cosPitch * distance,
  };
}

/** Wall-clipped distance: pull in by the probe radius, never below the floor. */
export function resolveCameraDistance(
  requested: number,
  hitDistance: number | null,
  probeRadius: number,
  minDistance: number,
): number {
  if (hitDistance === null) return requested;
  return Math.max(minDistance, Math.min(requested, hitDistance - probeRadius));
}

/** Smoothing factor for exp damping — frame-rate independent. */
export function dampFactor(stiffness: number, dt: number): number {
  return 1 - Math.exp(-stiffness * dt);
}

/** Sprint FOV kick only after `delay` seconds of sustained sprint (§13.5). */
export function sprintFov(
  baseFov: number,
  bonus: number,
  sprintHeldSeconds: number,
  delay: number,
): number {
  return sprintHeldSeconds >= delay ? baseFov + bonus : baseFov;
}

export function zoomClamp(distance: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, distance));
}
