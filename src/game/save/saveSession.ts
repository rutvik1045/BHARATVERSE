// Dirty tracking for "unsaved progress" confirmations (§8.2 / §8.4). Only
// progress-bearing state counts; walking around and taking damage do not.
import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useTimeStore } from '../../store/useTimeStore';
import { useUiStore } from '../../store/useUiStore';
import { missionSaveFragment } from '../missions/missionSession';
import { missionSnapshot } from '../missions/missionSession';

let cleanSignature: string | null = null;

export function runSignature(): string {
  const flags = Object.keys(useFlagStore.getState().flags)
    .filter((flag) => useFlagStore.getState().flags[flag])
    .sort();
  const items = Object.entries(useInventoryStore.getState().items)
    .filter(([, qty]) => qty > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  const missions = missionSaveFragment();
  const snapshot = missionSnapshot();
  return JSON.stringify({
    flags,
    items,
    coins: useInventoryStore.getState().coins,
    zone: useUiStore.getState().activeZone,
    timeOfDay: useTimeStore.getState().timeOfDay,
    completed: [...missions.completed].sort(),
    active: [...missions.active].sort(),
    objectives: missions.objectives,
    rewards: [...snapshot.rewardsGranted].sort(),
    optional: [...snapshot.optionalGranted].sort(),
  });
}

/** Called after a successful save, a load, or a deliberate new game. */
export function markClean(): void {
  cleanSignature = runSignature();
}

export function hasUnsavedProgress(): boolean {
  return cleanSignature !== null && cleanSignature !== runSignature();
}

export function clearCleanMark(): void {
  cleanSignature = null;
}
