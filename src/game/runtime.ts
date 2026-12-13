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

export const cameraRuntime = {
  yaw: 0,
  pitch: 14,
  distance: 4.2,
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
