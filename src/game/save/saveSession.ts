// Dirty tracking for "unsaved progress" confirmations (§8.2 / §8.4). Only
// progress-bearing state counts; walking around and taking damage do not.
import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useTimeStore } from '../../store/useTimeStore';
import { useUiStore } from '../../store/useUiStore';
import { currentCheckpoint } from '../checkpoint';
import { missionSaveFragment } from '../missions/missionSession';
import { missionSnapshot } from '../missions/missionSession';

let cleanSignature: string | null = null;
/**
 * Set when the run's own save no longer exists (the slot was deleted mid-run):
 * everything still in memory is unsaved by definition, whatever the signature
 * says. Cleared by the next save, load or deliberate new game.
 */
let forcedDirty = false;

export function runSignature(): string {
  const flags = Object.keys(useFlagStore.getState().flags)
    .filter((flag) => useFlagStore.getState().flags[flag])
    .sort();
  const items = Object.entries(useInventoryStore.getState().items)
    .filter(([, qty]) => qty > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  const missions = missionSaveFragment();
  const snapshot = missionSnapshot();
  // The save document carries the checkpoint (§8.11), so reaching one is
  // progress worth warning about even when no flag moved.
  const checkpoint = currentCheckpoint();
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
    checkpoint: checkpoint ? [checkpoint.zoneId, checkpoint.pos] : null,
  });
}

/** Called after a successful save, a load, or a deliberate new game. */
export function markClean(): void {
  cleanSignature = runSignature();
  forcedDirty = false;
}

/** The run's save is gone (slot deleted): treat everything in memory as unsaved. */
export function markDirty(): void {
  forcedDirty = true;
}

export function hasUnsavedProgress(): boolean {
  return forcedDirty || (cleanSignature !== null && cleanSignature !== runSignature());
}

export function clearCleanMark(): void {
  cleanSignature = null;
  forcedDirty = false;
}
