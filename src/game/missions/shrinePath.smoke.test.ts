// L2 physics evidence for the M3 approach: the dock → pier_a → pier_b → shrine
// apron route is actually jumpable with shipped tuning. No browser needed; this
// drives the real PlayerController against the real Z3 prop set at 30 Hz.
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';

import { getContent, zoneById } from '../../utils/contentSchema';
import { PlayerController } from '../player/playerController';
import { PhysicsWorld } from '../physics/world';

const DT = 1 / 30;

beforeAll(async () => {
  await RAPIER.init();
});

function buildRiver() {
  const content = getContent();
  const zone = zoneById('Z3_RIVER');
  const world = new PhysicsWorld(content.tuning.player.gravity);
  for (const prop of zone.props) {
    if (prop.solid) world.addStaticBox(prop.pos, prop.size, prop.rotX, prop.rotY);
  }
  world.prewarm();
  const player = new PlayerController(world, [0, 1.1, 18], content.tuning);
  return { world, player, zone };
}

/** Runs north (toward −Z) holding sprint, jumping at each pier gap edge. */
function runNorth(
  world: PhysicsWorld,
  player: PlayerController,
  ticks: number,
): { z: number; y: number; minY: number } {
  // Dock is walkable via its new steps; these are the two pier gaps plus the
  // 0.7 m rise onto the shrine base.
  const jumpEdges = [
    [-7.8, -6.6], // dock lip → pier_a (1.5 m gap)
    [-11.6, -10.4], // pier_a → pier_b (2.5 m gap, the "broken" span)
    [-17.2, -16.0], // pier_b → shrine base (0.7 m rise)
  ];
  let minY = player.position.y;
  for (let index = 0; index < ticks; index += 1) {
    const z = player.position.z;
    const jump =
      player.grounded &&
      jumpEdges.some(([edgeA, edgeB]) => z >= Math.min(edgeA, edgeB) && z <= Math.max(edgeA, edgeB));
    player.step(DT, { x: 0, z: 1, sprint: true, jump, cameraYaw: 0 });
    world.step(DT);
    player.sync();
    minY = Math.min(minY, player.position.y);
    if (player.position.z < -18.6) break;
  }
  return { z: player.position.z, y: player.position.y, minY };
}

describe('M3 shrine approach (§7.7)', () => {
  it('crosses the broken pier and lands on the shrine apron', () => {
    const { world, player } = buildRiver();
    const result = runNorth(world, player, 30 * 25);
    expect(result.minY).toBeGreaterThan(-12); // never fell through the world
    expect(result.z).toBeLessThan(-17.2); // past the pier line
    expect(result.y).toBeGreaterThan(1.4); // standing on the 1.7 m shrine base
    world.dispose();
  });
});
