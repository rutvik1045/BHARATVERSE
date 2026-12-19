// §19.4 — "patrol route holds 20 min without stuck". Listed as unrun in the
// Phase-12 regression matrix; this runs 20 simulated minutes of the market's
// NPCs (36,000 fixed ticks) with the player standing still, and fails on a stuck
// routine, a NaN, a teleport, or an NPC leaving the zone.
//
// Caveat, stated in the report: this is simulated time in one process, not a
// recording of a human watching a town for twenty minutes. It cannot catch
// things that need eyes (look-at jitter, foot sliding).
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';

import { getContent, zoneById } from '../../utils/contentSchema';
import { CombatDirector } from '../combat/combatDirector';
import { useCombatStore } from '../combat/combatStore';
import { PhysicsWorld } from '../physics/world';
import { PlayerController } from '../player/playerController';
import { NpcDirector } from './npcDirector';

const DT = 1 / 30;
const TICKS = 20 * 60 * 30; // 20 minutes

beforeAll(async () => {
  await RAPIER.init();
});

// The content has two kinds of NPC: walkers with waypoints (Naina at the gate,
// Kuldeep in the market, Ketan and his mother at the river) and stationary
// shopkeepers/guards with none. The soak asserts the right thing for each instead
// of pretending everyone walks.
const ZONES = ['Z1_GATE', 'Z2_TOWN', 'Z3_RIVER'] as const;

describe('NPC patrol soak (§19.4)', () => {
  it.each(ZONES)(
    'keeps every NPC in %s behaving for 20 simulated minutes',
    (zoneId) => {
      useCombatStore.getState().reset();
      const content = getContent();
      const zone = zoneById(zoneId);
      const world = new PhysicsWorld(content.tuning.player.gravity);
      for (const prop of zone.props) {
        if (prop.solid) world.addStaticBox(prop.pos, prop.size, prop.rotX, prop.rotY);
      }
      world.prewarm();

      const player = new PlayerController(world, zone.spawn, content.tuning);
      const combat = new CombatDirector(world, player, content, zone);
      const npcs = new NpcDirector(world, player, content, zone, combat);

      const expected = content.npcs.filter((npc) => npc.zone === zone.id).length;
      expect(npcs.count).toBeGreaterThan(0);
      expect(npcs.count).toBe(expected);
      // At least one NPC in these zones patrols, or this soak proves nothing.
      expect(
        content.npcs.filter((npc) => npc.zone === zone.id && (npc.waypoints?.length ?? 0) > 0)
          .length,
      ).toBeGreaterThan(0);

      const start = npcs.npcs.map((npc) => ({
        x: npc.position.x,
        y: npc.position.y,
        z: npc.position.z,
      }));
      const travelled = npcs.npcs.map(() => 0);
      const previous = npcs.npcs.map((npc) => ({ x: npc.position.x, z: npc.position.z }));
      const visited = npcs.npcs.map(() => new Set<string>());

      for (let tick = 0; tick < TICKS; tick += 1) {
        combat.step(DT, {
          light: false,
          heavy: false,
          dodge: false,
          blockHeld: false,
          sprinting: false,
          moveX: 0,
          moveZ: 0,
          cameraYaw: 0,
        });
        player.step(DT, {
          x: 0,
          z: 0,
          sprint: false,
          jump: false,
          cameraYaw: 0,
          externalX: 0,
          externalZ: 0,
        });
        world.step(DT);
        player.sync();
        combat.sync();
        npcs.step(DT);
        world.step(DT);

        npcs.npcs.forEach((npc, index) => {
          const step = Math.hypot(
            npc.position.x - previous[index].x,
            npc.position.z - previous[index].z,
          );
          // A patrolling NPC moves at ~1.2 m/s → ≤0.05 m per tick. Anything near a
          // metre in one tick is a teleport, which would hide a navigation bug.
          expect(step, `npc ${npc.def.id} jumped ${step.toFixed(2)} m in one tick`).toBeLessThan(
            0.9,
          );
          travelled[index] += step;
          previous[index] = { x: npc.position.x, z: npc.position.z };
          // Sample the coarse grid it has occupied, to prove it is not circling one tile.
          visited[index].add(`${Math.round(npc.position.x)},${Math.round(npc.position.z)}`);

          expect(Number.isFinite(npc.position.x)).toBe(true);
          expect(Number.isFinite(npc.position.y)).toBe(true);
          expect(Number.isFinite(npc.position.z)).toBe(true);
          expect(Math.abs(npc.position.x)).toBeLessThan(32);
          expect(Math.abs(npc.position.z)).toBeLessThan(32);
          expect(npc.position.y).toBeGreaterThan(-1);
          expect(npc.position.y).toBeLessThan(4);
        });
      }

      npcs.npcs.forEach((npc, index) => {
        const waypoints = npc.def.waypoints?.length ?? 0;
        const home = start[index];
        const drift = Math.hypot(npc.position.x - home.x, npc.position.z - home.z);

        if (waypoints > 0) {
          // Walkers cover real ground and visit more than one tile…
          expect(travelled[index], `walker ${npc.def.id} never moved`).toBeGreaterThan(2);
          expect(visited[index].size, `walker ${npc.def.id} never left its tile`).toBeGreaterThan(
            1,
          );
          // …and stay near their route rather than drifting across the zone.
          expect(drift, `walker ${npc.def.id} drifted ${drift.toFixed(1)} m`).toBeLessThan(16);
        } else {
          // Stationary NPCs must stay put: a guard sliding around is a bug.
          expect(
            travelled[index],
            `stationary ${npc.def.id} moved ${travelled[index].toFixed(2)} m`,
          ).toBeLessThan(2.5);
          expect(drift).toBeLessThan(2.5);
        }
      });

      world.dispose();
    },
    300_000,
  );
});
