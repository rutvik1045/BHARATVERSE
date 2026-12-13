// GDD §7.5 — NPC behaviour. NPCs are non-combatants: they idle, walk their
// waypoint loop, look at the player and bark. Pure logic, no Rapier/three.
import { yawFromFacing, type Point2 } from '../ai/perception';

export type NpcState = 'idle' | 'walk' | 'observe' | 'busy';

export interface NpcDefinition {
  home: Point2;
  anchorFacing: number;
  waypoints: Point2[];
  walkSpeed: number;
  observe: boolean;
  idleLookAroundSec: number;
}

export interface NpcStepContext {
  self: Point2;
  player: Point2;
  distanceToPlayer: number;
  /** Hostile combat happening nearby — triggers the "combatNearby" bark. */
  combatNearby: boolean;
  /** The player is swinging next to this NPC — triggers the "stop it" bark. */
  playerAttacking: boolean;
  /** Dialogue is open (or the NPC is otherwise held still). */
  busy: boolean;
}

export type NpcBarkKey = 'combatNearby' | 'stop' | 'idle';
export type NpcEvent = { type: 'bark'; key: NpcBarkKey };

const ARRIVE_EPSILON = 0.25;

export class NpcBrain {
  state: NpcState = 'idle';
  facing: number;
  move: Point2 | null = null;
  private readonly def: NpcDefinition;
  private waypointIndex = 0;
  private pauseTimer = 0;
  private clock = 0;
  private combatBarkCooldown = 0;
  private stopBarkCooldown = 0;
  private greeted = false;

  constructor(definition: NpcDefinition) {
    this.def = definition;
    this.facing = definition.anchorFacing;
  }

  get walkSpeed(): number {
    return this.def.walkSpeed;
  }

  reset(): void {
    this.state = 'idle';
    this.facing = this.def.anchorFacing;
    this.move = null;
    this.waypointIndex = 0;
    this.pauseTimer = 0;
    this.clock = 0;
    this.combatBarkCooldown = 0;
    this.stopBarkCooldown = 0;
    this.greeted = false;
  }

  step(dt: number, ctx: NpcStepContext): NpcEvent[] {
    const events: NpcEvent[] = [];
    this.move = null;
    this.clock += dt;
    if (this.combatBarkCooldown > 0) this.combatBarkCooldown -= dt;
    if (this.stopBarkCooldown > 0) this.stopBarkCooldown -= dt;

    const facePlayer = yawFromFacing(
      ctx.player.x - ctx.self.x,
      ctx.player.z - ctx.self.z,
    );

    if (ctx.busy) {
      this.state = 'busy';
      if (ctx.distanceToPlayer <= 4) this.facing = facePlayer;
      return events;
    }

    // Sword swung at a non-combatant: step back verbally, never take damage.
    if (ctx.playerAttacking && ctx.distanceToPlayer <= 2.6) {
      this.state = 'observe';
      this.facing = facePlayer;
      if (this.stopBarkCooldown <= 0) {
        this.stopBarkCooldown = 8;
        events.push({ type: 'bark', key: 'stop' });
      }
      return events;
    }

    if (this.def.observe && ctx.distanceToPlayer <= 5) {
      this.state = 'observe';
      this.facing = facePlayer;
      if (!this.greeted && ctx.distanceToPlayer <= 3.5) {
        this.greeted = true;
        events.push({ type: 'bark', key: 'idle' });
      }
    } else {
      this.greeted = false;
      this.walkStep(dt, ctx);
    }

    if (ctx.combatNearby) {
      this.facing = facePlayer;
      if (this.combatBarkCooldown <= 0) {
        this.combatBarkCooldown = 20;
        events.push({ type: 'bark', key: 'combatNearby' });
      }
    }

    return events;
  }

  private walkStep(dt: number, ctx: NpcStepContext): void {
    if (this.def.waypoints.length === 0) {
      this.state = 'idle';
      // Look-around: slow sway around the anchor facing.
      this.facing = this.def.anchorFacing + Math.sin(this.clock * (Math.PI * 2 / this.def.idleLookAroundSec)) * 0.35;
      return;
    }
    if (this.pauseTimer > 0) {
      this.pauseTimer -= dt;
      this.state = 'idle';
      this.facing = this.def.anchorFacing + Math.sin(this.clock * 1.4) * 0.2;
      return;
    }
    const target = this.def.waypoints[this.waypointIndex % this.def.waypoints.length];
    const dx = target.x - ctx.self.x;
    const dz = target.z - ctx.self.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= ARRIVE_EPSILON) {
      this.waypointIndex = (this.waypointIndex + 1) % this.def.waypoints.length;
      this.pauseTimer = 0.8;
      this.state = 'idle';
      return;
    }
    this.state = 'walk';
    this.move = { x: dx / distance, z: dz / distance };
    this.facing = yawFromFacing(this.move.x, this.move.z);
  }
}
