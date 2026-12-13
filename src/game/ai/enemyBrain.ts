// GDD §7.4 — enemy finite state machine. Pure logic: perception booleans come
// in from the director, movement *intent* goes out. No Rapier, no three, so the
// whole state machine is unit-testable.
import { staggerDuration } from '../combat/combatMath';
import { yawFromFacing, type Point2 } from './perception';

export interface EnemyArchetype {
  id: string;
  name: string;
  hp: number;
  speed: number;
  damageLight: number;
  damageSpecial: number;
  windup: number;
  active: number;
  recovery: number;
  cooldown: number;
  reach: number;
  attackRange: number;
  aggroRange: number;
  staggerLight: number;
  staggerHeavy: number;
  xp: number;
  bodyColor: string;
  hoodColor: string;
  passive?: boolean;
}

export type EnemyState =
  | 'patrol'
  | 'suspicious'
  | 'investigate'
  | 'chase'
  | 'combatStance'
  | 'windup'
  | 'active'
  | 'recovery'
  | 'block'
  | 'stagger'
  | 'retreat'
  | 'search'
  | 'returnToPatrol'
  | 'dead';

export interface EnemyStepContext {
  /** Enemy position this tick (the director owns physics). */
  self: Point2;
  player: Point2;
  home: Point2;
  patrol: Point2[];
  distanceToPlayer: number;
  playerAlive: boolean;
  /** Cone + line-of-sight result from the director. */
  canSeePlayer: boolean;
  /** A heard noise this tick (sprint / combat / interaction). */
  hearing: Point2 | null;
  /** The player is in an attack windup or active window → block reaction. */
  playerAttacking: boolean;
  attackSlotAvailable: boolean;
  assistCooldownMultiplier: number;
}

export type EnemyEvent =
  | { type: 'strike'; damage: number }
  | { type: 'shout'; x: number; z: number }
  | { type: 'retreat' }
  | { type: 'returned' };

export interface AILoopTuning {
  suspiciousSec: number;
  investigateSec: number;
  chaseLossSec: number;
  searchSec: number;
  blockHoldSec: number;
  retreatSec: number;
}

export const DEFAULT_AI_LOOP: AILoopTuning = {
  suspiciousSec: 1.2,
  investigateSec: 3,
  chaseLossSec: 6,
  searchSec: 10,
  blockHoldSec: 1,
  retreatSec: 3,
};

const TICK = 30;
const ARRIVE_EPSILON = 0.45;

export class EnemyBrain {
  readonly archetype: EnemyArchetype;
  hp: number;
  state: EnemyState = 'patrol';
  frame = 0;
  cooldownTimer = 0;
  attackCount = 0;
  hasRetreated = false;
  composureStacks = 0;
  composureTimer = 0;
  /** Frames of the current stagger (exposed for the avatar's flinch pose). */
  staggerFrames = 0;
  lastKnown: Point2 = { x: 0, z: 0 };
  blocking = false;
  /** Unit movement intent for this tick, null to stand still. */
  move: Point2 | null = null;
  speedScale = 1;
  /** Facing intent (yaw), null to keep the current facing. */
  facing: number | null = null;
  /** "?" marker window for the placeholder avatar. */
  suspiciousMark = false;

  private readonly composureLimit: number;
  private readonly composureWindowSec: number;
  private readonly composureMultiplier: number;
  private readonly loop: AILoopTuning;
  private patrolIndex = 0;
  private pauseTimer = 0;
  private lostTimer = 0;
  private searchTimer = 0;
  private searchQueue: Point2[] = [];
  private defenceChecks = 0;

  constructor(
    archetype: EnemyArchetype,
    composure: { limit: number; windowSec: number; multiplier: number },
    loop: AILoopTuning = DEFAULT_AI_LOOP,
  ) {
    this.archetype = archetype;
    this.hp = archetype.hp;
    this.composureLimit = composure.limit;
    this.composureWindowSec = composure.windowSec;
    this.composureMultiplier = composure.multiplier;
    this.loop = loop;
  }

  get alive(): boolean {
    return this.state !== 'dead';
  }

  get isAttacking(): boolean {
    return this.state === 'windup' || this.state === 'active';
  }

  get inCombat(): boolean {
    return (
      this.state === 'chase' ||
      this.state === 'combatStance' ||
      this.state === 'windup' ||
      this.state === 'active' ||
      this.state === 'recovery' ||
      this.state === 'block' ||
      this.state === 'retreat'
    );
  }

  reset(home: Point2): void {
    this.hp = this.archetype.hp;
    this.state = 'patrol';
    this.frame = 0;
    this.cooldownTimer = 0;
    this.attackCount = 0;
    this.hasRetreated = false;
    this.composureStacks = 0;
    this.composureTimer = 0;
    this.lastKnown = { ...home };
    this.patrolIndex = 0;
    this.pauseTimer = 0;
    this.lostTimer = 0;
    this.searchTimer = 0;
    this.searchQueue = [];
    this.defenceChecks = 0;
    this.move = null;
    this.speedScale = 1;
    this.facing = null;
    this.blocking = false;
    this.suspiciousMark = false;
  }

  /** Group alert (§7.4): a shout makes allies suspicious of a position. */
  alertTo(x: number, z: number): void {
    if (!this.alive || this.archetype.passive || this.inCombat) return;
    this.lastKnown = { x, z };
    this.state = 'suspicious';
    this.frame = 0;
  }

  step(dt: number, ctx: EnemyStepContext): EnemyEvent[] {
    const events: EnemyEvent[] = [];
    const archetype = this.archetype;
    this.move = null;
    this.facing = null;
    this.speedScale = 1;
    this.suspiciousMark = false;

    if (this.state === 'dead' || archetype.passive) return events;

    if (this.composureTimer > 0) {
      this.composureTimer -= dt;
      if (this.composureTimer <= 0) this.composureStacks = 0;
    }
    if (this.cooldownTimer > 0) this.cooldownTimer -= dt;
    if (this.pauseTimer > 0) this.pauseTimer -= dt;

    const facePlayer = yawFromFacing(ctx.player.x - ctx.self.x, ctx.player.z - ctx.self.z);
    const faceStimulus = yawFromFacing(
      this.lastKnown.x - ctx.self.x,
      this.lastKnown.z - ctx.self.z,
    );

    switch (this.state) {
      case 'patrol': {
        if (ctx.canSeePlayer) {
          this.lastKnown = { ...ctx.player };
          this.enter('suspicious');
          events.push({ type: 'shout', x: ctx.player.x, z: ctx.player.z });
          break;
        }
        if (ctx.hearing) {
          this.lastKnown = { ...ctx.hearing };
          this.enter('suspicious');
          break;
        }
        this.patrolStep(ctx);
        break;
      }

      case 'suspicious': {
        this.frame += 1;
        this.suspiciousMark = true;
        this.facing = faceStimulus;
        if (ctx.canSeePlayer) {
          this.lastKnown = { ...ctx.player };
          if (ctx.distanceToPlayer <= 4) {
            this.enter('chase');
            break;
          }
        }
        if (this.frame >= this.loop.suspiciousSec * TICK) {
          this.enter('investigate');
        }
        break;
      }

      case 'investigate': {
        if (ctx.canSeePlayer) {
          this.lastKnown = { ...ctx.player };
          this.enter('chase');
          break;
        }
        this.frame += 1;
        if (this.moveTowards(ctx.self, this.lastKnown, 0.85)) {
          this.facing = faceStimulus;
        }
        if (this.frame >= this.loop.investigateSec * TICK) this.beginSearch();
        break;
      }

      case 'chase': {
        if (!ctx.playerAlive) {
          this.beginSearch();
          break;
        }
        if (ctx.canSeePlayer) {
          this.lastKnown = { ...ctx.player };
          this.lostTimer = 0;
        } else {
          this.lostTimer += dt;
        }
        if (this.lostTimer >= this.loop.chaseLossSec) {
          this.beginSearch();
          break;
        }
        this.moveTowards(ctx.self, this.lastKnown, 1);

        if (this.hp <= archetype.hp * 0.25 && !this.hasRetreated) {
          this.hasRetreated = true;
          this.enter('retreat');
          events.push({ type: 'retreat' });
          break;
        }

        if (this.tryBlock(ctx)) break;

        if (ctx.canSeePlayer && ctx.distanceToPlayer <= archetype.attackRange) {
          if (this.cooldownTimer <= 0 && ctx.attackSlotAvailable) {
            this.enter('windup');
            this.attackCount += 1;
          } else {
            this.enter('combatStance');
          }
          break;
        }
        if (ctx.canSeePlayer && ctx.distanceToPlayer <= archetype.attackRange * 1.15) {
          this.enter('combatStance');
        }
        break;
      }

      case 'combatStance': {
        if (!ctx.playerAlive) {
          this.beginSearch();
          break;
        }
        if (ctx.canSeePlayer) {
          this.lastKnown = { ...ctx.player };
          this.lostTimer = 0;
        } else {
          this.lostTimer += dt;
          if (this.lostTimer >= this.loop.chaseLossSec) {
            this.beginSearch();
            break;
          }
        }
        this.facing = facePlayer;

        if (this.hp <= archetype.hp * 0.25 && !this.hasRetreated) {
          this.hasRetreated = true;
          this.enter('retreat');
          events.push({ type: 'retreat' });
          break;
        }

        if (this.tryBlock(ctx)) break;

        if (
          ctx.distanceToPlayer <= archetype.attackRange &&
          this.cooldownTimer <= 0 &&
          ctx.attackSlotAvailable
        ) {
          this.enter('windup');
          this.attackCount += 1;
          break;
        }

        // Circle-strafe at the orbit distance instead of standing still.
        const radial = { x: ctx.player.x - ctx.self.x, z: ctx.player.z - ctx.self.z };
        const side = this.attackCount % 2 === 0 ? 1 : -1;
        const tangent = { x: -radial.z * side, z: radial.x * side };
        const length = Math.hypot(tangent.x, tangent.z) || 1;
        const retreatBias = ctx.distanceToPlayer < 2.2 ? -1 : 0;
        this.move = {
          x: tangent.x / length + (radial.x / (Math.hypot(radial.x, radial.z) || 1)) * retreatBias,
          z: tangent.z / length + (radial.z / (Math.hypot(radial.x, radial.z) || 1)) * retreatBias,
        };
        this.speedScale = 0.5;
        break;
      }

      case 'windup': {
        this.frame += 1;
        this.speedScale = 0.55;
        this.facing = facePlayer;
        if (ctx.distanceToPlayer > archetype.reach * 0.75) {
          this.moveTowards(ctx.self, ctx.player, 0.55);
        }
        if (this.frame >= archetype.windup) {
          this.state = 'active';
          this.frame = 0;
          const special = this.attackCount % 3 === 0;
          events.push({
            type: 'strike',
            damage: special ? archetype.damageSpecial : archetype.damageLight,
          });
        }
        break;
      }

      case 'active': {
        this.frame += 1;
        if (this.frame >= archetype.active) {
          this.state = 'recovery';
          this.frame = 0;
        }
        break;
      }

      case 'recovery': {
        this.frame += 1;
        if (this.frame >= archetype.recovery) {
          this.cooldownTimer = archetype.cooldown * ctx.assistCooldownMultiplier;
          this.enter('combatStance');
        }
        break;
      }

      case 'block': {
        this.blocking = true;
        this.frame -= 1;
        this.facing = facePlayer;
        if (this.frame <= 0) {
          this.blocking = false;
          this.enter('combatStance');
        }
        break;
      }

      case 'retreat': {
        this.frame -= 1;
        const away = { x: ctx.self.x - ctx.player.x, z: ctx.self.z - ctx.player.z };
        const length = Math.hypot(away.x, away.z) || 1;
        this.move = { x: away.x / length, z: away.z / length };
        this.speedScale = 0.8;
        this.facing = facePlayer;
        if (this.frame <= 0) this.enter('combatStance');
        break;
      }

      case 'stagger': {
        this.frame -= 1;
        if (this.frame <= 0) {
          this.enter(this.lostTimer >= this.loop.chaseLossSec ? 'search' : 'chase');
        }
        break;
      }

      case 'search': {
        this.searchTimer += dt;
        if (ctx.canSeePlayer) {
          this.lastKnown = { ...ctx.player };
          this.enter('chase');
          break;
        }
        if (this.searchQueue.length > 0) {
          if (this.moveTowards(ctx.self, this.searchQueue[0], 0.8)) {
            this.searchQueue.shift();
            this.pauseTimer = 1.5;
          }
        } else if (this.pauseTimer <= 0) {
          this.facing = faceStimulus;
        }
        if (this.searchTimer >= this.loop.searchSec) this.enter('returnToPatrol');
        break;
      }

      case 'returnToPatrol': {
        this.hp = Math.min(archetype.hp, this.hp + 2 * dt);
        if (ctx.canSeePlayer) {
          this.lastKnown = { ...ctx.player };
          this.enter('chase');
          break;
        }
        if (this.moveTowards(ctx.self, ctx.home, 0.55)) {
          this.enter('patrol');
          events.push({ type: 'returned' });
        }
        break;
      }

      default:
        break;
    }

    return events;
  }

  /** Applies a player hit. Returns true when this hit killed the enemy. */
  applyHit(damage: number, stagger: { light: number; heavy: number }, heavy: boolean): boolean {
    if (this.state === 'dead') return false;

    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0) {
      this.state = 'dead';
      this.move = null;
      this.blocking = false;
      return true;
    }

    this.composureStacks += 1;
    this.composureTimer = this.composureWindowSec;
    const base = heavy ? stagger.heavy : stagger.light;
    this.staggerFrames = staggerDuration(
      base,
      this.composureStacks > this.composureLimit ? this.composureLimit : 0,
      this.composureLimit,
      this.composureMultiplier,
    );

    this.state = 'stagger';
    this.frame = this.staggerFrames;
    this.blocking = false;
    this.cooldownTimer = Math.max(this.cooldownTimer, 0.15);
    return false;
  }

  /** True when the current active window can actually reach the player. */
  canReach(distanceToPlayer: number): boolean {
    return distanceToPlayer <= this.archetype.reach + 0.25;
  }

  private enter(state: EnemyState): void {
    this.state = state;
    this.frame = 0;
    this.move = null;
    this.blocking = state === 'block';
    if (state === 'block') this.frame = Math.round(this.loop.blockHoldSec * TICK);
    if (state === 'retreat') this.frame = Math.round(this.loop.retreatSec * TICK);
    if (state === 'search') {
      this.searchTimer = 0;
      this.searchQueue = [
        { ...this.lastKnown },
        { x: this.lastKnown.x + 2.5, z: this.lastKnown.z },
      ];
    }
  }

  private patrolStep(ctx: EnemyStepContext): void {
    if (ctx.patrol.length === 0) return;
    if (this.pauseTimer > 0) {
      this.facing = this.patrolIndex % 2 === 0 ? 0.6 : -0.6;
      return;
    }
    const target = ctx.patrol[this.patrolIndex % ctx.patrol.length];
    if (this.moveTowards(ctx.self, target, 0.45)) {
      this.patrolIndex = (this.patrolIndex + 1) % ctx.patrol.length;
      this.pauseTimer = 2 + (this.patrolIndex % 3);
    }
  }

  /**
   * §7.4 block reaction: "25% chance" at normal difficulty. The cadence is
   * deterministic (every 4th defensive read) so automated runs stay
   * reproducible; the PHASE-06 report records the substitution.
   */
  private tryBlock(ctx: EnemyStepContext): boolean {
    if (!this.archetype.passive && ctx.playerAttacking && ctx.distanceToPlayer <= 2.4) {
      this.defenceChecks += 1;
      if (this.defenceChecks % 4 === 0) {
        this.enter('block');
        return true;
      }
    }
    return false;
  }

  private beginSearch(): void {
    this.lostTimer = 0;
    this.enter('search');
  }

  /** True when the self position is within arrival distance of the target. */
  private moveTowards(from: Point2, target: Point2, speedScale: number): boolean {
    const dx = target.x - from.x;
    const dz = target.z - from.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= ARRIVE_EPSILON) return true;
    this.move = { x: dx / distance, z: dz / distance };
    this.speedScale = speedScale;
    return false;
  }
}
