// GDD §7.5 — NPC placement, movement and interaction. Non-combatants: they
// block the player physically, never take damage, and bark at events.
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';

import type { GameContent, Npc, Zone } from '../../utils/contentSchema';
import { useNpcStore } from '../../store/useNpcStore';
import type { CombatDirector } from '../combat/combatDirector';
import { isDialogueOpen, startDialogue } from '../dialogue/dialogueController';
import type { PlayerController } from '../player/playerController';
import type { PhysicsWorld } from '../physics/world';
import { NpcBrain, type NpcBarkKey } from './npcBrain';

export interface NpcActor {
  def: Npc;
  brain: NpcBrain;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  controller: RAPIER.KinematicCharacterController;
  position: Vector3;
  centerOffset: number;
  facing: number;
}

const NPC_RADIUS = 0.32;
const NPC_HEIGHT = 1.68;
const PROMPT_HEIGHT = 1.95;

export class NpcDirector {
  readonly npcs: NpcActor[] = [];
  private readonly player: PlayerController;
  private readonly combat: CombatDirector;
  private readonly content: GameContent;
  private promptNpcId: string | null = null;

  constructor(
    world: PhysicsWorld,
    player: PlayerController,
    content: GameContent,
    zone: Zone,
    combat: CombatDirector,
  ) {
    this.player = player;
    this.combat = combat;
    this.content = content;

    const halfHeight = Math.max(0.05, (NPC_HEIGHT - 2 * NPC_RADIUS) / 2);
    const centerOffset = halfHeight + NPC_RADIUS;

    for (const def of content.npcs) {
      if (def.zone !== zone.id) continue;

      const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        def.position[0],
        def.position[1] + centerOffset,
        def.position[2],
      );
      const body = world.rapier.createRigidBody(bodyDesc);
      const collider = world.rapier.createCollider(
        RAPIER.ColliderDesc.capsule(halfHeight, NPC_RADIUS).setFriction(0.6),
        body,
      );
      const controller = world.rapier.createCharacterController(0.02);
      controller.setApplyImpulsesToDynamicBodies(false);
      controller.enableAutostep(0.3, 0.2, true);
      controller.enableSnapToGround(0.3);

      const brain = new NpcBrain({
        home: { x: def.position[0], z: def.position[2] },
        anchorFacing: (def.anchorFacing * Math.PI) / 180,
        waypoints: (def.waypoints ?? []).map(([x, , z]) => ({ x, z })),
        walkSpeed: def.walkSpeed ?? 1.2,
        observe: def.behaviours.includes('observe'),
        idleLookAroundSec: content.tuning.npc.idleLookAroundSec,
      });

      this.npcs.push({
        def,
        brain,
        body,
        collider,
        controller,
        position: new Vector3(def.position[0], def.position[1], def.position[2]),
        centerOffset,
        facing: (def.anchorFacing * Math.PI) / 180,
      });
    }
  }

  get count(): number {
    return this.npcs.length;
  }

  step(dt: number): void {
    const playerPosition = this.player.position;
    const dialogueOpen = isDialogueOpen();
    const combatNearby = this.combat.enemies.some(
      (enemy) =>
        enemy.brain.alive &&
        enemy.brain.inCombat &&
        Math.hypot(enemy.position.x - playerPosition.x, enemy.position.z - playerPosition.z) <= 12,
    );
    const playerAttacking = this.combat.combat.state === 'attacking';

    for (const npc of this.npcs) {
      const distance = Math.hypot(
        npc.position.x - playerPosition.x,
        npc.position.z - playerPosition.z,
      );

      const events = npc.brain.step(dt, {
        self: { x: npc.position.x, z: npc.position.z },
        player: { x: playerPosition.x, z: playerPosition.z },
        distanceToPlayer: distance,
        combatNearby,
        playerAttacking,
        busy: dialogueOpen,
      });

      if (events.length > 0) {
        for (const event of events) this.emitBark(npc, event.key);
      }

      npc.facing = npc.brain.facing;
      const move = npc.brain.move;
      if (move && !dialogueOpen) {
        const speed = npc.brain.walkSpeed * dt;
        npc.controller.computeColliderMovement(npc.collider, {
          x: move.x * speed,
          y: -0.02,
          z: move.z * speed,
        });
        const applied = npc.controller.computedMovement();
        npc.position.x += applied.x;
        npc.position.z += applied.z;
        npc.body.setNextKinematicTranslation({
          x: npc.position.x,
          y: npc.def.position[1] + npc.centerOffset,
          z: npc.position.z,
        });
      }
    }

    this.updatePrompt(playerPosition);
  }

  sync(): void {
    for (const npc of this.npcs) {
      const translation = npc.body.translation();
      npc.position.set(
        translation.x,
        translation.y - npc.centerOffset,
        translation.z,
      );
    }
  }

  /** Nearest NPC the player is facing inside its interaction radius. */
  interactable(): NpcActor | null {
    const playerPosition = this.player.position;
    const forwardX = -Math.sin(this.player.facingYaw);
    const forwardZ = -Math.cos(this.player.facingYaw);
    let best: NpcActor | null = null;
    let bestScore = -Infinity;

    for (const npc of this.npcs) {
      const dx = npc.position.x - playerPosition.x;
      const dz = npc.position.z - playerPosition.z;
      const distance = Math.hypot(dx, dz);
      if (distance > npc.def.interactRadius + 0.6) continue;
      if (!npc.def.behaviours.includes('talk')) continue;
      const facingDot = distance < 0.6 ? 1 : (forwardX * dx + forwardZ * dz) / distance;
      if (facingDot < 0.15) continue;
      const score = facingDot - distance * 0.05;
      if (score > bestScore) {
        bestScore = score;
        best = npc;
      }
    }
    return best;
  }

  interact(): boolean {
    if (isDialogueOpen()) return false;
    const npc = this.interactable();
    if (!npc) return false;
    this.combat.emitNoise(this.player.position.x, this.player.position.z, 'interact');
    return startDialogue(npc.def.id);
  }

  private updatePrompt(playerPosition: Vector3): void {
    const target = this.interactable();
    const store = useNpcStore.getState();
    if (!target) {
      if (this.promptNpcId !== null) {
        this.promptNpcId = null;
        store.setPrompt(null);
      }
      return;
    }
    if (this.promptNpcId === target.def.id) return;
    this.promptNpcId = target.def.id;
    void playerPosition;
    store.setPrompt({
      npcId: target.def.id,
      name: target.def.name,
      verb: 'Talk',
      x: target.position.x,
      y: target.position.y + PROMPT_HEIGHT,
      z: target.position.z,
    });
  }

  private emitBark(npc: NpcActor, key: NpcBarkKey): void {
    const barks = npc.def.barks as Record<string, string | string[]>;
    let barkId: string | null = null;

    if (key === 'stop') {
      barkId = 'BARK_NPC_STOP';
    } else {
      const value = barks[key];
      if (!value) return;
      barkId = Array.isArray(value) ? value[0] : value;
    }

    const line = this.content.barks.find((bark) => bark.id === barkId);
    if (!line) return;
    useNpcStore.getState().pushBark({
      key: `${npc.def.id}:${barkId}:${Date.now()}`,
      npcId: npc.def.id,
      text: line.text,
      at: performance.now(),
    });
  }
}
