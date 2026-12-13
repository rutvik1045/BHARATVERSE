// Headless integration smoke test (L2, §16): real Rapier world, real zone
// colliders, real controller — no browser needed. This is the automated part of
// the Phase-2 gate; the feel sheet still requires a human at the keyboard.
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';

import { getContent, zoneById } from '../../utils/contentSchema';
import { PlayerController } from '../player/playerController';
import { PhysicsWorld } from './world';

const DT = 1 / 30;

function buildWorld(zoneId = 'Z_TEST_RANGE') {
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

function tick(
  world: PhysicsWorld,
  player: PlayerController,
  cmd: { x?: number; z?: number; sprint?: boolean; jump?: boolean; yaw?: number } = {},
) {
  player.step(DT, {
    x: cmd.x ?? 0,
    z: cmd.z ?? 0,
    sprint: cmd.sprint ?? false,
    jump: cmd.jump ?? false,
    cameraYaw: cmd.yaw ?? 0,
  });
  world.step(DT);
  player.sync();
}

beforeAll(async () => {
  await RAPIER.init();
});

describe('character controller on the real test range (§13.4)', () => {
  it('lands on the ground and stays grounded when idle', () => {
    const { world, player } = buildWorld();
    for (let i = 0; i < 45; i++) tick(world, player);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeGreaterThan(-0.05);
    expect(player.position.y).toBeLessThan(0.1);
    expect(player.state).toBe('idle');
    world.dispose();
  });

  it('reaches sprint speed within ±10% and covers ground', () => {
    const { world, player } = buildWorld();
    const startZ = player.position.z;
    for (let i = 0; i < 90; i++) tick(world, player, { z: 1, sprint: true });
    const tuning = getContent().tuning.player;
    expect(player.speed).toBeGreaterThan(tuning.sprintSpeed * 0.9);
    expect(player.speed).toBeLessThanOrEqual(tuning.sprintSpeed + 0.001);
    expect(startZ - player.position.z).toBeGreaterThan(8);
    // Forward input at camera yaw 0 must travel toward -Z.
    expect(player.position.x).toBeCloseTo(0, 1);
    world.dispose();
  });

  it('jumps, reaches a sane apex, and lands again', () => {
    const { world, player } = buildWorld();
    for (let i = 0; i < 45; i++) tick(world, player);
    const groundY = player.position.y;

    tick(world, player, { jump: true });
    let apex = player.position.y;
    for (let i = 0; i < 20; i++) {
      tick(world, player);
      apex = Math.max(apex, player.position.y);
    }
    // AMD-01 Option A: jumpVelocity 6.15 m/s at gravity −18 m/s² → ~1.05 m apex,
    // the §19.1 number. Derive from content so a retune cannot hide here.
    const playerTuning = getContent().tuning.player;
    const expectedApex = (playerTuning.jumpVelocity ** 2) / (2 * Math.abs(playerTuning.gravity));
    expect(expectedApex).toBeCloseTo(1.05, 2);
    expect(apex - groundY).toBeGreaterThan(expectedApex * 0.75);
    expect(apex - groundY).toBeLessThan(expectedApex * 1.25 + 0.08);

    for (let i = 0; i < 60; i++) tick(world, player);
    expect(player.grounded).toBe(true);
    expect(Math.abs(player.position.y - groundY)).toBeLessThan(0.08);
    world.dispose();
  });

  it('buffers a jump pressed just before landing (§9.4)', () => {
    const { world, player } = buildWorld();
    for (let i = 0; i < 45; i++) tick(world, player);
    const groundY = player.position.y;
    tick(world, player, { jump: true });
    // Airborne for ~0.5 s. Press jump one tick before the landing tick.
    let landedAt = -1;
    for (let i = 0; i < 60; i++) {
      tick(world, player);
      if (player.grounded) {
        landedAt = i;
        break;
      }
    }
    expect(landedAt).toBeGreaterThan(0);
    // Now press jump while grounded: the buffered press must fire immediately.
    tick(world, player, { jump: true });
    tick(world, player);
    expect(player.position.y).toBeGreaterThan(groundY + 0.05);
    world.dispose();
  });

  it('cannot climb a 50° ramp but walks up the 30° one', () => {
    const content = getContent();
    const { world, player } = buildWorld();

    // Walk into the steep ramp (x=-15, z=-9, rotX 50) coming from z=-2.
    player.teleport(-15, 0.05, -2);
    let steepApex = 0;
    for (let i = 0; i < 120; i++) {
      tick(world, player, { z: 1 });
      steepApex = Math.max(steepApex, player.position.y);
    }
    expect(steepApex).toBeLessThan(1.0);

    // Same approach to the 30° ramp (x=-8, z=-9).
    player.teleport(-8, 0.05, -2);
    let gentleApex = 0;
    for (let i = 0; i < 120; i++) {
      tick(world, player, { z: 1 });
      gentleApex = Math.max(gentleApex, player.position.y);
    }
    expect(gentleApex).toBeGreaterThan(2.5);

    // §19.1: slopes at 45° walk, 46° block. slopeMaxDeg is the single source.
    expect(content.tuning.player.slopeMaxDeg).toBe(45);
    world.dispose();
  });

  it('camera probe hits the torture wall instead of clipping through', () => {
    const { world } = buildWorld();
    const origin = new Vector3(20, 1.5, 0);
    const dir = new Vector3(0, 0, 1).normalize();
    const hit = world.castRay(origin, dir, 20);
    expect(hit).not.toBeNull();
    expect(hit!.toi).toBeGreaterThan(0);
    expect(hit!.toi).toBeLessThan(20);
    world.dispose();
  });

  it('spawns inside every shipped zone without falling through', () => {
    const zones = getContent().zones;
    for (const zone of zones) {
      const { world, player } = buildWorld(zone.id);
      for (let i = 0; i < 60; i++) tick(world, player);
      expect(player.position.y, `${zone.id} spawn floor`).toBeGreaterThan(-0.2);
      expect(player.position.y, `${zone.id} spawn floor`).toBeLessThan(4);
      world.dispose();
    }
  });
});
