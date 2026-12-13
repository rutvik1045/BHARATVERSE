// Cross-module runtime snapshot. Written by the game systems, read by the
// render/UI bridges. Deliberately plain objects: React never re-renders per frame.
import { Vector3 } from 'three';

import type { LocomotionState } from './player/movement';

export const playerRuntime = {
  position: new Vector3(),
  feetY: 0,
  yaw: 0,
  speed: 0,
  state: 'idle' as LocomotionState,
  grounded: true,
  verticalVelocity: 0,
  sprintSeconds: 0,
  update(
    pos: Vector3,
    yaw: number,
    speed: number,
    state: LocomotionState,
    grounded: boolean,
    sprintSeconds: number,
  ): void {
    this.position.copy(pos);
    this.feetY = pos.y;
    this.yaw = yaw;
    this.speed = speed;
    this.state = state;
    this.grounded = grounded;
    this.sprintSeconds = sprintSeconds;
  },
};

/**
 * Read-only combat snapshot for placeholder visuals. Written by CombatDirector
 * on the logic tick, read by PlayerAvatar/EnemyAvatar in the render loop.
 */
export type CombatVisualState = 'idle' | 'attacking' | 'dodging' | 'blocking' | 'hurt' | 'dead';

export const combatRuntime = {
  state: 'idle' as CombatVisualState,
  phase: 'none' as 'none' | 'windup' | 'active' | 'recovery',
  moveProgress: 0,
  blocking: false,
  winded: false,
};

export const cameraRuntime = {
  yaw: 0,
  pitch: 14,
  distance: 4.2,
  /** 0..1 impulse consumed by the camera rig (screen-shake toggle honours it). */
  shake: 0,
};

export const loopRuntime = {
  logicTicks: 0,
  ticksPerSecond: 0,
  lastStepMs: 0,
  stepsThisSecond: 0,
  secondTimer: 0,
};

export const gateFlags = {
  /** Set true once the zone's colliders have been registered. */
  zoneReady: false,
};
