// GDD §7.3/§7.4 — wires the pure combat state machines to Rapier, the player
// controller and the feedback pools. One instance per scene.
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';

import type { GameContent, Zone } from '../../utils/contentSchema';
import type { PlayerController } from '../player/playerController';
import type { PhysicsWorld } from '../physics/world';
import { cameraRuntime, combatRuntime } from '../runtime';
import { useCombatStore } from './combatStore';
import { EnemyBrain } from './enemyBrain';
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
  position: Vector3;
  facing: number;
  flash: number;
  centerOffset: number;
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

const ENEMY_RADIUS = 0.35;
const ENEMY_HEIGHT = 1.7;

export class CombatDirector {
  readonly combat: PlayerCombat;
  readonly enemies: EnemyActor[] = [];
  frozen = false;
  private readonly player: PlayerController;
  private readonly content: GameContent;
  private readonly zone: Zone;
  private swingHits = new Set<number>();
  private lastSwingId = -1;
  private assistMode = false;

  constructor(world: PhysicsWorld, player: PlayerController, content: GameContent, zone: Zone) {
    this.player = player;
    this.content = content;
    this.zone = zone;

    const frameData = content.frameData;
    const tuning = content.tuning.combat;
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

      this.enemies.push({
        id: index,
        archetypeId: archetype.id,
        brain: new EnemyBrain(archetype, {
          limit: tuning.staggerComposureLimit,
          windowSec: tuning.composureWindowSec,
          multiplier: tuning.composureMultiplier,
        }),
        body,
        collider,
        controller,
        spawn: spawnDef.spawn,
        position: new Vector3(spawnDef.spawn[0], spawnDef.spawn[1], spawnDef.spawn[2]),
        facing: 0,
        flash: 0,
        centerOffset,
      });
    });
  }

  setAssistMode(enabled: boolean): void {
    this.assistMode = enabled;
  }

  get spawnPoint(): [number, number, number] {
    return this.zone.spawn;
  }

  restart(): void {
    this.combat.revive();
    this.player.reset(this.zone.spawn);
    for (const enemy of this.enemies) {
      enemy.brain.reset();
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
    }
    this.swingHits.clear();
    this.lastSwingId = -1;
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
        this.resolveSwing(event.move, event.swingId, playerPosition);
      } else if (event.type === 'died') {
        useCombatStore.getState().setGameOver(true);
      } else if (event.type === 'hurt' || event.type === 'blocked' || event.type === 'guardBreak') {
        spawnSpark(playerPosition.x, playerPosition.y + 1.2, playerPosition.z, '#E86A4A', 0.4);
        cameraRuntime.shake = Math.max(cameraRuntime.shake, 0.1);
      }
    }

    // Enemies. §7.4 keeps at most N of them committed at once: everyone else
    // circles at arm's length so the player is never surrounded by windups.
    const committed = this.enemies.filter(
      (enemy) => enemy.brain.alive && enemy.brain.isAttacking,
    ).length;
    const attackSlots = Math.max(1, tuning.maxConcurrentAttackers);
    const orbitDistance = tuning.orbitDistance;

    for (const enemy of this.enemies) {
      if (!enemy.brain.alive) continue;
      const dx = playerPosition.x - enemy.position.x;
      const dz = playerPosition.z - enemy.position.z;
      const distance = Math.hypot(dx, dz);
      const committedNow = this.enemies.filter(
        (other) => other !== enemy && other.brain.alive && other.brain.isAttacking,
      ).length;

      const events = enemy.brain.step(dt, {
        distanceToPlayer: distance,
        playerAlive: this.combat.state !== 'dead',
        assistCooldownMultiplier: this.assistMode ? tuning.assistCooldownMultiplier : 1,
        attackSlotAvailable: committedNow < attackSlots && committed < attackSlots + 1,
      });

      for (const event of events) {
        if (event.type === 'strike') {
          if (enemy.brain.canReach(distance) && this.combat.state !== 'dead') {
            const damage = damageAfterAssist(
              event.damage,
              this.assistMode,
              tuning.assistDamageMultiplier,
            );
            this.combat.takeDamage(damage, true);
            if (this.combat.hp <= 0) {
              useCombatStore.getState().setGameOver(true);
            }
            spawnSpark(playerPosition.x, playerPosition.y + 1.1, playerPosition.z, '#FF8A5C');
            spawnNumber(
              playerPosition.x,
              playerPosition.y + 2.0,
              playerPosition.z,
              `-${Math.round(damage)}`,
              '#FF9B7A',
            );
          }
        }
      }

      const archetype = enemy.brain.archetype;
      let desiredX = 0;
      let desiredZ = 0;
      let speed = archetype.speed;
      const state = enemy.brain.state;
      const unitX = dx / (distance || 1);
      const unitZ = dz / (distance || 1);

      if (state === 'chase') {
        if (distance > archetype.attackRange * 0.9) {
          desiredX = unitX;
          desiredZ = unitZ;
        } else if (distance < orbitDistance * 0.8) {
          desiredX = -unitX;
          desiredZ = -unitZ;
          speed *= 0.5;
        } else {
          // Strafe so the approaching silhouette never reads as a static prop.
          desiredX = -unitZ * Math.sign(enemy.id % 2 === 0 ? 1 : -1);
          desiredZ = unitX * Math.sign(enemy.id % 2 === 0 ? 1 : -1);
          speed *= 0.45;
        }
      } else if (state === 'retreat') {
        desiredX = -unitX;
        desiredZ = -unitZ;
      } else if (state === 'windup') {
        // Commit: step in so the strike can actually reach, then plant.
        if (distance > archetype.reach * 0.75) {
          desiredX = unitX;
          desiredZ = unitZ;
          speed *= 0.55;
        }
        enemy.facing = Math.atan2(-dx, -dz);
      } else if (state === 'active' || state === 'recovery' || state === 'stagger') {
        enemy.facing = Math.atan2(-dx, -dz);
      }

      if (desiredX !== 0 || desiredZ !== 0) {
        enemy.facing = Math.atan2(-desiredX, -desiredZ);
        this.moveEnemy(enemy, desiredX * speed * dt, desiredZ * speed * dt);
      }
    }

    this.separateEnemies();

    for (const enemy of this.enemies) {
      if (enemy.flash > 0) enemy.flash = Math.max(0, enemy.flash - dt);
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
      enemy.position.set(
        translation.x,
        translation.y - enemy.centerOffset,
        translation.z,
      );
    }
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

  private resolveSwing(move: MoveFrameData, swingId: number, playerPosition: Vector3): void {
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
        this.combat.addXp(enemy.brain.archetype.xp);
        useCombatStore.getState().noteKill();
      }
    }

    if (connected) {
      this.combat.registerHit(move.hitStop);
      void swingId;
    }
  }
}
