// L2/L3 integration (§16): the three shipped missions walked start-to-finish in
// one scripted session, across all three zones, against the real content.
//
// This is the honest substitute for the "3 guided runs" gate: there is no
// headless browser here, so each run is a scripted headless equivalent that
// drives the real MissionDirector + real Rapier worlds + real stores. Dialogue
// flag writes are scripted at the exact nodes the trees set them, and the
// dialogue trees themselves are covered by dialogueRuntime + npcDirector tests.
import RAPIER from '@dimforge/rapier3d-compat';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { getContent, zoneById, type GameContent } from '../../utils/contentSchema';
import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useMissionStore } from '../../store/useMissionStore';
import { useNpcStore } from '../../store/useNpcStore';
import { useTimeStore } from '../../store/useTimeStore';
import { useUiStore } from '../../store/useUiStore';
import { checkpointFor, resetCheckpoint } from '../checkpoint';
import { CombatDirector } from '../combat/combatDirector';
import { addCombatXp, restartCombat, setCombatDirector } from '../combat/combatSession';
import { closeDialogue } from '../dialogue/dialogueController';
import type { PlayerController } from '../player/playerController';
import { PlayerController as Player } from '../player/playerController';
import { PhysicsWorld } from '../physics/world';
import { SaveV1Schema } from '../../utils/saveSchema';
import { MissionDirector } from './missionDirector';
import {
  missionRuntime,
  missionSaveFragment,
  missionSnapshot,
  resetMissionSession,
} from './missionSession';


interface ZoneRig {
  world: PhysicsWorld;
  player: PlayerController;
  combat: CombatDirector;
  missions: MissionDirector;
}

let content: GameContent;

beforeAll(async () => {
  await RAPIER.init();
  content = getContent();
});

function buildZone(zoneId: string): ZoneRig {
  const zone = zoneById(zoneId);
  const world = new PhysicsWorld(content.tuning.player.gravity);
  for (const prop of zone.props) {
    if (prop.solid) world.addStaticBox(prop.pos, prop.size, prop.rotX, prop.rotY);
  }
  world.prewarm();
  const player = new Player(world, zone.spawn, content.tuning);
  const combat = new CombatDirector(world, player, content, zone);
  setCombatDirector(combat);
  const missions = new MissionDirector(player, zone, content);
  return { world, player, combat, missions };
}

function dispose(rig: ZoneRig): void {
  setCombatDirector(null);
  rig.world.dispose();
}

/** Stand 1.2 m south of a world object, looking north (forward = −Z). */
function approach(rig: ZoneRig, x: number, z: number, feetY = 0.1): void {
  rig.player.teleport(x, feetY, z + 1.2);
  rig.player.faceTowards(0, -1);
}

function tick(rig: ZoneRig, times = 1): void {
  for (let index = 0; index < times; index += 1) rig.missions.step();
}

function resetGame(): void {
  closeDialogue();
  resetMissionSession();
  useFlagStore.getState().clear();
  useInventoryStore.getState().reset();
  useTimeStore.getState().reset();
  useNpcStore.getState().reset();
  useMissionStore.getState().reset();
  useUiStore.setState({ screen: 'game', paused: false, activeZone: 'Z1_GATE', pendingZone: null });
  resetCheckpoint();
}

beforeEach(() => {
  resetGame();
});

afterEach(() => {
  closeDialogue();
  useNpcStore.getState().reset();
});

describe('Phase 7 gate — three missions in one session', () => {
  it.each([0, 1, 2])('run %i completes M1 → M2 → M3 with no soft-lock', (run) => {
    // ---------------------------------------------------------------- Z1 · M1
    const gate = buildZone('Z1_GATE');
    // Elder Bhuvan's dialogue writes this on the "I will go" option.
    useFlagStore.getState().setFlag('prologue_done');
    tick(gate, 2);

    expect(missionRuntime().stateOf('M1')).toBe('active');
    expect(useMissionStore.getState().title).toBe('The Sealed Letter');
    expect(useMissionStore.getState().objectives.length).toBeLessThanOrEqual(3);
    // O1 (reach the gate) completes from the spawn point; O2 is now live.
    expect(missionRuntime().objectiveStateOf('M1', 'O2')).toBe('active');

    // Gate guard dialogue → Viraj option.
    useFlagStore.getState().setFlag('m1_guard_talked');
    tick(gate);
    expect(missionRuntime().objectiveStateOf('M1', 'O3')).toBe('active');
    useFlagStore.getState().setFlag('m1_gate_talked');
    tick(gate);
    expect(missionRuntime().objectiveStateOf('M1', 'O4')).toBe('active');

    // O4 is positional: walk to the duty-post stairs.
    gate.player.teleport(-3.5, 0.1, 19);
    tick(gate);

    expect(missionRuntime().stateOf('M1')).toBe('complete');
    expect(useFlagStore.getState().hasFlag('m1_complete')).toBe(true);
    expect(useInventoryStore.getState().count('ITM_TOKEN_01')).toBe(1);
    expect(useInventoryStore.getState().count('ITM_NOTE_GATE_LEDGER')).toBe(1);
    expect(useMissionStore.getState().banner?.kind).toBe('complete');

    // §17 gate: rewards are granted exactly once. Extra ticks change nothing.
    const xpAfterComplete = gate.combat.combat.xp;
    const itemsAfterComplete = { ...useInventoryStore.getState().items };
    tick(gate, 3);
    expect(gate.combat.combat.xp).toBe(xpAfterComplete);
    expect(useInventoryStore.getState().items).toEqual(itemsAfterComplete);
    expect(missionSnapshot().rewardsGranted).toEqual(['M1']);

    // §8.11 checkpoint restart puts the player back at the mission checkpoint.
    const checkpoint = checkpointFor('Z1_GATE', zoneById('Z1_GATE').spawn);
    restartCombat();
    expect(gate.player.position.x).toBeCloseTo(checkpoint[0], 3);
    expect(gate.player.position.z).toBeCloseTo(checkpoint[2], 3);

    // Travel to the market through the world object the HUD prompts for.
    approach(gate, 0, 28.6);
    expect(gate.missions.interact('INT_GATE_ROAD_TOWN')).toBe(true);
    expect(useFlagStore.getState().hasFlag('visited_z2_town')).toBe(true);
    expect(useUiStore.getState().pendingZone).toBe('Z2_TOWN');
    useUiStore.getState().finishLoad();
    expect(useUiStore.getState().activeZone).toBe('Z2_TOWN');
    dispose(gate);

    // ---------------------------------------------------------------- Z2 · M2
    const market = buildZone('Z2_TOWN');
    // Bench → wait for dusk (§7.6: M2's window is dusk).
    approach(market, 2, 10);
    expect(market.missions.interact('INT_MARKET_BENCH')).toBe(true);
    expect(useTimeStore.getState().timeOfDay).toBe('dusk');
    tick(market);

    expect(missionRuntime().stateOf('M2')).toBe('active');
    expect(useFlagStore.getState().hasFlag('m2_started')).toBe(true);
    // The shrine side mission unlocked by M1 runs alongside the main line.
    expect(missionRuntime().stateOf('M3')).toBe('active');

    // Dhanraj's dialogue writes dhanraj_met (optional: dhanraj_pressed).
    useFlagStore.getState().setFlag('dhanraj_met');
    if (run === 2) useFlagStore.getState().setFlag('dhanraj_pressed');
    tick(market);
    expect(missionRuntime().objectiveStateOf('M2', 'O2')).toBe('active');

    const spots =
      run === 1
        ? ['INT_ALLEY_SPOT_SACK', 'INT_ALLEY_SPOT_BARREL', 'INT_ALLEY_SPOT_CRATE']
        : ['INT_ALLEY_SPOT_CRATE', 'INT_ALLEY_SPOT_BARREL', 'INT_ALLEY_SPOT_SACK'];
    for (const id of spots) {
      const spot = content.interactables.find((entry) => entry.id === id)!;
      approach(market, spot.position[0], spot.position[2], spot.position[1] + 0.1);
      expect(market.missions.interact(id)).toBe(true);
      tick(market);
    }
    expect(useInventoryStore.getState().count('ITM_LEDGER_01')).toBe(1);
    expect(missionRuntime().objectiveStateOf('M2', 'O3')).toBe('active');

    useFlagStore.getState().setFlag('m2_delivered');
    tick(market);
    expect(missionRuntime().stateOf('M2')).toBe('complete');
    expect(useInventoryStore.getState().coins).toBe(60);
    expect(useInventoryStore.getState().count('ITM_FAVOUR_DHANRAJ')).toBe(1);

    const coinsAfterM2 = useInventoryStore.getState().coins;
    tick(market, 3);
    expect(useInventoryStore.getState().coins).toBe(coinsAfterM2);

    // Optional objective paid once (only the run that pressed him).
    const journal = useMissionStore.getState().journal.map((entry) => entry.text);
    expect(journal.some((line) => line.includes('Press Dhanraj harder') || line.includes('Optional'))).toBe(
      run === 2,
    );

    // Wharf road.
    approach(market, 0, -24.5);
    expect(market.missions.interact('INT_MARKET_ROAD_WHARF')).toBe(true);
    useUiStore.getState().finishLoad();
    dispose(market);

    // ---------------------------------------------------------------- Z3 · M3
    const river = buildZone('Z3_RIVER');
    expect(missionRuntime().stateOf('M3')).toBe('active');
    expect(missionRuntime().currentObjective('M3')?.objective.id).toBe('O1');

    // O1 travel: the shrine apron sits behind the pier line.
    river.player.teleport(0, 1.7, -18.4);
    tick(river);
    expect(missionRuntime().objectiveStateOf('M3', 'O1')).toBe('complete');
    expect(missionRuntime().objectiveStateOf('M3', 'O2')).toBe('active');

    // O2 traverse: step back onto the pier span.
    river.player.teleport(0, 1.7, -14);
    tick(river);
    expect(missionRuntime().objectiveStateOf('M3', 'O2')).toBe('complete');
    expect(missionRuntime().objectiveStateOf('M3', 'O3')).toBe('active');

    // O3 puzzle: the door refuses without both weights; refusing is not a soft-lock.
    useNpcStore.getState().reset();
    approach(river, 0, -20.4, 1.7);
    expect(river.missions.interact('INT_SHRINE_DOOR')).toBe(true);
    expect(useFlagStore.getState().hasFlag('m3_door_open')).toBe(false);
    expect(useNpcStore.getState().barks.length).toBeGreaterThan(0);
    expect(missionRuntime().objectiveStateOf('M3', 'O3')).toBe('active');

    // Step both plates (order varies by run), then the door opens.
    const plates = run === 0 ? ['INT_SHRINE_PLATE_A', 'INT_SHRINE_PLATE_B'] : ['INT_SHRINE_PLATE_B', 'INT_SHRINE_PLATE_A'];
    for (const id of plates) {
      const plate = content.interactables.find((entry) => entry.id === id)!;
      river.player.teleport(plate.position[0], 1.7, plate.position[2]);
      tick(river);
    }
    expect(useFlagStore.getState().hasFlag('m3_plate_a')).toBe(true);
    expect(useFlagStore.getState().hasFlag('m3_plate_b')).toBe(true);

    approach(river, 0, -20.4, 1.7);
    expect(river.missions.interact('INT_SHRINE_DOOR')).toBe(true);
    expect(useFlagStore.getState().hasFlag('m3_door_open')).toBe(true);
    tick(river);
    expect(missionRuntime().objectiveStateOf('M3', 'O4')).toBe('active');

    // O4 retrieve: the pickup grants the charm and satisfies the item condition.
    approach(river, 0, -20.6, 1.7);
    expect(river.missions.interact('INT_SHRINE_CHARM')).toBe(true);
    tick(river);
    expect(useInventoryStore.getState().count('ITM_CHARM_01')).toBe(1);
    expect(missionRuntime().objectiveStateOf('M3', 'O5')).toBe('active');

    // O5 return to Ketan.
    useFlagStore.getState().setFlag('m3_returned');
    tick(river);
    expect(missionRuntime().stateOf('M3')).toBe('complete');
    expect(useInventoryStore.getState().coins).toBe(110);
    // The charm is a unique quest item: the pickup owns it, the reward must not duplicate it.
    expect(useInventoryStore.getState().count('ITM_CHARM_01')).toBe(1);

    // No mission left active, and a last pass grants nothing new.
    expect(missionRuntime().activeMissions()).toHaveLength(0);
    const finalSnapshot = JSON.stringify(missionSnapshot());
    tick(river, 3);
    expect(JSON.stringify(missionSnapshot())).toBe(finalSnapshot);
    expect(missionSnapshot().completed.sort()).toEqual(['M1', 'M2', 'M3']);

    // §12.1 shape: the mission block the save system will persist parses.
    const fragment = missionSaveFragment();
    expect(SaveV1Schema.shape.missions.safeParse(fragment).success).toBe(true);
    expect(fragment.completed.sort()).toEqual(['M1', 'M2', 'M3']);
    expect(fragment.active).toEqual([]);

    // XP sanity: every payout went through the live combat session.
    addCombatXp(0);
    expect(river.combat.combat.level).toBeGreaterThanOrEqual(1);
    expect(river.combat.combat.xp + (river.combat.combat.level - 1) * 100).toBeGreaterThan(0);

    dispose(river);
  });
});
