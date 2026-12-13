// Flag store — the only place dialogue/mission state lives (§7.6). Persistence
// lands with the save system in Phase 8; today flags reset on reload, and the
// UI never pretends otherwise.
import { create } from 'zustand';

interface FlagState {
  flags: Record<string, boolean>;
  setFlag: (flag: string) => void;
  hasFlag: (flag: string) => boolean;
  clear: () => void;
}

export const useFlagStore = create<FlagState>((set, get) => ({
  flags: {},
  setFlag: (flag) => set((state) => ({ flags: { ...state.flags, [flag]: true } })),
  hasFlag: (flag) => Boolean(get().flags[flag]),
  clear: () => set({ flags: {} }),
}));

/** Port object used by pure runtime code (dialogue, missions). */
export const flagPort = {
  has: (flag: string) => Boolean(useFlagStore.getState().flags[flag]),
  set: (flag: string) => useFlagStore.getState().setFlag(flag),
};
