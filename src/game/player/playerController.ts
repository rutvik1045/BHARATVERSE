// GDD §13.4 — kinematic capsule character controller on Rapier.
// Logic runs on the fixed 30 Hz tick; this class owns only transient state.
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';

import type { Tuning } from '../../utils/contentSchema';
import type { PhysicsWorld } from '../physics/world';
import { JumpBuffer } from './jumpBuffer';
import {
  cameraRelativeDirection,
  classifyLocomotion,
  horizontalSpeed,
  maxSpeedFor,
  stepHorizontal,
  type HorizontalVelocity,
  type LocomotionState,
} from './movement';

export interface TickCommand {
  x: number;
  z: number;
  sprint: boolean;
  jump: boolean;
  cameraYaw: number;
  /** Dodge impulse in world units per second (combat supplied). */
  externalX?: number;
  externalZ?: number;
}

const UP = new Vector3(0, 1, 0);
const DEG2RAD = Math.PI / 180;

function shortestAngleDelta(from: number, to: number): number {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export class PlayerController {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly physics: PhysicsWorld;
  private readonly tuning: Tuning;
  private readonly centerOffset: number;
  private horizontal: HorizontalVelocity = { x: 0, z: 0 };
  private verticalVelocity = 0;
  private readonly jumpBuffer: JumpBuffer;

  position = new Vector3();
  facingYaw = 0;
  grounded = true;
  speed = 0;
  state: LocomotionState = 'idle';
  sprintHeldSeconds = 0;
  jumpFramesRemaining = 0;

  constructor(world: PhysicsWorld, spawn: [number, number, number], tuning: Tuning) {
    this.tuning = tuning;
    this.physics = world;
    const radius = tuning.player.capsuleRadius;
    const height = tuning.player.capsuleHeight;
    const halfHeight = Math.max(0.05, (height - 2 * radius) / 2);
    this.centerOffset = halfHeight + radius;

    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawn[0],
      spawn[1] + this.centerOffset,
      spawn[2],
    );
    this.body = world.rapier.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.capsule(halfHeight, radius)
      .setFriction(0)
      .setRestitution(0);
    this.collider = world.rapier.createCollider(colliderDesc, this.body);

    this.controller = world.rapier.createCharacterController(0.02);
    this.controller.setUp(UP);
    this.controller.setApplyImpulsesToDynamicBodies(true);
    this.controller.enableAutostep(tuning.player.stepHeight, 0.2, true);
    this.controller.enableSnapToGround(tuning.player.snapToGround);
    this.controller.setMaxSlopeClimbAngle(tuning.player.slopeMaxDeg * DEG2RAD);
    this.controller.setMinSlopeSlideAngle(30 * DEG2RAD);
    this.controller.setCharacterMass(70);

    this.jumpBuffer = new JumpBuffer(tuning.input.bufferFrames);
    this.position.set(spawn[0], spawn[1], spawn[2]);
  }

  reset(spawn: [number, number, number]): void {
    const target = { x: spawn[0], y: spawn[1] + this.centerOffset, z: spawn[2] };
    this.body.setTranslation(target, true);
    // Clear any queued kinematic target from the previous tick, otherwise the
    // next world.step() yanks the capsule back to the old spot.
    this.body.setNextKinematicTranslation(target);
    // Kinematic teleports must refresh the broad phase immediately, or the next
    // controller solve runs against the capsule's previous position.
    this.physics.rapier.propagateModifiedBodyPositionsToColliders();
    this.physics.rapier.updateSceneQueries();
    this.horizontal = { x: 0, z: 0 };
    this.verticalVelocity = 0;
    this.position.set(spawn[0], spawn[1], spawn[2]);
    this.facingYaw = 0;
    this.grounded = true;
    this.state = 'idle';
    this.speed = 0;
    this.sprintHeldSeconds = 0;
  }

  /** Teleport to a checkpoint, clamped by the caller (GDD §12.2). */
  teleport(x: number, feetY: number, z: number): void {
    this.reset([x, feetY, z]);
  }

  step(dt: number, cmd: TickCommand): void {
    const playerTuning = this.tuning.player;

    if (cmd.jump) this.jumpBuffer.press();

    const direction = cameraRelativeDirection(cmd.x, cmd.z, cmd.cameraYaw);
    const maxSpeed = maxSpeedFor({ x: cmd.x, z: cmd.z, sprint: cmd.sprint }, playerTuning);

    this.horizontal = stepHorizontal(
      this.horizontal,
      direction,
      maxSpeed,
      playerTuning,
      dt,
      this.grounded,
    );

    if (this.jumpBuffer.consumeIfReady(this.grounded)) {
      this.verticalVelocity = playerTuning.jumpVelocity;
      this.grounded = false;
    }

    this.verticalVelocity = Math.max(
      playerTuning.maxFallSpeed,
      this.verticalVelocity + playerTuning.gravity * dt,
    );

    const movement = {
      x: (this.horizontal.x + (cmd.externalX ?? 0)) * dt,
      y: this.verticalVelocity * dt,
      z: (this.horizontal.z + (cmd.externalZ ?? 0)) * dt,
    };

    this.controller.computeColliderMovement(this.collider, movement);
    const corrected = this.controller.computedMovement();

    // §19.1 slope contract: 45° walks, 46° blocks. Rapier's own climb limit is
    // documented but does not stop this controller once the capsule is on the
    // face, so the slope limit is enforced from the reported contact normals.
    const maxClimbCosine = Math.cos(playerTuning.slopeMaxDeg * DEG2RAD) - 0.002;
    let steepX = 0;
    let steepZ = 0;
    let onSteepFace = false;
    const collisions = this.controller.numComputedCollisions();
    for (let i = 0; i < collisions; i++) {
      const collision = this.controller.computedCollision(i);
      if (!collision) continue;
      const normal = collision.normal1;
      if (normal.y > 0.01 && normal.y < maxClimbCosine) {
        const length = Math.hypot(normal.x, normal.z) || 1;
        steepX = normal.x / length;
        steepZ = normal.z / length;
        onSteepFace = true;
      }
    }

    let moveX = corrected.x;
    let moveY = corrected.y;
    let moveZ = corrected.z;

    // Rapier reports capsule-vs-ledge contacts with diagonal normals, so a
    // 0.3 m step looks exactly like a 60° wall from the normal alone. Probe the
    // surface ahead: if its top is within stepHeight of the feet it is a step,
    // not a wall, and the controller may climb it.
    const climbableStep = onSteepFace ? this.steppableAhead() : false;

    if (onSteepFace && !climbableStep) {
      // Kill the velocity pushing into the face, and never ride it upward.
      const intoFace = this.horizontal.x * steepX + this.horizontal.z * steepZ;
      if (intoFace < 0) {
        this.horizontal.x -= intoFace * steepX;
        this.horizontal.z -= intoFace * steepZ;
      }
      if (moveY > 0) {
        moveX = 0;
        moveY = 0;
        moveZ = 0;
      }
      this.verticalVelocity = Math.min(this.verticalVelocity, 0);
    }

    const translation = this.body.translation();
    this.body.setNextKinematicTranslation({
      x: translation.x + moveX,
      y: translation.y + moveY,
      z: translation.z + moveZ,
    });

    this.grounded = this.controller.computedGrounded();
    if (this.grounded && this.verticalVelocity < 0) this.verticalVelocity = 0;

    this.speed = horizontalSpeed(this.horizontal);
    this.state = classifyLocomotion(
      this.speed,
      this.grounded,
      this.verticalVelocity,
      cmd.sprint,
      playerTuning,
    );

    // Facing follows movement; in the air keep the last facing (no mid-air spin).
    if (this.speed > 0.25) {
      const targetYaw = Math.atan2(-this.horizontal.x, -this.horizontal.z);
      const delta = shortestAngleDelta(this.facingYaw, targetYaw);
      this.facingYaw += delta * Math.min(1, dt * 14);
    }

    const movingForward = Math.abs(cmd.z) > 0.3;
    if (cmd.sprint && movingForward && this.grounded) {
      this.sprintHeldSeconds += dt;
    } else {
      this.sprintHeldSeconds = 0;
    }

    this.jumpBuffer.tick();
    this.jumpFramesRemaining = this.jumpBuffer.framesRemaining;
  }

  /** Combat auto-face: turn the capsule toward a world direction. */
  /** True when the obstacle ahead tops out within stepHeight of the feet. */
  private steppableAhead(): boolean {
    const dirLength = Math.hypot(this.horizontal.x, this.horizontal.z);
    if (dirLength < 0.1) return false;
    const body = this.body.translation();
    const feet = body.y - this.centerOffset;
    const probeX = body.x + (this.horizontal.x / dirLength) * 0.55;
    const probeZ = body.z + (this.horizontal.z / dirLength) * 0.55;
    const originY = feet + this.tuning.player.stepHeight + 0.15;
    const hit = this.physics.castRay(
      new Vector3(probeX, originY, probeZ),
      new Vector3(0, -1, 0),
      this.tuning.player.stepHeight + 0.2,
      this.collider,
    );
    if (!hit) return false;
    const topY = originY - hit.toi;
    return topY > feet + 0.03 && topY <= feet + this.tuning.player.stepHeight + 0.02;
  }

  faceTowards(dx: number, dz: number): void {
    if (Math.hypot(dx, dz) < 0.001) return;
    this.facingYaw = Math.atan2(-dx, -dz);
  }

  /** Called after world.step() so the render transform matches physics exactly. */
  sync(): void {
    const translation = this.body.translation();
    this.position.set(translation.x, translation.y - this.centerOffset, translation.z);
  }

  /** Deep water / out-of-bounds guard (§7.1): true when the player is below the reset plane. */
  isBelow(y: number): boolean {
    return this.position.y < y;
  }
}
