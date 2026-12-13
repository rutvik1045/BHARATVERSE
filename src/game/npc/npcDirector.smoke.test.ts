// L2 integration (§16): real Rapier world + real zone data + real NPC director.
// Proves placement, facing-based interaction and the dialogue hand-off.
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { getContent, zoneById } from '../../utils/contentSchema';
import { useFlagStore } from '../../store/useFlagStore';
import { useNpcStore } from '../../store/useNpcStore';
import { CombatDirector } from '../combat/combatDirector';
import { useCombatStore } from '../combat/combatStore';
import {
  advanceDialogue,
  chooseDialogue,
  closeDialogue,
  isDialogueOpen,
} from '../dialogue/dialogueController';
import { useDialogueStore } from '../dialogue/dialogueStore';
import { PlayerController } from '../player/playerController';
import { PhysicsWorld } from '../physics/world';
import { NpcDirector } from './npcDirector';

const DT = 1 / 30;

function buildZone(zoneId = 'Z1_GATE') {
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
  return { world, player, combat, npcs, zone };
}

function tick(
  world: PhysicsWorld,
  player: PlayerController,
  combat: CombatDirector,
  npcs: NpcDirector,
) {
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
  npcs.step(DT);
  player.step(DT, { x: 0, z: 0, sprint: false, jump: false, cameraYaw: 0 });
  world.step(DT);
  player.sync();
  combat.sync();
  npcs.sync();
}

beforeAll(async () => {
  await RAPIER.init();
});

beforeEach(() => {
  closeDialogue();
  useFlagStore.getState().clear();
  useNpcStore.getState().reset();
  useCombatStore.getState().reset();
});

describe('NpcDirector placement (§7.5)', () => {
  it('places the river-gate cast from data and no one else', () => {
    const { world, npcs } = buildZone();
    const content = getContent();
    const expected = content.npcs.filter((npc) => npc.zone === 'Z1_GATE');
    expect(npcs.count).toBe(expected.length);
    expect(npcs.npcs.map((npc) => npc.def.id).sort()).toEqual(
      expected.map((npc) => npc.id).sort(),
    );
    world.dispose();
  });

  it('keeps the town and river front non-empty too', () => {
    const town = buildZone('Z2_TOWN');
    expect(town.npcs.count).toBe(2);
    town.world.dispose();

    const river = buildZone('Z3_RIVER');
    expect(river.npcs.count).toBe(2);
    river.world.dispose();
  });

  it('shows no prompt for a crowd of zero — the arena has no NPCs', () => {
    const { world, npcs } = buildZone('Z_COMBAT_ARENA');
    expect(npcs.count).toBe(0);
    expect(npcs.interactable()).toBeNull();
    world.dispose();
  });
});

describe('interaction + dialogue hand-off', () => {
  it('prompts only when facing the NPC inside the radius', () => {
    const { world, player, combat, npcs } = buildZone();
    const bhuvan = npcs.npcs.find((npc) => npc.def.id === 'NPC_ELDER_BHUVAN')!;

    player.teleport(bhuvan.position.x, 0.1, bhuvan.position.z - 2);
    player.faceTowards(0, 1);
    tick(world, player, combat, npcs);
    expect(npcs.interactable()?.def.id).toBe('NPC_ELDER_BHUVAN');
    // Prompt ownership moved to the interaction coordinator (§7.9) in Phase 7;
    // the director now publishes ranked candidates instead of writing the store.
    const facing = npcs.candidates();
    expect(facing.map((candidate) => candidate.id)).toContain('NPC_ELDER_BHUVAN');
    expect(facing[0].priority).toBe(1);

    player.faceTowards(0, -1); // turn around
    tick(world, player, combat, npcs);
    expect(npcs.interactable()).toBeNull();
    expect(npcs.candidates()).toHaveLength(0);
    world.dispose();
  });

  it('opens the real dialogue tree and writes the flag on the choice', () => {
    const { world, player, combat, npcs } = buildZone();
    const bhuvan = npcs.npcs.find((npc) => npc.def.id === 'NPC_ELDER_BHUVAN')!;
    player.teleport(bhuvan.position.x, 0.1, bhuvan.position.z - 2);
    player.faceTowards(0, 1);
    tick(world, player, combat, npcs);

    expect(npcs.interact()).toBe(true);
    expect(isDialogueOpen()).toBe(true);
    expect(useDialogueStore.getState().speakerName).toBe('Elder Bhuvan');
    expect(useDialogueStore.getState().page).toContain('boats');

    advanceDialogue();
    advanceDialogue();
    expect(useDialogueStore.getState().options).toHaveLength(2);
    chooseDialogue(1);
    expect(useFlagStore.getState().hasFlag('prologue_done')).toBe(true);
    advanceDialogue();
    expect(isDialogueOpen()).toBe(false);
    expect(useDialogueStore.getState().open).toBe(false);
    world.dispose();
  });

  it('refuses a second dialogue while one is open, and step-away closes cleanly', () => {
    const { world, player, combat, npcs } = buildZone();
    const bhuvan = npcs.npcs.find((npc) => npc.def.id === 'NPC_ELDER_BHUVAN')!;
    player.teleport(bhuvan.position.x, 0.1, bhuvan.position.z - 2);
    player.faceTowards(0, 1);
    tick(world, player, combat, npcs);

    expect(npcs.interact()).toBe(true);
    expect(npcs.interact()).toBe(false);
    closeDialogue();
    expect(isDialogueOpen()).toBe(false);
    world.dispose();
  });

  it('freezes NPC walking while the dialogue is open', () => {
    const { world, player, combat, npcs } = buildZone();
    const naina = npcs.npcs.find((npc) => npc.def.id === 'NPC_NAINA')!;
    player.teleport(naina.position.x, 0.1, naina.position.z - 2);
    player.faceTowards(0, 1);
    tick(world, player, combat, npcs);
    npcs.interact();
    expect(isDialogueOpen()).toBe(true);

    const before = { x: naina.position.x, z: naina.position.z };
    for (let i = 0; i < 30; i += 1) npcs.step(DT);
    expect(naina.position.x).toBeCloseTo(before.x, 5);
    expect(naina.position.z).toBeCloseTo(before.z, 5);
    world.dispose();
  });
});
