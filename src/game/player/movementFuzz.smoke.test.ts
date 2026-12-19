// §19.1 — "5 minutes of random jumps incl. off ledges; no permanent fall states"
// and "50 wall pass-through attempts". Both were listed as unrun in the Phase-12
// regression matrix; this file runs them headlessly against the real Rapier world.
//
// What this is NOT: a human playing. It is a deterministic fuzz over the same
// controller the player drives, with a fixed seed so a failure can be replayed.
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';

import { getContent, zoneById } from '../../utils/contentSchema';
import { PhysicsWorld } from '../physics/world';
import { PlayerController } from './playerController';

const DT = 1 / 30;

/** Deterministic PRNG (mulberry32) so a failing run can be reproduced exactly. */
function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build(zoneId: string) {
  const content = getContent();
  const zone = zoneById(zoneId);
  const world = new PhysicsWorld(content.tuning.player.gravity);
  for (const prop of zone.props) {
    if (prop.solid) world.addStaticBox(prop.pos, prop.size, prop.rotX, prop.rotY);
  }
  world.prewarm();
  const player = new PlayerController(world, zone.spawn, content.tuning);
  return { world, player, zone };
}

function stepPlayer(
  world: PhysicsWorld,
  player: PlayerController,
  command: { x: number; z: number; sprint: boolean; jump: boolean },
) {
  player.step(DT, { ...command, cameraYaw: 0, externalX: 0, externalZ: 0 });
  world.step(DT);
  player.sync();
}

beforeAll(async () => {
  await RAPIER.init();
});

describe('movement fuzz (§19.1)', () => {
  it('survives five simulated minutes of random jumps without a permanent fall', () => {
    const { world, player, zone } = build('Z_TEST_RANGE');
    const random = rng(1337);
    const ticks = 5 * 60 * 30; // 5 minutes at the fixed 30 Hz logic rate
    let airborne = 0;
    let longestAirborne = 0;
    let jumps = 0;
    let minY = Infinity;

    let moveX = 0;
    let moveZ = 0;
    let sprint = false;

    for (let tick = 0; tick < ticks; tick += 1) {
      // Change direction every ~0.5–1.5 s; jump on ~8 % of opportunities.
      if (tick % 30 === 0) {
        const angle = random() * Math.PI * 2;
        moveX = Math.cos(angle);
        moveZ = Math.sin(angle);
        sprint = random() < 0.35;
      }
      const jump = random() < 0.08;
      if (jump) jumps += 1;

      stepPlayer(world, player, { x: moveX, z: moveZ, sprint, jump });

      expect(Number.isFinite(player.position.x)).toBe(true);
      expect(Number.isFinite(player.position.y)).toBe(true);
      expect(Number.isFinite(player.position.z)).toBe(true);
      minY = Math.min(minY, player.position.y);

      if (player.grounded) airborne = 0;
      else airborne += 1;
      longestAirborne = Math.max(longestAirborne, airborne);

      // Never leave the test range through a wall and never fall out of the world.
      expect(Math.abs(player.position.x)).toBeLessThan(60);
      expect(Math.abs(player.position.z)).toBeLessThan(60);
      expect(player.position.y).toBeGreaterThan(-5);
    }

    // 10 s of uninterrupted air is a fall-state bug; a long jump is ~1 s.
    expect(longestAirborne).toBeLessThan(30 * 10);
    expect(jumps).toBeGreaterThan(500);
    expect(player.position.y).toBeGreaterThan(minY - 1); // sanity on the tracking
    expect(zone.id).toBe('Z_TEST_RANGE');
    world.dispose();
  }, 120_000);

  it('recovers from a 20 m drop and ends grounded', () => {
    const { world, player } = build('Z_TEST_RANGE');
    player.teleport(0, 20, 0);
    for (let i = 0; i < 30 * 5; i += 1) {
      stepPlayer(world, player, { x: 0, z: 0, sprint: false, jump: false });
      if (player.grounded && i > 30) break;
    }
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeLessThan(6);
    expect(player.position.y).toBeGreaterThan(-1);
    world.dispose();
  }, 30_000);

  it('never walks through a wall in 50 attempts at odd angles', () => {
    const { world, player } = build('Z2_TOWN');
    const random = rng(424242);
    const colliders = zoneById('Z2_TOWN').props.filter(
      (prop) => prop.solid && prop.rotX === 0 && prop.rotY === 0 && prop.size[1] > 1.2,
    );
    expect(colliders.length).toBeGreaterThan(3);

    let penetrations = 0;

    for (let attempt = 0; attempt < 50; attempt += 1) {
      const prop = colliders[attempt % colliders.length];
      const halfX = prop.size[0] / 2;
      const halfZ = prop.size[2] / 2;
      // Stand just clear of the face, on the side that is inside the zone (the
      // market floor ends at ±30, so an outside approach would test falling, not
      // walls). A random tangent keeps the angle off-axis.
      const toCentreX = -prop.pos[0];
      const toCentreZ = -prop.pos[2];
      const centreLength = Math.hypot(toCentreX, toCentreZ) || 1;
      const tangent = (random() - 0.5) * 0.9;
      const dirX = toCentreX / centreLength;
      const dirZ = toCentreZ / centreLength;
      const reach = Math.max(halfX, halfZ) + 1.6;
      const start = {
        x: prop.pos[0] + (dirX * Math.cos(tangent) - dirZ * Math.sin(tangent)) * reach,
        z: prop.pos[2] + (dirX * Math.sin(tangent) + dirZ * Math.cos(tangent)) * reach,
      };
      player.teleport(start.x, 1.2, start.z);
      const towardX = prop.pos[0] - start.x;
      const towardZ = prop.pos[2] - start.z;
      const length = Math.hypot(towardX, towardZ) || 1;

      for (let i = 0; i < 60; i += 1) {
        stepPlayer(world, player, {
          x: towardX / length,
          z: towardZ / length,
          sprint: true,
          jump: false,
        });
      }

      // Capsule radius is ~0.35; allow a little contact slack, not a pass-through.
      const insideX = Math.abs(player.position.x - prop.pos[0]) < halfX + 0.15;
      const insideZ = Math.abs(player.position.z - prop.pos[2]) < halfZ + 0.15;
      const inside = insideX && insideZ;
      if (inside) penetrations += 1;

      expect(player.position.y).toBeGreaterThan(-2);
      expect(Math.abs(player.position.x)).toBeLessThan(40);
      expect(Math.abs(player.position.z)).toBeLessThan(40);
    }

    expect(penetrations, 'attempts that ended inside a wall').toBe(0);
    world.dispose();
  }, 120_000);
});
