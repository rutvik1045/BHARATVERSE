// GDD §7.3 — player combat state machine. Pure logic on the 30 Hz tick:
// no Rapier, no three, no DOM. CombatSystem turns its events into hits/VFX.
import {
  applyXp,
  dodgeIsComplete,
  inChainWindow,
  isDodgeInvulnerable,
  phaseForFrame,
  windedRecovered,
  xpToNextLevel,
  type BlockFrameData,
  type DodgeFrameData,
  type MoveFrameData,
} from './combatMath';

export type CombatState = 'idle' | 'attacking' | 'dodging' | 'blocking' | 'hurt' | 'dead';

export interface CombatTuning {
  hpMax: number;
  hpPerLevel: number;
  staminaMax: number;
  healthRegen: number;
  healthRegenDelay: number;
  staminaRegen: number;
  staminaRegenDelay: number;
  windedRecoveryThreshold: number;
  inputBufferFrames: number;
  assistDamageMultiplier: number;
  assistCooldownMultiplier: number;
  levelXpTable: number[];
  xpSwordBonusLevel: number;
}

export interface PlayerCombatConfig {
  moves: Record<'light1' | 'light2' | 'light3' | 'heavy' | 'sprintAttack', MoveFrameData>;
  dodge: DodgeFrameData;
  block: BlockFrameData;
  tuning: CombatTuning;
}

export interface CombatIntent {
  light: boolean;
  heavy: boolean;
  dodge: boolean;
  blockHeld: boolean;
  sprinting: boolean;
  moving: boolean;
  /** Unit facing of the player in world space. */
  facingX: number;
  facingZ: number;
  /** Raw movement input direction (unit or zero). */
  moveX: number;
  moveZ: number;
}

export type CombatEvent =
  | { type: 'active'; move: MoveFrameData; swingId: number }
  | { type: 'dodgeStart'; x: number; z: number }
  | { type: 'blocked'; staminaCost: number }
  | { type: 'guardBreak' }
  | { type: 'denied'; reason: 'stamina' | 'winded' }
  | { type: 'hurt'; amount: number; hp: number }
  | { type: 'died' }
  | { type: 'levelUp'; level: number }
  | { type: 'xp'; amount: number };

const TICK_HZ = 30;
const HURT_FRAMES = 12;
const COMBO_TIMEOUT_FRAMES = 22;

export class PlayerCombat {
  state: CombatState = 'idle';
  hp: number;
  hpMax: number;
  stamina: number;
  staminaMax: number;
  level = 1;
  xp = 0;
  winded = false;
  hitStopFrames = 0;
  invulnerable = false;
  blocking = false;
  blockingHeld = false;
  move: MoveFrameData | null = null;
  moveFrame = 0;
  comboStep = 0;
  swingId = 0;
  dodgeVelocity = { x: 0, z: 0 };
  events: CombatEvent[] = [];
  secondsSinceDamage = 999;
  secondsSinceStaminaSpend = 999;
  private tick = 0;
  private stateFrame = 0;
  private queuedLightAt = -999;
  private queuedHeavyAt = -999;
  private queuedDodgeAt = -999;
  private lastDodgeTick = -999;
  private dodgeStreak = 0;
  private comboIdleFrames = 0;
  private readonly config: PlayerCombatConfig;

  constructor(config: PlayerCombatConfig) {
    this.config = config;
    this.hpMax = config.tuning.hpMax;
    this.hp = this.hpMax;
    this.staminaMax = config.tuning.staminaMax;
    this.stamina = this.staminaMax;
  }

  get xpToNext(): number {
    return xpToNextLevel(this.level, this.config.tuning.levelXpTable);
  }

  get damageBonus(): number {
    return this.level >= this.config.tuning.xpSwordBonusLevel ? 1 : 0;
  }

  get windedThreshold(): number {
    return this.config.tuning.windedRecoveryThreshold;
  }

  queueInput(input: { light?: boolean; heavy?: boolean; dodge?: boolean }): void {
    if (input.light) this.queuedLightAt = this.tick;
    if (input.heavy) this.queuedHeavyAt = this.tick;
    if (input.dodge) this.queuedDodgeAt = this.tick;
  }

  private buffered(at: number): boolean {
    return this.tick - at <= this.config.tuning.inputBufferFrames;
  }

  private spend(cost: number): void {
    this.stamina = Math.max(0, this.stamina - cost);
    this.secondsSinceStaminaSpend = 0;
    if (this.stamina <= 0) this.winded = true;
  }

  private denied(reason: 'stamina' | 'winded'): void {
    this.events.push({ type: 'denied', reason });
    // §7.3/§19.3-5: a stamina denial *is* the winded state — no attack until
    // stamina climbs back to the threshold.
    if (reason === 'stamina' || this.stamina <= 0) this.winded = true;
  }

  private startMove(id: keyof PlayerCombatConfig['moves']): boolean {
    const move = this.config.moves[id];
    if (!move) return false;
    if (this.winded && !windedRecovered(this.stamina, this.config.tuning.windedRecoveryThreshold)) {
      this.denied('winded');
      return false;
    }
    if (this.stamina < move.stamina) {
      this.denied('stamina');
      return false;
    }
    this.spend(move.stamina);
    this.state = 'attacking';
    this.blocking = false;
    this.move = move;
    this.moveFrame = 0;
    this.stateFrame = 0;
    this.swingId += 1;
    this.comboStep = move.comboIndex;
    this.comboIdleFrames = 0;
    this.dodgeVelocity.x = 0;
    this.dodgeVelocity.z = 0;
    return true;
  }

  private startNextLight(): boolean {
    const next =
      this.comboStep === 1 ? 'light2' : this.comboStep === 2 ? 'light3' : 'light1';
    return this.startMove(next);
  }

  private startDodge(intent: CombatIntent): boolean {
    const dodge = this.config.dodge;
    // Dodging stays available while winded: it is the defensive way out.
    const repeat = this.tick - this.lastDodgeTick <= dodge.repeatWindowFrames;
    this.dodgeStreak = repeat ? this.dodgeStreak + 1 : 0;
    const cost = dodge.stamina * (this.dodgeStreak >= 1 ? 1 + dodge.repeatPenaltyPct / 100 : 1);
    if (this.stamina < cost) {
      this.denied('stamina');
      return false;
    }
    this.spend(cost);
    this.lastDodgeTick = this.tick;

    let dirX = intent.moveX;
    let dirZ = intent.moveZ;
    const magnitude = Math.hypot(dirX, dirZ);
    if (magnitude < 0.2) {
      // No directional input → roll backwards (readable, never into the enemy).
      dirX = -intent.facingX;
      dirZ = -intent.facingZ;
    } else {
      dirX /= magnitude;
      dirZ /= magnitude;
    }

    const activeSeconds = (dodge.windup + dodge.iFrames) / TICK_HZ;
    const speed = dodge.distance / activeSeconds;
    this.dodgeVelocity.x = dirX * speed;
    this.dodgeVelocity.z = dirZ * speed;

    this.state = 'dodging';
    this.blocking = false;
    this.move = null;
    this.stateFrame = 0;
    this.invulnerable = false;
    this.events.push({ type: 'dodgeStart', x: dirX, z: dirZ });
    return true;
  }

  /** Called by the hit system when a swing first connects with an enemy. */
  registerHit(hitStopFrames: number): void {
    this.hitStopFrames = Math.max(this.hitStopFrames, hitStopFrames);
  }

  addXp(amount: number): void {
    if (amount <= 0) return;
    this.events.push({ type: 'xp', amount });
    const result = applyXp({ level: this.level, xp: this.xp }, amount, this.config.tuning.levelXpTable);
    this.level = result.level;
    this.xp = result.xp;
    if (result.leveledUp) {
      this.hpMax = this.config.tuning.hpMax + (this.level - 1) * this.config.tuning.hpPerLevel;
      this.hp = this.hpMax;
      this.events.push({ type: 'levelUp', level: this.level });
    }
  }

  /**
   * Damage from an enemy. Blocking negates the hit and costs stamina; dodge
   * i-frames negate it entirely (§7.3).
   */
  takeDamage(rawAmount: number, blockable = true): void {
    if (this.state === 'dead') return;
    if (this.invulnerable) return;

    const amount = Math.round(rawAmount);

    if (this.blocking && blockable) {
      const cost = this.config.block.staminaPerBlockedHit;
      if (this.stamina >= cost) {
        this.spend(cost);
        this.events.push({ type: 'blocked', staminaCost: cost });
        this.secondsSinceDamage = 0;
        return;
      }
      this.events.push({ type: 'guardBreak' });
      this.stamina = 0;
      this.winded = true;
      this.blocking = false;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.secondsSinceDamage = 0;
    this.events.push({ type: 'hurt', amount, hp: this.hp });

    if (this.hp <= 0) {
      this.state = 'dead';
      this.move = null;
      this.blocking = false;
      this.invulnerable = false;
      this.events.push({ type: 'died' });
      return;
    }

    this.state = 'hurt';
    this.stateFrame = 0;
    this.move = null;
    this.comboStep = 0;
  }

  /**
   * Restores vitals and progression from a save (§12.1). Deliberately separate
   * from `revive()`: a loaded run keeps its HP, it does not get a free heal.
   */
  loadProgress(patch: {
    level: number;
    xp: number;
    hp: number;
    hpMax: number;
    stamina: number;
  }): void {
    this.level = Math.max(1, Math.round(patch.level));
    this.xp = Math.max(0, patch.xp);
    this.hpMax = Math.max(1, patch.hpMax);
    this.hp = Math.min(this.hpMax, Math.max(1, patch.hp));
    this.stamina = Math.min(this.staminaMax, Math.max(0, patch.stamina));
    this.state = 'idle';
    this.winded = false;
    this.invulnerable = false;
    this.blocking = false;
    this.move = null;
    this.comboStep = 0;
    this.secondsSinceDamage = 999;
    this.secondsSinceStaminaSpend = 999;
    this.dodgeVelocity.x = 0;
    this.dodgeVelocity.z = 0;
  }

  revive(): void {
    this.hp = this.hpMax;
    this.stamina = this.staminaMax;
    this.state = 'idle';
    this.winded = false;
    this.invulnerable = false;
    this.blocking = false;
    this.move = null;
    this.moveFrame = 0;
    this.comboStep = 0;
    this.hitStopFrames = 0;
    this.secondsSinceDamage = 999;
    this.secondsSinceStaminaSpend = 999;
    this.dodgeVelocity.x = 0;
    this.dodgeVelocity.z = 0;
  }

  step(dt: number, intent: CombatIntent): void {
    this.tick += 1;
    this.events = [];
    this.blockingHeld = intent.blockHeld;

    // Timers used by regen/anti-spam.
    this.secondsSinceDamage += dt;
    this.secondsSinceStaminaSpend += dt;

    if (this.state === 'dead') return;

    // Hit stop freezes combat logic for its frames (§7.3).
    if (this.hitStopFrames > 0) {
      this.hitStopFrames -= 1;
      return;
    }

    if (intent.light) this.queuedLightAt = this.tick;
    if (intent.heavy) this.queuedHeavyAt = this.tick;
    if (intent.dodge) this.queuedDodgeAt = this.tick;

    // Regeneration (§7.2): no mid-combat health regen, stamina waits 0.7 s.
    if (this.secondsSinceDamage >= this.config.tuning.healthRegenDelay) {
      this.hp = Math.min(this.hpMax, this.hp + this.config.tuning.healthRegen * dt);
    }
    if (this.secondsSinceStaminaSpend >= this.config.tuning.staminaRegenDelay) {
      this.stamina = Math.min(
        this.staminaMax,
        this.stamina + this.config.tuning.staminaRegen * dt,
      );
    }
    if (this.winded && windedRecovered(this.stamina, this.config.tuning.windedRecoveryThreshold)) {
      this.winded = false;
    }

    switch (this.state) {
      case 'hurt': {
        this.stateFrame += 1;
        if (this.stateFrame >= HURT_FRAMES) this.state = 'idle';
        break;
      }

      case 'dodging': {
        this.stateFrame += 1;
        this.invulnerable = isDodgeInvulnerable(this.config.dodge, this.stateFrame);
        if (dodgeIsComplete(this.config.dodge, this.stateFrame)) {
          this.state = 'idle';
          this.invulnerable = false;
          this.dodgeVelocity.x = 0;
          this.dodgeVelocity.z = 0;
        }
        break;
      }

      case 'attacking': {
        if (!this.move) {
          this.state = 'idle';
          break;
        }
        this.moveFrame += 1;
        const phase = phaseForFrame(this.move, this.moveFrame);

        if (phase === 'active') {
          this.events.push({ type: 'active', move: this.move, swingId: this.swingId });
        }

        // Dodge cancels recovery/active after the hit window opens.
        if (
          this.buffered(this.queuedDodgeAt) &&
          this.moveFrame >= this.move.windup + this.move.active
        ) {
          if (this.startDodge(intent)) break;
        }

        if (
          this.buffered(this.queuedLightAt) &&
          inChainWindow(this.move, this.moveFrame) &&
          this.move.comboIndex > 0 &&
          this.move.comboIndex < 3 &&
          this.startNextLight()
        ) {
          this.queuedLightAt = -999;
          break;
        }

        if (phase === 'done') {
          this.state = 'idle';
          this.move = null;
          this.comboIdleFrames = 0;
        }
        this.dodgeVelocity.x = 0;
        this.dodgeVelocity.z = 0;
        break;
      }

      case 'blocking': {
        if (!intent.blockHeld || this.stamina <= 0) {
          this.state = 'idle';
          this.blocking = false;
          break;
        }
        this.spend(this.config.block.staminaPerSecond * dt);
        if (this.buffered(this.queuedDodgeAt) && this.startDodge(intent)) break;
        break;
      }

      case 'idle':
      default: {
        if (this.buffered(this.queuedDodgeAt) && this.startDodge(intent)) {
          this.queuedDodgeAt = -999;
          break;
        }
        if (this.buffered(this.queuedHeavyAt) && this.startMove('heavy')) {
          this.queuedHeavyAt = -999;
          break;
        }
        if (this.buffered(this.queuedLightAt)) {
          const sprinting = intent.sprinting && intent.moving;
          const LIGHT_CHAIN = ['light1', 'light2', 'light3'] as const;
          const nextLight = this.comboStep >= 3 ? 'light1' : LIGHT_CHAIN[this.comboStep];
          const started = sprinting ? this.startMove('sprintAttack') : this.startMove(nextLight);
          if (started) {
            this.queuedLightAt = -999;
            break;
          }
        }
        if (intent.blockHeld && this.stamina > 0) {
          this.state = 'blocking';
          this.blocking = true;
          this.comboStep = 0;
          break;
        }
        this.blocking = false;
        this.comboStep = 0;
        this.dodgeVelocity.x = 0;
        this.dodgeVelocity.z = 0;
        break;
      }
    }

    // Combo pointer decays when the player has been idle for a moment.
    if (this.state === 'idle') {
      this.comboIdleFrames += 1;
      if (this.comboIdleFrames > COMBO_TIMEOUT_FRAMES) this.comboStep = 0;
    }
  }
}
