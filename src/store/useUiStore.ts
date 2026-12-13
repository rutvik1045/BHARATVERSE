import { create } from 'zustand';

export type Screen = 'menu' | 'loading' | 'game';
export type Overlay = 'none' | 'settings' | 'controls';

interface UiState {
  screen: Screen;
  paused: boolean;
  overlay: Overlay;
  activeZone: string;
  pendingZone: string | null;
  devOverlay: boolean;
  setScreen: (screen: Screen) => void;
  setPaused: (paused: boolean) => void;
  setOverlay: (overlay: Overlay) => void;
  beginLoad: (zoneId: string) => void;
  finishLoad: () => void;
  setDevOverlay: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  screen: 'menu',
  paused: false,
  overlay: 'none',
  activeZone: 'Z1_GATE',
  pendingZone: null,
  devOverlay: false,
  setScreen: (screen) => set({ screen, ...(screen !== 'game' ? { paused: false } : {}) }),
  setPaused: (paused) => set({ paused, overlay: 'none' }),
  setOverlay: (overlay) => set({ overlay }),
  beginLoad: (zoneId) => set({ screen: 'loading', pendingZone: zoneId, paused: false }),
  finishLoad: () =>
    set((state) => ({
      screen: 'game',
      activeZone: state.pendingZone ?? state.activeZone,
      pendingZone: null,
      paused: false,
    })),
  setDevOverlay: (devOverlay) => set({ devOverlay }),
}));
