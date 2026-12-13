// One place that starts a clean run. Flags, missions, inventory, time and the
// checkpoint all reset together so a "new game" cannot inherit half a save.
import { useFlagStore } from '../store/useFlagStore';
import { useInventoryStore } from '../store/useInventoryStore';
import { useNpcStore } from '../store/useNpcStore';
import { useTimeStore } from '../store/useTimeStore';
import { closeDialogue } from './dialogue/dialogueController';
import { resetCheckpoint } from './checkpoint';
import { resetMissionSession } from './missions/missionSession';

export function startNewGame(): void {
  closeDialogue();
  resetMissionSession();
  useFlagStore.getState().clear();
  useInventoryStore.getState().reset();
  useTimeStore.getState().reset();
  useNpcStore.getState().reset();
  resetCheckpoint();
}
