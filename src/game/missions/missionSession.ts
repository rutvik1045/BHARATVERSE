// Global mission session. Missions span zones (M1 in the gate, M2 in the
// market, M3 on the river), so the runtime lives outside the scene and survives
// zone loads. Rewards, flags and the journal are applied exactly once per event.
import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useMissionStore } from '../../store/useMissionStore';
import { useTimeStore } from '../../store/useTimeStore';
import { getContent } from '../../utils/contentSchema';
import { addCombatXp } from '../combat/combatSession';
import { MissionRuntime, type MissionEvent, type MissionSnapshot, type MissionWorld } from './missionRuntime';

let runtime: MissionRuntime | null = null;
let interactedGroups: Record<string, number> = {};
const consumed = new Set<string>();

export function missionRuntime(): MissionRuntime {
  if (!runtime) {
    const content = getContent();
    runtime = new MissionRuntime(
      content.missions as unknown as ConstructorParameters<typeof MissionRuntime>[0],
      content.locations,
    );
  }
  return runtime;
}

export function missionWorld(): MissionWorld {
  return {
    flags: useFlagStore.getState().flags,
    items: useInventoryStore.getState().items,
    timeOfDay: useTimeStore.getState().timeOfDay,
  };
}

export function setMissionRuntime(next: MissionRuntime | null): void {
  runtime = next;
}

export function noteInteraction(id: string, group?: string): void {
  if (group) interactedGroups = { ...interactedGroups, [group]: (interactedGroups[group] ?? 0) + 1 };
  consumed.add(id);
}

export function isConsumed(id: string): boolean {
  return consumed.has(id);
}

export function interactedCount(): Record<string, number> {
  return { ...interactedGroups };
}

/** Applies one runtime event to stores. Uses the event, never raw data, so a
 *  reward cannot be granted twice even after a checkpoint restart. */
export function applyMissionEvent(event: MissionEvent): void {
  const flags = useFlagStore.getState();
  const inventory = useInventoryStore.getState();
  const ui = useMissionStore.getState();

  switch (event.type) {
    case 'missionStarted':
      flags.setFlag(`${event.missionId.toLowerCase()}_started`);
      ui.pushJournal(`${event.missionId} started`);
      break;
    case 'objectiveComplete':
      ui.pushJournal(event.text);
      break;
    case 'optionalComplete':
      addCombatXp(event.xp);
      ui.pushJournal(`Optional objective complete · +${event.xp} XP`);
      break;
    case 'missionComplete': {
      flags.setFlag(`${event.missionId.toLowerCase()}_complete`);
      inventory.addCoins(event.rewards.coins);
      for (const item of event.rewards.items) inventory.addItem(item);
      addCombatXp(event.rewards.xp);
      ui.pushJournal(`${event.title} complete`);
      ui.showBanner({
        kind: 'complete',
        title: event.title,
        subtitle: 'Complete',
        xp: event.rewards.xp,
        coins: event.rewards.coins,
        items: event.rewards.items,
      });
      break;
    }
    case 'missionFailed':
      ui.pushJournal(`${event.missionId} failed`);
      ui.showBanner({ kind: 'failed', title: 'Mission failed', subtitle: event.missionId });
      break;
  }
}

/** One evaluation pass; returns the events that fired for callers that care. */
export function pumpMissions(): MissionEvent[] {
  const events = missionRuntime().update(missionWorld(), interactedGroups);
  for (const event of events) applyMissionEvent(event);
  return events;
}

/** §12.1 fragment: exactly the mission block the Phase 8 writer persists. */
export function missionSaveFragment(): {
  completed: string[];
  active: string[];
  objectives: Record<string, string[]>;
} {
  const snapshot = missionSnapshot();
  return {
    completed: snapshot.completed,
    active: snapshot.active,
    objectives: snapshot.objectives,
  };
}

export function missionSnapshot(): MissionSnapshot {
  return missionRuntime().snapshot();
}

export function restoreMissionSnapshot(snapshot: MissionSnapshot): void {
  missionRuntime().restore(snapshot);
}

/** New game / full reset. Flags and inventory are cleared by their own owners. */
export function resetMissionSession(): void {
  runtime = null;
  interactedGroups = {};
  consumed.clear();
  useMissionStore.getState().reset();
}
