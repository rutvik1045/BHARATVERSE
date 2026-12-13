// Headless integration smoke test (L2, §16): real Rapier world, real arena
// colliders, real player controller, real director. Proves the combat loop wires
// together without a browser — the automated half of the Phase-5 gate.
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { getContent, zoneById } from '../../utils/contentSchema';
import { PlayerController } from '../player/playerController';
import { PhysicsWorld } from '../physics/world';
import { CombatDirector, type DirectorIntent } from './combatDirector';
import { useCombatStore } from './combatStore';

const DT = 1 / 30;

const intent = (overrides: Partial<DirectorIntent> = {}): DirectorIntent => ({
  light: false,
  heavy: false,
  dodge: false,
  blockHeld: false,
  sprinting: false,
  moveX: 0,
  moveZ: 0,
  cameraYaw: 0,
  ...overrides,
});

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
  return { world, player, director, zone };
}

function tickGame(
  world: PhysicsWorld,
  player: PlayerController,
  director: CombatDirector,
  command: DirectorIntent,
  frames = 1,
) {
  for (let i = 0; i < frames; i += 1) {
    // Held inputs persist; one-shot inputs only fire on the first frame.
    director.step(DT, {
      ...command,
      light: i === 0 && command.light,
      heavy: i === 0 && command.heavy,
      dodge: i === 0 && command.dodge,
    });
    const combat = director.combat;
    const locked = combat.state === 'attacking' || combat.state === 'dodging' || combat.state === 'hurt';
    player.step(DT, {
      x: locked ? 0 : command.moveX,
      z: locked ? 0 : command.moveZ,
      sprint: false,
      jump: false,
      cameraYaw: 0,
      externalX: combat.dodgeVelocity.x,
      externalZ: combat.dodgeVelocity.z,
    });
    world.step(DT);
    player.sync();
    director.sync();
  }
}

/** Places the player just outside the enemy and turns them to face it. */
function placeInFrontOfEnemy(
  player: PlayerController,
  director: CombatDirector,
  index: number,
  gap = 1.5,
) {
  const enemy = director.enemies[index];
  // Enemies start facing −Z, so stand in front of them at −Z and face back.
  player.teleport(enemy.position.x, 0.1, enemy.position.z - gap);
  player.faceTowards(0, 1);
  return enemy;
}

beforeAll(async () => {
  await RAPIER.init();
});

beforeEach(() => {
  useCombatStore.getState().reset();
});

describe('CombatDirector on the real arena (§7.3/§7.4)', () => {
  it('spawns the arena encounter from frame data', () => {
    const { world, director } = buildArena();
    expect(director.enemies).toHaveLength(3);
    expect(director.enemies[0].archetypeId).toBe('E_TRAINING_DUMMY');
    expect(director.enemies[0].brain.archetype.passive).toBe(true);
    expect(director.enemies.slice(1).every((e) => e.archetypeId === 'E_SCAVENGER')).toBe(true);
    expect(director.combat.hp).toBe(100);
    world.dispose();
  });

  it('lands a light attack once per swing, in the active window only', () => {
    const { world, player, director } = buildArena();
    const enemy = placeInFrontOfEnemy(player, director, 0);
    const startHp = enemy.brain.hp;

    tickGame(world, player, director, intent({ light: true }), 32);

    expect(director.combat.state).toBe('idle');
    expect(startHp - enemy.brain.hp).toBe(10);
    world.dispose();
  });

  it('never damages an enemy standing behind the player', () => {
    const { world, player, director } = buildArena();
    const enemy = placeInFrontOfEnemy(player, director, 0);
    player.faceTowards(0, -1); // turn away from the enemy
    const startHp = enemy.brain.hp;

    tickGame(world, player, director, intent({ light: false }), 1);
    // Face away immediately before the swing so auto-face cannot re-target.
    player.faceTowards(0, -1);
    director.combat.queueInput({ light: true });
    tickGame(world, player, director, intent(), 10);

    expect(enemy.brain.hp).toBe(startHp);
    world.dispose();
  });

  it('shouts on first sight and wakes the other scavenger', () => {
    const { world, player, director } = buildArena();
    // Stand in front of scavenger #1, inside its sight cone and LOS.
    placeInFrontOfEnemy(player, director, 1, 4);
    tickGame(world, player, director, intent(), 2);

    expect(useCombatStore.getState().shoutCount).toBeGreaterThan(0);
    const ally = director.enemies[2];
    expect(['suspicious', 'investigate', 'chase']).toContain(ally.brain.state);
    world.dispose();
  });

  it('lets the enemy land a readable windup strike on an idle player', () => {
    const { world, player, director } = buildArena();
    placeInFrontOfEnemy(player, director, 1); // a scavenger, not the dummy
    const combat = director.combat;

    tickGame(world, player, director, intent(), 120);

    expect(combat.hp).toBeLessThan(combat.hpMax);
    world.dispose();
  });

  it('blocks the enemy hit with RMB held and keeps health intact', () => {
    const { world, player, director } = buildArena();
    placeInFrontOfEnemy(player, director, 1);
    const combat = director.combat;

    tickGame(world, player, director, intent({ blockHeld: true }), 90);

    expect(combat.hp).toBe(combat.hpMax);
    world.dispose();
  });

  it('raises the game-over flag on death and clears it on restart', () => {
    const { world, player, director } = buildArena();
    placeInFrontOfEnemy(player, director, 1);
    director.combat.hp = 4;

    tickGame(world, player, director, intent(), 90);
    expect(director.combat.state).toBe('dead');
    expect(useCombatStore.getState().gameOver).toBe(true);

    director.restart();
    expect(director.combat.state).toBe('idle');
    expect(director.combat.hp).toBe(director.combat.hpMax);
    expect(useCombatStore.getState().gameOver).toBe(false);
    expect(director.enemies.every((enemy) => enemy.brain.alive)).toBe(true);
    world.dispose();
  });

  it('awards XP and counts a kill when an enemy dies, once', () => {
    const { world, player, director } = buildArena();
    const enemy = placeInFrontOfEnemy(player, director, 1);
    enemy.brain.hp = 5;
    const xpBefore = director.combat.xp;

    tickGame(world, player, director, intent({ light: true }), 30);
    expect(enemy.brain.alive).toBe(false);
    expect(director.combat.xp).toBeGreaterThan(xpBefore);
    expect(useCombatStore.getState().killCount).toBe(1);

    tickGame(world, player, director, intent(), 20);
    expect(useCombatStore.getState().killCount).toBe(1);
    world.dispose();
  });
});
