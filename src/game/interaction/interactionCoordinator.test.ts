// §7.9 — one ranked ladder: mission objects > NPCs > pickups, one prompt.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useNpcStore } from '../../store/useNpcStore';
import type { MissionDirector } from '../missions/missionDirector';
import type { NpcDirector } from '../npc/npcDirector';
import { InteractionCoordinator } from './interactionCoordinator';
import type { InteractionCandidate } from './interactionTypes';

const candidate = (overrides: Partial<InteractionCandidate>): InteractionCandidate => ({
  id: 'X',
  kind: 'npc',
  name: 'Target',
  verb: 'Talk',
  priority: 1,
  x: 0,
  y: 1,
  z: 0,
  distance: 1,
  dot: 1,
  ...overrides,
});

function fakeProviders(missionCandidates: InteractionCandidate[], npcCandidates: InteractionCandidate[]) {
  const missionInteract = vi.fn(() => true);
  const npcInteract = vi.fn(() => true);
  const missions = {
    candidates: () => missionCandidates,
    handles: (id: string) => missionCandidates.some((entry) => entry.id === id),
    interact: missionInteract,
  } as unknown as MissionDirector;
  const npcs = {
    candidates: () => npcCandidates,
    interact: npcInteract,
  } as unknown as NpcDirector;
  return { missions, npcs, missionInteract, npcInteract };
}

beforeEach(() => {
  useNpcStore.getState().reset();
});

describe('interaction coordinator', () => {
  it('prompts the highest-priority target and publishes its verb', () => {
    const door = candidate({ id: 'INT_SHRINE_DOOR', kind: 'mission', name: 'Shrine door', verb: 'Open', priority: 2 });
    const viraj = candidate({ id: 'NPC_CAPTAIN_VIRAJ', kind: 'npc', name: 'Captain Viraj' });
    const { missions, npcs } = fakeProviders([door], [viraj]);
    const coordinator = new InteractionCoordinator(npcs, missions);

    coordinator.step();
    const prompt = useNpcStore.getState().prompt;
    expect(prompt?.worldId).toBe('INT_SHRINE_DOOR');
    expect(prompt?.kind).toBe('mission');
    expect(prompt?.verb).toBe('Open');
  });

  it('falls back to an NPC over a pickup when no mission object is near', () => {
    const pickup = candidate({ id: 'INT_CHARM', kind: 'pickup', name: 'Charm', verb: 'Take', priority: 0 });
    const ketan = candidate({ id: 'NPC_KETAN', kind: 'npc', name: 'Ketan' });
    const { missions, npcs } = fakeProviders([pickup], [ketan]);
    new InteractionCoordinator(npcs, missions).step();
    expect(useNpcStore.getState().prompt?.npcId).toBe('NPC_KETAN');
  });

  it('clears the prompt when nothing is in reach', () => {
    const { missions, npcs } = fakeProviders([], []);
    const coordinator = new InteractionCoordinator(npcs, missions);
    useNpcStore.getState().setPrompt({ name: 'stale', verb: 'Talk', x: 0, y: 0, z: 0 });
    coordinator.step();
    expect(useNpcStore.getState().prompt).toBeNull();
  });

  it('routes E to the same winner the prompt shows', () => {
    const door = candidate({ id: 'INT_SHRINE_DOOR', kind: 'mission', verb: 'Open', priority: 2 });
    const viraj = candidate({ id: 'NPC_CAPTAIN_VIRAJ', kind: 'npc' });
    const { missions, npcs, missionInteract, npcInteract } = fakeProviders([door], [viraj]);
    const coordinator = new InteractionCoordinator(npcs, missions);
    expect(coordinator.interact()).toBe(true);
    expect(missionInteract).toHaveBeenCalledWith('INT_SHRINE_DOOR');
    expect(npcInteract).not.toHaveBeenCalled();
  });

  it('does nothing when no candidate is in reach', () => {
    const { missions, npcs, missionInteract, npcInteract } = fakeProviders([], []);
    const coordinator = new InteractionCoordinator(npcs, missions);
    expect(coordinator.interact()).toBe(false);
    expect(missionInteract).not.toHaveBeenCalled();
    expect(npcInteract).not.toHaveBeenCalled();
  });
});
