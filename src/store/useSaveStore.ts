// Save/load UI state. The document itself lives in `src/game/save/*`; this store
// is what the menu and pause screen subscribe to.
import { create } from 'zustand';

import { applySave, captureSave, saveZoneExists } from '../game/save/saveCapture';
import { deleteSlot, hasSave, loadSlot, readSlot, writeSlot } from '../game/save/saveSlots';
import { hasUnsavedProgress, markClean, markDirty } from '../game/save/saveSession';
import { playClock } from '../game/save/playClock';
import type { SaveV1 } from '../utils/saveSchema';

interface SaveUiState {
  exists: boolean;
  savedAt: string | null;
  playtimeSec: number;
  dirty: boolean;
  status: 'idle' | 'saved' | 'error';
  message: string | null;
  warnings: string[];
  refresh: () => void;
  save: () => boolean;
  load: () => boolean;
  remove: () => void;
  markRunClean: () => void;
  noteNewGame: () => void;
}

function slotSummary(): { savedAt: string | null; playtimeSec: number } {
  const raw = readSlot();
  if (!raw) return { savedAt: null, playtimeSec: 0 };
  try {
    const parsed = JSON.parse(raw) as Partial<SaveV1>;
    return {
      savedAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : null,
      playtimeSec: typeof parsed.playtimeSec === 'number' ? parsed.playtimeSec : 0,
    };
  } catch {
    return { savedAt: null, playtimeSec: 0 };
  }
}

export const useSaveStore = create<SaveUiState>((set, get) => ({
  exists: false,
  savedAt: null,
  playtimeSec: 0,
  dirty: false,
  status: 'idle',
  message: null,
  warnings: [],
  refresh: () => {
    const summary = slotSummary();
    set({
      exists: hasSave(),
      savedAt: summary.savedAt,
      playtimeSec: summary.playtimeSec,
      dirty: hasUnsavedProgress(),
    });
  },
  save: () => {
    const save = captureSave();
    const result = writeSlot(save);
    if (!result.ok) {
      set({ status: 'error', message: result.reason });
      return false;
    }
    markClean();
    set({
      exists: true,
      savedAt: save.createdAt,
      playtimeSec: save.playtimeSec,
      dirty: false,
      status: 'saved',
      message: `Saved slot 1 · ${Math.floor(save.playtimeSec / 60)} min played.`,
      warnings: [],
    });
    return true;
  },
  load: () => {
    const result = loadSlot();
    if (!result.ok) {
      set({ status: 'error', message: result.detail });
      return false;
    }
    if (!saveZoneExists(result.save.zone)) {
      set({
        status: 'error',
        message: `Save points at unknown zone ${result.save.zone}; refusing to load a blank world.`,
      });
      return false;
    }
    applySave(result.save);
    markClean();
    set({
      status: 'idle',
      message: `Loaded slot 1 · ${Math.floor(result.save.playtimeSec / 60)} min played.`,
      warnings: result.warnings,
      dirty: false,
    });
    get().refresh();
    return true;
  },
  remove: () => {
    deleteSlot();
    // The run itself keeps going, so the clock does not rewind and the whole
    // in-memory run is unsaved from this moment (§8.4).
    markDirty();
    set({
      exists: false,
      savedAt: null,
      playtimeSec: 0,
      dirty: hasUnsavedProgress(),
      status: 'idle',
      message: 'Slot 1 deleted.',
      warnings: [],
    });
  },
  markRunClean: () => {
    markClean();
    set({ dirty: false });
  },
  noteNewGame: () => {
    playClock.reset(0);
    markClean();
    set({ dirty: false });
  },
}));
