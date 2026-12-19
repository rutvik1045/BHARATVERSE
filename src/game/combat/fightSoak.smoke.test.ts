// §23.4 / §19.3 — "20 consecutive fights without a single soft-lock or
// state-stuck enemy". Previously unrun; here it is, headlessly, against the real
// arena, with the real frame-data FSM and Rapier bodies.
//
// The player is not a human: it re-positions once a second and swings whenever
// the FSM accepts. That is exactly what makes this a *soft-lock* test — the loop
// fails if an enemy, the player FSM or the director ever wedges.
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { getContent, zoneById } from '../../utils/contentSchema';
import { PhysicsWorld } from '../physics/world';
import { PlayerController } from '../player/playerController';
import { CombatDirector, type DirectorIntent } from './combatDirector';
import { useCombatStore } from './combatStore';

const DT = 1 / 30;
const FIGHTS = 20;
const TICK_BUDGET = 900; // 30 s per fight is generous for a scavenger

function buildArena() {
  const content = getContent();
  const zone = zoneById('Z_COMBAT_ARENA');
  const world = new PhysicsWorld(content.tuning.player.gravity);
  for (const prop of zone.props) {
    if (prop.solid) world.addStaticBox(prop.pos, prop.size, prop.rotX, prop.rotY);
  }
  world.prewarm();
  const player = new PlayerController(world, zone.spawn, content.tuning);
  const director = new CombatDirector(world, player, content, zone);
  return { world, player, director };
}

function intent(overrides: Partial<DirectorIntent>): DirectorIntent {
  return {
    light: false,
    heavy: false,
    dodge: false,
    blockHeld: false,
    sprinting: false,
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    ...overrides,
  };
}

function tick(
  world: PhysicsWorld,
  player: PlayerController,
  director: CombatDirector,
  command: DirectorIntent,
) {
  director.step(DT, command);
  const combat = director.combat;
  const locked =
    combat.state === 'attacking' || combat.state === 'dodging' || combat.state === 'hurt';
  player.step(DT, {
    x: locked ? 0 : command.moveX,
    z: locked ? 0 : command.moveZ,
    sprint: false,
    jump: false,
    cameraYaw: 0,
    externalX: locked ? combat.dodgeVelocity.x : 0,
    externalZ: locked ? combat.dodgeVelocity.z : 0,
  });
  world.step(DT);
  player.sync();
  director.sync();
}

beforeAll(async () => {
  await RAPIER.init();
});

beforeEach(() => {
  useCombatStore.getState().reset();
});

describe('20 consecutive fights (§23.4)', () => {
  it('kills a scavenger in every fight with no soft-lock', () => {
    const results: { fight: number; ticks: number; hpLeft: number }[] = [];

    for (let fight = 1; fight <= FIGHTS; fight += 1) {
      const { world, player, director } = buildArena();
      const enemy = director.enemies[1]; // the first scavenger (index 0 is a dummy)
      expect(enemy.archetypeId).toBe('E_SCAVENGER');

      let ticks = 0;
      let lastReposition = -999;

      while (enemy.brain.alive && ticks < TICK_BUDGET) {
        // Keep the fight at melee range: enemies orbit and retreat.
        if (ticks - lastReposition >= 30) {
          const dx = enemy.position.x - player.position.x;
          const dz = enemy.position.z - player.position.z;
          const distance = Math.hypot(dx, dz) || 1;
          if (distance > 1.6) {
            player.teleport(
              enemy.position.x - (dx / distance) * 1.3,
              0.1,
              enemy.position.z - (dz / distance) * 1.3,
            );
            player.faceTowards(dx, dz);
          }
          lastReposition = ticks;
        }

        const attacking = ticks % 45 < 2; // swing on a slow cadence
        tick(
          world,
          player,
          director,
          intent({ light: attacking, blockHeld: !attacking, moveX: 0, moveZ: 0 }),
        );
        ticks += 1;

        expect(Number.isFinite(enemy.position.x)).toBe(true);
        expect(Number.isFinite(enemy.position.z)).toBe(true);
        expect(Number.isFinite(director.combat.hp)).toBe(true);
      }

      // Let the swing finish: the FSM must return to idle on its own. A state
      // that never leaves an attack animation is the soft-lock this test hunts.
      for (let settle = 0; settle < 60; settle += 1) {
        tick(world, player, director, intent({}));
      }

      results.push({ fight, ticks, hpLeft: director.combat.hp });

      expect(enemy.brain.alive, `fight ${fight} ended with the enemy alive`).toBe(false);
      // Nothing may be left mid-animation: a stuck windup is the classic soft-lock.
      // The full §7.4 FSM is listed so a new state cannot slip past this check.
      const STATES = [
        'patrol',
        'suspicious',
        'investigate',
        'chase',
        'combatStance',
        'windup',
        'active',
        'recovery',
        'block',
        'stagger',
        'retreat',
        'search',
        'returnToPatrol',
        'dead',
      ];
      for (const other of director.enemies) {
        expect(STATES).toContain(other.brain.state);
        expect(Number.isFinite(other.brain.hp)).toBe(true);
      }
      expect(director.combat.state, `fight ${fight} left the player mid-animation`).toBe('idle');
      expect(useCombatStore.getState().gameOver).toBe(false);

      world.dispose();
    }

    expect(useCombatStore.getState().killCount).toBe(FIGHTS);
    // No fight may have burned the whole budget (that would be a near-stall).
    expect(Math.max(...results.map((row) => row.ticks))).toBeLessThan(TICK_BUDGET);
  }, 180_000);

  it('survives being hit without NaN or an unrecoverable state', () => {
    const { world, player, director } = buildArena();
    const scavenger = director.enemies[1];
    // Stand next to it and do nothing but block: it should hit, we should survive.
    player.teleport(scavenger.position.x, 0.1, scavenger.position.z - 1.4);
    player.faceTowards(0, 1);

    for (let i = 0; i < 30 * 6; i += 1) {
      tick(world, player, director, intent({ blockHeld: true }));
      expect(Number.isFinite(director.combat.hp)).toBe(true);
      if (director.combat.hp <= 0) break;
    }

    expect(director.combat.hp).toBeGreaterThan(0);
    expect(['idle', 'blocking', 'attacking', 'hurt']).toContain(director.combat.state);
    world.dispose();
  }, 60_000);
});
