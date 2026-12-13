// GDD §7.3/§7.4 — wires the pure combat + AI state machines to Rapier, the
// player controller and the feedback pools. One instance per scene.
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';

import type { GameContent, Zone } from '../../utils/contentSchema';
import { DEFAULT_AI_LOOP, EnemyBrain, type EnemyEvent } from '../ai/enemyBrain';
import {
  facingFromYaw,
  inSightCone,
  insideRadius,
  type HearingEvent,
  type Point2,
} from '../ai/perception';
import type { PlayerController } from '../player/playerController';
import type { PhysicsWorld } from '../physics/world';
import { cameraRuntime, combatRuntime } from '../runtime';
import { useCombatStore } from './combatStore';
import { emitCue } from '../audio/audioBus';
import { spawnNumber, spawnSpark } from './fx';
import {
  damageAfterAssist,
  phaseForFrame,
  targetInArc,
  totalFrames,
  type MoveFrameData,
} from './combatMath';
import { PlayerCombat, type CombatIntent } from './playerCombat';

export interface EnemyActor {
  id: number;
  archetypeId: string;
  brain: EnemyBrain;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  controller: RAPIER.KinematicCharacterController;
  spawn: [number, number, number];
  patrol: Point2[];
  position: Vector3;
  facing: number;
  flash: number;
  centerOffset: number;
  deathTimer: number;
}

export interface DirectorIntent {
  light: boolean;
  heavy: boolean;
  dodge: boolean;
  blockHeld: boolean;
  sprinting: boolean;
  moveX: number;
  moveZ: number;
  cameraYaw: number;
}

interface NoiseEvent {
  x: number;
  z: number;
  kind: HearingEvent;
  life: number;
}

const ENEMY_RADIUS = 0.35;
const ENEMY_HEIGHT = 1.7;
const EYE_HEIGHT = 1.5;
const PLAYER_CHEST_HEIGHT = 1.0;
const DEATH_FADE_SECONDS = 8;

const _eye = new Vector3();
const _target = new Vector3();
const _dir = new Vector3();

export class CombatDirector {
  readonly combat: PlayerCombat;
  readonly enemies: EnemyActor[] = [];
  frozen = false;
  private readonly player: PlayerController;
  private readonly world: PhysicsWorld;
  private readonly content: GameContent;
  private readonly zone: Zone;
  private swingHits = new Set<number>();
  private lastSwingId = -1;
  private assistMode = false;
  private readonly noises: NoiseEvent[] = [];

  constructor(world: PhysicsWorld, player: PlayerController, content: GameContent, zone: Zone) {
    this.world = world;
    this.player = player;
    this.content = content;
    this.zone = zone;

    const frameData = content.frameData;
    const tuning = content.tuning.combat;
    const ai = content.tuning.ai;
    this.combat = new PlayerCombat({
      moves: {
        light1: frameData.playerMoves.light1,
        light2: frameData.playerMoves.light2,
        light3: frameData.playerMoves.light3,
        heavy: frameData.playerMoves.heavy,
        sprintAttack: frameData.playerMoves.sprintAttack,
      },
      dodge: frameData.dodge,
      block: frameData.block,
      tuning: {
        hpMax: tuning.hpMax,
        hpPerLevel: tuning.hpPerLevel,
        staminaMax: tuning.staminaMax,
        healthRegen: tuning.healthRegen,
        healthRegenDelay: tuning.healthRegenDelay,
        staminaRegen: tuning.staminaRegen,
        staminaRegenDelay: tuning.staminaRegenDelay,
        windedRecoveryThreshold: tuning.windedRecoveryThreshold,
        inputBufferFrames: tuning.inputBufferFrames,
        assistDamageMultiplier: tuning.assistDamageMultiplier,
        assistCooldownMultiplier: tuning.assistCooldownMultiplier,
        levelXpTable: tuning.levelXpTable,
        xpSwordBonusLevel: tuning.xpSwordBonusLevel,
      },
    });

    const halfHeight = Math.max(0.05, (ENEMY_HEIGHT - 2 * ENEMY_RADIUS) / 2);
    const centerOffset = halfHeight + ENEMY_RADIUS;

    const spawns = frameData.arena[zone.id] ?? [];
    spawns.forEach((spawnDef, index) => {
      const archetype = frameData.enemies[spawnDef.archetype];
      if (!archetype) return;

      const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        spawnDef.spawn[0],
        spawnDef.spawn[1] + centerOffset,
        spawnDef.spawn[2],
      );
      const body = world.rapier.createRigidBody(bodyDesc);
      const collider = world.rapier.createCollider(
        RAPIER.ColliderDesc.capsule(halfHeight, ENEMY_RADIUS).setFriction(0.4),
        body,
      );
      const controller = world.rapier.createCharacterController(0.02);
      controller.setApplyImpulsesToDynamicBodies(false);
      controller.enableAutostep(0.35, 0.2, true);
      controller.enableSnapToGround(0.3);

      const brain = new EnemyBrain(archetype, {
        limit: tuning.staggerComposureLimit,
        windowSec: tuning.composureWindowSec,
        multiplier: tuning.composureMultiplier,
      }, {
        ...DEFAULT_AI_LOOP,
        suspiciousSec: ai.suspiciousSec,
        investigateSec: ai.investigateSec,
        chaseLossSec: ai.chaseLossSec,
        searchSec: ai.searchSec,
        blockHoldSec: ai.blockHoldSec,
        retreatSec: ai.retreatSec,
      });
      brain.reset({ x: spawnDef.spawn[0], z: spawnDef.spawn[2] });

      this.enemies.push({
        id: index,
        archetypeId: archetype.id,
        brain,
        body,
        collider,
        controller,
        spawn: spawnDef.spawn,
        patrol: (spawnDef.patrol ?? []).map(([x, z]) => ({ x, z })),
        position: new Vector3(spawnDef.spawn[0], spawnDef.spawn[1], spawnDef.spawn[2]),
        facing: 0,
        flash: 0,
        centerOffset,
        deathTimer: 0,
      });
    });
  }

  setAssistMode(enabled: boolean): void {
    this.assistMode = enabled;
  }

  get spawnPoint(): [number, number, number] {
    return this.zone.spawn;
  }

  get zoneId(): string {
    return this.zone.id;
  }

  /** Broadcasts a noise the AI can hear (sprint / combat / interaction). */
  emitNoise(x: number, z: number, kind: HearingEvent): void {
    this.noises.push({ x, z, kind, life: 0.35 });
  }

  restart(spawnOverride?: [number, number, number]): void {
    const spawn = spawnOverride ?? this.zone.spawn;
    this.combat.revive();
    this.player.reset(spawn);
    for (const enemy of this.enemies) {
      enemy.brain.reset({ x: enemy.spawn[0], z: enemy.spawn[2] });
      const target = {
        x: enemy.spawn[0],
        y: enemy.spawn[1] + enemy.centerOffset,
        z: enemy.spawn[2],
      };
      enemy.body.setTranslation(target, true);
      enemy.body.setNextKinematicTranslation(target);
      enemy.collider.setEnabled(true);
      enemy.position.set(enemy.spawn[0], enemy.spawn[1], enemy.spawn[2]);
      enemy.flash = 0;
      enemy.deathTimer = 0;
      enemy.facing = 0;
    }
    this.swingHits.clear();
    this.lastSwingId = -1;
    this.noises.length = 0;
    combatRuntime.state = 'idle';
    combatRuntime.phase = 'none';
    combatRuntime.moveProgress = 0;
    combatRuntime.blocking = false;
    combatRuntime.winded = false;
    useCombatStore.getState().reset();
  }

  step(dt: number, intent: DirectorIntent): void {
    const tuning = this.content.tuning.combat;
    const playerPosition = this.player.position;

    this.frozen = this.combat.hitStopFrames > 0;
    if (this.frozen) {
      this.combat.step(dt, this.buildCombatIntent(intent));
      return;
    }

    // Auto-face the nearest living enemy when an attack starts from neutral.
    const wantsAttack = intent.light || intent.heavy;
    if (wantsAttack && this.combat.state === 'idle') {
      const target = this.nearestEnemy(playerPosition, 7);
      if (target) {
        const dx = target.position.x - playerPosition.x;
        const dz = target.position.z - playerPosition.z;
        this.player.faceTowards(dx, dz);
      }
    }

    this.combat.step(dt, this.buildCombatIntent(intent));

    for (const event of this.combat.events) {
      if (event.type === 'active') {
        if (event.swingId !== this.lastSwingId) {
          this.lastSwingId = event.swingId;
          this.swingHits.clear();
        }
        emitCue(event.move.id === 'heavy' ? 'swing_heavy' : 'swing_light');
        this.resolveSwing(event.move, playerPosition);
        this.emitNoise(playerPosition.x, playerPosition.z, 'combat');
      } else if (event.type === 'died') {
        useCombatStore.getState().setGameOver(true);
        emitCue('death');
      } else if (event.type === 'hurt') {
        emitCue('hurt');
        spawnSpark(playerPosition.x, playerPosition.y + 1.2, playerPosition.z, '#E86A4A', 0.4);
        cameraRuntime.shake = Math.max(cameraRuntime.shake, 0.1);
      } else if (event.type === 'blocked') {
        emitCue('block');
        spawnSpark(playerPosition.x, playerPosition.y + 1.2, playerPosition.z, '#E86A4A', 0.4);
        cameraRuntime.shake = Math.max(cameraRuntime.shake, 0.1);
      } else if (event.type === 'guardBreak') {
        emitCue('guard_break');
        spawnSpark(playerPosition.x, playerPosition.y + 1.2, playerPosition.z, '#E86A4A', 0.4);
        cameraRuntime.shake = Math.max(cameraRuntime.shake, 0.1);
      } else if (event.type === 'dodgeStart') {
        emitCue('dodge');
      } else if (event.type === 'levelUp') {
        emitCue('level_up');
      }
    }

    if (this.player.speed > tuning.staminaMax * 0.05 && intent.sprinting) {
      this.emitNoise(playerPosition.x, playerPosition.z, 'sprint');
    }

    // Noise bus: each entry is heard once by every enemy inside its radius.
    const ai = this.content.tuning.ai;
    const radioFor: Record<HearingEvent, number> = {
      sprint: ai.hearingSprint,
      combat: ai.hearingCombat,
      interact: ai.hearingInteract,
    };

    const committed = this.enemies.filter(
      (enemy) => enemy.brain.alive && enemy.brain.isAttacking,
    ).length;
    const attackSlots = Math.max(1, tuning.maxConcurrentAttackers);
    const playerAttacking =
      this.combat.state === 'attacking' && this.combat.move !== null;

    for (const enemy of this.enemies) {
      if (enemy.deathTimer > 0) {
        enemy.deathTimer = Math.max(0, enemy.deathTimer - dt);
        continue;
      }
      if (!enemy.brain.alive) continue;

      const dx = playerPosition.x - enemy.position.x;
      const dz = playerPosition.z - enemy.position.z;
      const distance = Math.hypot(dx, dz);

      const heard = this.noises.find(
        (noise) => Math.hypot(noise.x - enemy.position.x, noise.z - enemy.position.z) <= radioFor[noise.kind],
      );

      const ctx = {
        self: { x: enemy.position.x, z: enemy.position.z },
        player: { x: playerPosition.x, z: playerPosition.z },
        home: { x: enemy.spawn[0], z: enemy.spawn[2] },
        patrol: enemy.patrol,
        distanceToPlayer: distance,
        playerAlive: this.combat.state !== 'dead',
        canSeePlayer: this.canSeePlayer(enemy, playerPosition),
        hearing: heard ? { x: heard.x, z: heard.z } : null,
        playerAttacking,
        attackSlotAvailable: committed < attackSlots,
        assistCooldownMultiplier: this.assistMode ? tuning.assistCooldownMultiplier : 1,
      };

      const events = enemy.brain.step(dt, ctx);
      this.handleBrainEvents(enemy, events, dx, dz);

      if (enemy.brain.facing !== null) enemy.facing = enemy.brain.facing;

      if (enemy.brain.move) {
        const speed = enemy.brain.archetype.speed * enemy.brain.speedScale * dt;
        this.moveEnemy(enemy, enemy.brain.move.x * speed, enemy.brain.move.z * speed);
      }
      if (enemy.flash > 0) enemy.flash = Math.max(0, enemy.flash - dt);
    }

    this.separateEnemies();

    // Hit-stop-freeze is only for the player's strikes; the noise bus ages here.
    for (const noise of this.noises) noise.life -= dt;
    for (let i = this.noises.length - 1; i >= 0; i -= 1) {
      if (this.noises[i].life <= 0) this.noises.splice(i, 1);
    }

    const combat = this.combat;
    combatRuntime.state = combat.state;
    combatRuntime.blocking = combat.blocking;
    combatRuntime.winded = combat.winded;
    const phase = combat.move ? phaseForFrame(combat.move, combat.moveFrame) : 'none';
    combatRuntime.phase = phase === 'done' ? 'none' : phase;
    combatRuntime.moveProgress = combat.move
      ? Math.min(1, combat.moveFrame / Math.max(1, totalFrames(combat.move)))
      : 0;
  }

  /** Copies the physics transforms back into the render-facing positions. */
  sync(): void {
    for (const enemy of this.enemies) {
      const translation = enemy.body.translation();
      enemy.position.set(translation.x, translation.y - enemy.centerOffset, translation.z);
    }
  }

  private handleBrainEvents(enemy: EnemyActor, events: EnemyEvent[], dx: number, dz: number): void {
    const playerPosition = this.player.position;
    const tuning = this.content.tuning;
    for (const event of events) {
      if (event.type === 'strike') {
        if (enemy.brain.canReach(Math.hypot(dx, dz)) && this.combat.state !== 'dead') {
          const damage = damageAfterAssist(
            event.damage,
            this.assistMode,
            tuning.combat.assistDamageMultiplier,
          );
          this.combat.takeDamage(damage, true);
          if (this.combat.hp <= 0) useCombatStore.getState().setGameOver(true);
          spawnSpark(playerPosition.x, playerPosition.y + 1.1, playerPosition.z, '#FF8A5C');
          spawnNumber(
            playerPosition.x,
            playerPosition.y + 2.0,
            playerPosition.z,
            `-${Math.round(damage)}`,
            '#FF9B7A',
          );
        }
      } else if (event.type === 'shout') {
        // §7.4 group alert: allies within 15 m become suspicious of the spot.
        for (const ally of this.enemies) {
          if (ally === enemy || !ally.brain.alive) continue;
          if (insideRadius(ally.position.x, ally.position.z, event.x, event.z, tuning.ai.groupAlertRadius)) {
            ally.brain.alertTo(event.x, event.z);
          }
        }
        useCombatStore.getState().noteShout();
      } else if (event.type === 'retreat') {
        spawnSpark(enemy.position.x, enemy.position.y + 1.6, enemy.position.z, '#C4553B', 0.4);
      }
    }
  }

  /**
   * §7.4 sight: cone test + raycast line-of-sight. The ray starts at the enemy's
   * eye and must either reach the player capsule or be clear of it.
   */
  private canSeePlayer(enemy: EnemyActor, playerPosition: Vector3): boolean {
    const ai = this.content.tuning.ai;
    const facing = facingFromYaw(enemy.facing);
    if (
      !inSightCone(
        enemy.position.x,
        enemy.position.z,
        facing.x,
        facing.z,
        playerPosition.x,
        playerPosition.z,
        ai.sightRange,
        ai.sightAngleDeg,
      )
    ) {
      return false;
    }

    _eye.set(enemy.position.x, enemy.position.y + EYE_HEIGHT, enemy.position.z);
    _target.set(playerPosition.x, playerPosition.y + PLAYER_CHEST_HEIGHT, playerPosition.z);
    _dir.copy(_target).sub(_eye);
    const distance = _dir.length();
    if (distance < 0.01) return true;
    _dir.divideScalar(distance);

    const hit = this.world.castRay(_eye, _dir, distance, enemy.collider);
    if (!hit) return true;
    if (hit.colliderHandle === this.player.collider.handle) return true;
    return hit.toi >= distance - 0.4;
  }

  /** Character-controller move so enemies respect walls, pillars and the player. */
  private moveEnemy(enemy: EnemyActor, dx: number, dz: number): void {
    if (dx === 0 && dz === 0) return;
    enemy.controller.computeColliderMovement(enemy.collider, { x: dx, y: -0.02, z: dz });
    const moved = enemy.controller.computedMovement();
    const nextX = enemy.position.x + moved.x;
    const nextZ = enemy.position.z + moved.z;
    enemy.position.x = nextX;
    enemy.position.z = nextZ;
    enemy.body.setNextKinematicTranslation({
      x: nextX,
      y: enemy.spawn[1] + enemy.centerOffset,
      z: nextZ,
    });
  }

  /** Cheap O(n²) push-apart; n is 3–6 in the slice. */
  private separateEnemies(): void {
    const minGap = 0.95;
    for (let i = 0; i < this.enemies.length; i += 1) {
      const a = this.enemies[i];
      if (!a.brain.alive) continue;
      for (let j = i + 1; j < this.enemies.length; j += 1) {
        const b = this.enemies[j];
        if (!b.brain.alive) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= minGap || distance < 1e-4) continue;
        const push = (minGap - distance) * 0.5;
        const nx = dx / distance;
        const nz = dz / distance;
        this.moveEnemy(a, -nx * push, -nz * push);
        this.moveEnemy(b, nx * push, nz * push);
      }
    }
  }

  private nearestEnemy(from: Vector3, range: number): EnemyActor | null {
    let best: EnemyActor | null = null;
    let bestDistance = range;
    for (const enemy of this.enemies) {
      if (!enemy.brain.alive) continue;
      const distance = Math.hypot(enemy.position.x - from.x, enemy.position.z - from.z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = enemy;
      }
    }
    return best;
  }

  private buildCombatIntent(intent: DirectorIntent): CombatIntent {
    const yaw = this.player.facingYaw;
    // Camera-relative input for the dodge direction.
    const sin = Math.sin(intent.cameraYaw);
    const cos = Math.cos(intent.cameraYaw);
    const moveX = intent.moveX * cos - intent.moveZ * sin;
    const moveZ = -intent.moveX * sin - intent.moveZ * cos;
    return {
      light: intent.light,
      heavy: intent.heavy,
      dodge: intent.dodge,
      blockHeld: intent.blockHeld,
      sprinting: intent.sprinting,
      moving: Math.hypot(intent.moveX, intent.moveZ) > 0.1,
      facingX: -Math.sin(yaw),
      facingZ: -Math.cos(yaw),
      moveX,
      moveZ,
    };
  }

  private resolveSwing(move: MoveFrameData, playerPosition: Vector3): void {
    const yaw = this.player.facingYaw;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    let connected = false;

    for (const enemy of this.enemies) {
      if (!enemy.brain.alive || this.swingHits.has(enemy.id)) continue;
      const dx = enemy.position.x - playerPosition.x;
      const dz = enemy.position.z - playerPosition.z;
      if (!targetInArc(forwardX, forwardZ, dx, dz, move.reach + ENEMY_RADIUS, move.arcDeg)) {
        continue;
      }

      this.swingHits.add(enemy.id);
      connected = true;

      if (enemy.brain.blocking) {
        // Enemy guard holds: no damage, but the hit still reads and staggers the
        // guard for a moment so the player learns to break it with a heavy.
        spawnSpark(enemy.position.x, enemy.position.y + 1.1, enemy.position.z, '#9FB3A8', 0.5);
        spawnNumber(enemy.position.x, enemy.position.y + 1.9, enemy.position.z, 'blocked', '#CFE0D6');
        emitCue('hit_stone');
        cameraRuntime.shake = Math.max(cameraRuntime.shake, move.cameraShake * 0.5);
        this.combat.registerHit(2);
        continue;
      }

      const heavy = move.id === 'heavy' || move.id === 'light3';
      const damage = move.damage + this.combat.damageBonus;
      const killed = enemy.brain.applyHit(
        damage,
        {
          light: enemy.brain.archetype.staggerLight,
          heavy: enemy.brain.archetype.staggerHeavy,
        },
        heavy,
      );

      emitCue('hit_flesh', { gainDb: heavy ? 2 : 0 });
      enemy.flash = 0.16;
      spawnSpark(
        enemy.position.x,
        enemy.position.y + 1.15,
        enemy.position.z,
        heavy ? '#FFD9A0' : '#F3E3C4',
        heavy ? 0.8 : 0.55,
      );
      spawnNumber(
        enemy.position.x,
        enemy.position.y + 1.9,
        enemy.position.z,
        String(damage),
        heavy ? '#FFD9A0' : '#F6ECDA',
      );
      cameraRuntime.shake = Math.max(cameraRuntime.shake, move.cameraShake);

      if (killed) {
        spawnSpark(enemy.position.x, enemy.position.y + 1.0, enemy.position.z, '#C4553B', 1.1);
        enemy.collider.setEnabled(false);
        enemy.deathTimer = DEATH_FADE_SECONDS;
        this.combat.addXp(enemy.brain.archetype.xp);
        useCombatStore.getState().noteKill();
        emitCue('enemy_death');
      }
    }

    if (connected) this.combat.registerHit(move.hitStop);
  }
}
