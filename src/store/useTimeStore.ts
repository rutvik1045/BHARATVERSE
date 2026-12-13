// GDD §7.6 / §9 — time of day. The slice only needs the two windows missions
// gate on (day → dusk); the full clock is Phase 9/10 work.
import { create } from 'zustand';

export type TimeOfDay = 'day' | 'dusk';

interface TimeState {
  timeOfDay: TimeOfDay;
  /** Advances day → dusk. Idempotent; returns true when the phase changed. */
  advanceToDusk: () => boolean;
  setTimeOfDay: (timeOfDay: TimeOfDay) => void;
  reset: () => void;
}

export const useTimeStore = create<TimeState>((set, get) => ({
  timeOfDay: 'day',
  advanceToDusk: () => {
    if (get().timeOfDay === 'dusk') return false;
    set({ timeOfDay: 'dusk' });
    return true;
  },
  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  reset: () => set({ timeOfDay: 'day' }),
}));
