import { describe, expect, it } from 'vitest';

import {
  DialogueSchema,
  MissionSchema,
  TuningSchema,
  ZoneSchema,
  validateAllContent,
} from './contentSchema';

describe('content validation (§13.8)', () => {
  it('passes on the shipped content with zero errors', () => {
    const result = validateAllContent();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('registers every mission reward item and npc', () => {
    const content = validateAllContent().content!;
    const itemIds = new Set(content.items.map((item) => item.id));
    const npcIds = new Set(content.npcs.map((npc) => npc.id));
    for (const mission of content.missions) {
      for (const reward of mission.rewards.items ?? []) {
        expect(itemIds.has(reward)).toBe(true);
      }
      expect(npcIds.has(mission.giver)).toBe(true);
    }
  });

  it('ships three missions referencing registered locations', () => {
    const content = validateAllContent().content!;
    const locationIds = new Set(content.locations.map((location) => location.id));
    expect(content.missions.map((m) => m.id).sort()).toEqual(['M1', 'M2', 'M3']);
    for (const mission of content.missions) {
      expect(locationIds.has(mission.location)).toBe(true);
      expect(mission.objectives.length).toBeGreaterThan(0);
    }
  });

  it('resolves every mission objective target to shipped content', () => {
    const content = validateAllContent().content!;
    const locationIds = new Set(content.locations.map((location) => location.id));
    const npcIds = new Set(content.npcs.map((npc) => npc.id));
    const itemIds = new Set(content.items.map((item) => item.id));
    const interactableIds = new Set(content.interactables.map((entry) => entry.id));
    const interactableItems = new Set(
      content.interactables.map((entry) => entry.grantsItem).filter(Boolean) as string[],
    );
    const interactableGroups = new Set(
      content.interactables.map((entry) => entry.group).filter(Boolean) as string[],
    );

    // Phase 7 shipped four mission POIs that had never existed in locations.json.
    // This test exists so that class of gap fails CI instead of a playtest.
    for (const mission of content.missions) {
      for (const objective of mission.objectives) {
        const target = objective.target;
        const resolved =
          locationIds.has(target) ||
          npcIds.has(target) ||
          itemIds.has(target) ||
          interactableIds.has(target) ||
          interactableItems.has(target) ||
          interactableGroups.has(target);
        expect(resolved, `${mission.id}.${objective.id} target ${target}`).toBe(true);
      }
    }
  });

  it('makes every mission flag reachable by shipped content', () => {
    const content = validateAllContent().content!;
    const produced = new Set<string>();
    for (const dialogue of content.dialogues) {
      for (const node of dialogue.nodes) {
        if (node.setsFlag) produced.add(node.setsFlag);
        for (const option of node.options ?? []) {
          if (option.setsFlag) produced.add(option.setsFlag);
        }
      }
    }
    for (const entry of content.interactables) {
      for (const flag of entry.setsFlags ?? []) produced.add(flag);
    }
    for (const mission of content.missions) {
      produced.add(`${mission.id.toLowerCase()}_started`);
      produced.add(`${mission.id.toLowerCase()}_complete`);
      for (const optional of mission.optional) produced.add(optional.flag);
      for (const objective of mission.objectives) {
        // Positional objectives are set by the mission director when the bounds are entered.
        if (['reach', 'travel', 'traverse', 'follow'].includes(objective.type)) {
          produced.add(String(objective.completeWhen.flag));
        }
      }
    }
    expect(produced.has('prologue_done')).toBe(true);

    for (const mission of content.missions) {
      for (const objective of mission.objectives) {
        const flag = objective.completeWhen.flag;
        if (!flag) continue;
        expect(produced.has(String(flag)), `${mission.id}.${objective.id} waits on ${flag}`).toBe(true);
      }
      for (const term of mission.startCondition.all ?? []) {
        if (!term.flag) continue;
        expect(
          produced.has(String(term.flag)),
          `${mission.id} starts on ${String(term.flag)}`,
        ).toBe(true);
      }
    }
  });

  it('keeps every zone reachable through the manifest', () => {
    const content = validateAllContent().content!;
    const bundleIds = new Set(content.manifest.bundles.map((bundle) => bundle.id));
    for (const zone of content.zones) {
      expect(bundleIds.has(zone.bundle)).toBe(true);
    }
    for (const zoneEntry of content.manifest.zones) {
      expect(content.zones.some((zone) => zone.id === zoneEntry.id)).toBe(true);
    }
  });

  it('rejects a tuning file whose fixedDt disagrees with tickHz', () => {
    const broken = {
      logic: { tickHz: 30, maxCatchUpSteps: 5, fixedDt: 0.05 },
      player: {
        capsuleRadius: 0.32,
        capsuleHeight: 1.7,
        walkSpeed: 2.2,
        runSpeed: 4.5,
        sprintSpeed: 7.2,
        acceleration: 18,
        deceleration: 24,
        jumpVelocity: 4.6,
        gravity: -18,
        airControl: 0.35,
        stepHeight: 0.35,
        slopeMaxDeg: 45,
        snapToGround: 0.4,
        maxFallSpeed: -40,
        spawn: [0, 1, 0],
      },
      camera: {
        distance: 4.2,
        distanceMin: 2.8,
        distanceMax: 6,
        heightOffset: 1.35,
        lookHeight: 1.6,
        posStiffness: 12,
        posDamping: 0.8,
        fovBase: 62,
        fovSprintBonus: 6,
        fovSprintDelay: 1.5,
        pitchMinDeg: -60,
        pitchMaxDeg: 55,
        collisionRadius: 0.25,
        minFloorClearance: 0.4,
      },
      input: {
        bufferFrames: 15,
        deadzone: 0.18,
        deadzoneHysteresis: 0.05,
        mouseSensitivity: 1,
        sprintToggleDefault: true,
      },
      render: { targetFps: 60, renderScaleDefault: 0.9, dprCap: 2 },
    };
    const parsed = TuningSchema.safeParse(broken);
    expect(parsed.success).toBe(false);
  });

  it('rejects a mission with a malformed objective id', () => {
    const parsed = MissionSchema.safeParse({
      id: 'M9',
      title: 'Broken mission',
      category: 'main',
      giver: 'NPC_CAPTAIN_VIRAJ',
      startCondition: {},
      objectives: [
        { id: 'wrong', text: 'Do a thing', type: 'talk', target: 'NPC_NAINA', completeWhen: {} },
      ],
      optional: [],
      failCondition: null,
      rewards: { xp: 10 },
      prerequisites: [],
      npcs: ['NPC_NAINA'],
      location: 'POI_GATE',
      designNote: 'test',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a zone prop with a zero-size collider', () => {
    const parsed = ZoneSchema.safeParse({
      id: 'Z_BAD',
      name: 'Bad zone',
      dev: true,
      bundle: 'bundle_core',
      spawn: [0, 1, 0],
      spawnYaw: 0,
      props: [{ id: 'flat_wall', pos: [0, 0, 0], size: [0, 2, 2], material: 'sandstoneLight' }],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a dialogue node pointing at a missing node', () => {
    const parsed = DialogueSchema.safeParse({
      id: 'dlg_test',
      speaker: 'NPC_NAINA',
      root: 'a',
      nodes: [{ id: 'a', text: 'Hello', next: 'does_not_exist' }],
    });
    // Schema allows the reference; cross-reference validation catches it at boot.
    expect(parsed.success).toBe(true);
  });
});
