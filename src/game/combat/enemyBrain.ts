// GDD §7.4 — enemy FSM, Phase 5 base behaviours. Full perception, search and
// group alert land in Phase 6; this is the readable combat loop the slice needs.
import { staggerDuration } from './combatMath';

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
  | 'idle'
  | 'chase'
  | 'windup'
  | 'active'
  | 'recovery'
  | 'stagger'
  | 'retreat'
  | 'dead';

export interface EnemyStepContext {
  distanceToPlayer: number;
  playerAlive: boolean;
  assistCooldownMultiplier: number;
  /** False when the encounter already has its maximum attackers committed. */
  attackSlotAvailable: boolean;
}

export type EnemyEvent =
  | { type: 'strike'; damage: number }
  | { type: 'died'; xp: number }
  | { type: 'retreat' };

const RETREAT_FRAMES = 90;

export class EnemyBrain {
  readonly archetype: EnemyArchetype;
  hp: number;
  state: EnemyState = 'idle';
  frame = 0;
  cooldownTimer = 0;
  staggerFrames = 0;
  attackCount = 0;
  hasRetreated = false;
  composureStacks = 0;
  composureTimer = 0;
  private readonly composureLimit: number;
  private readonly composureWindowSec: number;
  private readonly composureMultiplier: number;

  constructor(
    archetype: EnemyArchetype,
    composure: { limit: number; windowSec: number; multiplier: number },
  ) {
    this.archetype = archetype;
    this.hp = archetype.hp;
    this.composureLimit = composure.limit;
    this.composureWindowSec = composure.windowSec;
    this.composureMultiplier = composure.multiplier;
  }

  get alive(): boolean {
    return this.state !== 'dead';
  }

  get isAttacking(): boolean {
    return this.state === 'windup' || this.state === 'active';
  }

  reset(): void {
    this.hp = this.archetype.hp;
    this.state = 'idle';
    this.frame = 0;
    this.cooldownTimer = 0;
    this.attackCount = 0;
    this.hasRetreated = false;
    this.composureStacks = 0;
    this.composureTimer = 0;
  }

  step(dt: number, ctx: EnemyStepContext): EnemyEvent[] {
    const events: EnemyEvent[] = [];
    const archetype = this.archetype;

    if (this.state === 'dead' || archetype.passive) return events;

    if (this.composureTimer > 0) {
      this.composureTimer -= dt;
      if (this.composureTimer <= 0) this.composureStacks = 0;
    }
    if (this.cooldownTimer > 0) this.cooldownTimer -= dt;

    switch (this.state) {
      case 'idle': {
        if (ctx.playerAlive && ctx.distanceToPlayer <= archetype.aggroRange) {
          this.state = 'chase';
        }
        break;
      }

      case 'chase': {
        if (!ctx.playerAlive || ctx.distanceToPlayer > archetype.aggroRange * 1.6) {
          this.state = 'idle';
          break;
        }
        if (this.hp <= archetype.hp * 0.25 && !this.hasRetreated) {
          this.hasRetreated = true;
          this.state = 'retreat';
          this.frame = RETREAT_FRAMES;
          events.push({ type: 'retreat' });
          break;
        }
        if (
          ctx.distanceToPlayer <= archetype.attackRange &&
          this.cooldownTimer <= 0 &&
          ctx.attackSlotAvailable
        ) {
          this.state = 'windup';
          this.frame = 0;
          this.attackCount += 1;
        }
        break;
      }

      case 'windup': {
        this.frame += 1;
        if (this.frame >= archetype.windup) {
          // First active frame: the strike resolves here, exactly windup ticks
          // after the telegraph appeared.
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
          this.state = 'chase';
          this.frame = 0;
          this.cooldownTimer = archetype.cooldown * ctx.assistCooldownMultiplier;
        }
        break;
      }

      case 'stagger': {
        this.frame -= 1;
        if (this.frame <= 0) {
          this.state = 'chase';
          this.frame = 0;
        }
        break;
      }

      case 'retreat': {
        this.frame -= 1;
        if (this.frame <= 0) {
          this.state = 'chase';
          this.frame = 0;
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
      return true;
    }

    this.composureStacks += 1;
    this.composureTimer = this.composureWindowSec;
    const base = heavy ? stagger.heavy : stagger.light;
    // Composure (§7.3): from the Nth stagger in the window onward, resist.
    this.staggerFrames = staggerDuration(
      base,
      this.composureStacks > this.composureLimit ? this.composureLimit : 0,
      this.composureLimit,
      this.composureMultiplier,
    );

    // A hit interrupts windup/active; that is the player's punish window.
    this.state = 'stagger';
    this.frame = this.staggerFrames;
    this.cooldownTimer = Math.max(this.cooldownTimer, 0.15);
    return false;
  }

  /** True when the current active window can actually reach the player. */
  canReach(distanceToPlayer: number): boolean {
    return distanceToPlayer <= this.archetype.reach + 0.25;
  }
}
