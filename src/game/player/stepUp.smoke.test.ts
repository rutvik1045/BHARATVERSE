// §13.4 — step contract. Phase 7's shrine route depends on the controller
// climbing 0.3 m ledges while still refusing ledges taller than stepHeight.
// Regression guard for the `steppableAhead` probe added in Phase 7.
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';

import { getContent } from '../../utils/contentSchema';
import { PhysicsWorld } from '../physics/world';
import { PlayerController } from './playerController';

const DT = 1 / 30;

beforeAll(async () => {
  await RAPIER.init();
});

function build(ledge: number) {
  const content = getContent();
  const world = new PhysicsWorld(content.tuning.player.gravity);
  world.addStaticBox([0, -0.5, 0], [40, 1, 60]);
  if (ledge > 0) world.addStaticBox([0, ledge / 2, 1], [10, ledge, 2]);
  world.prewarm();
  const player = new PlayerController(world, [0, 0.1, 6], content.tuning);
  return { world, player, content };
}

function walkNorth(world: PhysicsWorld, player: PlayerController, ticks: number) {
  for (let index = 0; index < ticks; index += 1) {
    player.step(DT, { x: 0, z: 1, sprint: false, jump: false, cameraYaw: 0 });
    world.step(DT);
    player.sync();
  }
}

describe('character controller step contract', () => {
  it('climbs a ledge inside stepHeight instead of treating it as a wall', () => {
    const { world, player, content } = build(0.3);
    expect(content.tuning.player.stepHeight).toBeGreaterThanOrEqual(0.3);
    // The ledge is only 2 m deep: sample while standing on it (≈45 ticks).
    walkNorth(world, player, 45);
    expect(player.position.y).toBeGreaterThan(0.25);
    expect(player.position.z).toBeLessThan(0.5); // on top of the ledge, past its face
    world.dispose();
  });

  it('still refuses a ledge taller than stepHeight', () => {
    const { world, player } = build(0.9);
    walkNorth(world, player, 90);
    expect(player.position.y).toBeLessThan(0.2);
    // Blocked in front of the face (z = 0, capsule radius 0.32).
    expect(player.position.z).toBeGreaterThan(0.25);
    world.dispose();
  });

  it('does not climb a 60° ramp', () => {
    const { world, player } = build(0);
    // Ramp face: 1.6 m of rise over 0.9 m of depth (~60°).
    world.addStaticBox([0, 0.8, 0.9], [10, 1.6, 0.2], 0, 0);
    walkNorth(world, player, 90);
    expect(player.position.y).toBeLessThan(0.4);
    world.dispose();
  });
});
