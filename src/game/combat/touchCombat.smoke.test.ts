// L2 (§16) — "can combat be completed with touch input?" answered headlessly.
//
// The touch buttons do not call the combat system directly: they dispatch window
// events, which `attachTouchBridge` maps to the same intents the keyboard
// produces. This test drives the real bridge with real CustomEvents into the real
// arena, so the wiring a thumb would exercise is the wiring under test.
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { getContent, zoneById } from '../../utils/contentSchema';
import { PlayerController } from '../player/playerController';
import { PhysicsWorld } from '../physics/world';
import { attachTouchBridge, TOUCH_EVENTS, type TouchHandlers } from '../input/touchBridge';
import { CombatDirector, type DirectorIntent } from './combatDirector';
import { useCombatStore } from './combatStore';

const DT = 1 / 30;

interface TouchState {
  attack: boolean;
  dodge: boolean;
  blockHeld: boolean;
  interact: boolean;
}

/** Mirrors what InputController does with the bridge's callbacks. */
function bindTouch(state: TouchState) {
  const bus = new EventTarget();
  const handlers: TouchHandlers = {
    move: () => undefined,
    jump: () => undefined,
    attack: () => {
      state.attack = true;
    },
    dodge: () => {
      state.dodge = true;
    },
    block: (held) => {
      state.blockHeld = held;
    },
    interact: () => {
      state.interact = true;
    },
    pause: () => undefined,
  };
  const dispose = attachTouchBridge(handlers, bus as unknown as Window);
  const press = (event: keyof typeof TOUCH_EVENTS) =>
    bus.dispatchEvent(new CustomEvent(TOUCH_EVENTS[event]));
  return { press, dispose };
}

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

function tickWithTouch(
  world: PhysicsWorld,
  player: PlayerController,
  director: CombatDirector,
  state: TouchState,
  frames: number,
) {
  for (let i = 0; i < frames; i += 1) {
    const intent: DirectorIntent = {
      light: i === 0 ? state.attack : false,
      heavy: false,
      dodge: i === 0 ? state.dodge : false,
      blockHeld: state.blockHeld,
      sprinting: false,
      moveX: 0,
      moveZ: 0,
      cameraYaw: 0,
    };
    state.attack = false;
    state.dodge = false;
    director.step(DT, intent);
    const combat = director.combat;
    const locked =
      combat.state === 'attacking' || combat.state === 'dodging' || combat.state === 'hurt';
    player.step(DT, {
      x: 0,
      z: 0,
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
}

beforeAll(async () => {
  await RAPIER.init();
});

beforeEach(() => {
  useCombatStore.getState().reset();
});

describe('touch combat wiring (§8.3 / §11.G)', () => {
  it('lands a light attack from a single touch event', () => {
    const { world, player, director } = buildArena();
    const state: TouchState = { attack: false, dodge: false, blockHeld: false, interact: false };
    const touch = bindTouch(state);

    const enemy = director.enemies[0];
    player.teleport(enemy.position.x, 0.1, enemy.position.z - 1.5);
    player.faceTowards(0, 1);
    const startHp = enemy.brain.hp;

    touch.press('attack');
    expect(state.attack).toBe(true); // the bridge reached the game
    tickWithTouch(world, player, director, state, 32);

    expect(startHp - enemy.brain.hp).toBe(10);
    touch.dispose();
    world.dispose();
  });

  it('holds a block from pointer-down to pointer-up and keeps health intact', () => {
    const { world, player, director } = buildArena();
    const state: TouchState = { attack: false, dodge: false, blockHeld: false, interact: false };
    const touch = bindTouch(state);

    const enemy = director.enemies[1];
    player.teleport(enemy.position.x, 0.1, enemy.position.z - 1.5);
    player.faceTowards(0, 1);
    const startHp = director.combat.hp;

    touch.press('blockStart');
    expect(state.blockHeld).toBe(true);
    tickWithTouch(world, player, director, state, 120);
    touch.press('blockEnd');
    expect(state.blockHeld).toBe(false);

    expect(director.combat.hp).toBeGreaterThanOrEqual(startHp - 1);
    touch.dispose();
    world.dispose();
  });

  it('does nothing once the bridge is disposed', () => {
    const { world } = buildArena();
    const state: TouchState = { attack: false, dodge: false, blockHeld: false, interact: false };
    const touch = bindTouch(state);
    touch.dispose();

    touch.press('attack');
    touch.press('blockStart');
    expect(state.attack).toBe(false);
    expect(state.blockHeld).toBe(false);
    world.dispose();
  });
});
