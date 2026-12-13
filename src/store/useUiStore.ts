import { create } from 'zustand';

export type Screen = 'menu' | 'loading' | 'game';
export type Overlay = 'none' | 'settings' | 'controls';
/** One-level panel stack for pause and its sub-screens (§8.4, §21). */
export type Panel = 'none' | 'pause' | 'missions' | 'inventory' | 'map' | 'settings' | 'save';

interface UiState {
  screen: Screen;
  paused: boolean;
  overlay: Overlay;
  panel: Panel;
  activeZone: string;
  pendingZone: string | null;
  devOverlay: boolean;
  setScreen: (screen: Screen) => void;
  setPaused: (paused: boolean) => void;
  setOverlay: (overlay: Overlay) => void;
  openPanel: (panel: Exclude<Panel, 'none'>) => void;
  /** Pops one level: sub-screen → pause, pause → gameplay. */
  closePanel: () => void;
  beginLoad: (zoneId: string) => void;
  finishLoad: () => void;
  setDevOverlay: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  screen: 'menu',
  paused: false,
  overlay: 'none',
  panel: 'none',
  activeZone: 'Z1_GATE',
  pendingZone: null,
  devOverlay: false,
  setScreen: (screen) =>
    set({
      screen,
      ...(screen !== 'game' ? { paused: false, panel: 'none' as Panel } : {}),
    }),
  setPaused: (paused) =>
    set((state) => ({
      paused,
      overlay: 'none',
      panel: paused ? (state.panel === 'none' ? 'pause' : state.panel) : 'none',
    })),
  setOverlay: (overlay) => set({ overlay }),
  openPanel: (panel) => set({ panel, paused: true, overlay: 'none' }),
  closePanel: () =>
    set((state) => {
      if (state.panel === 'none') return { panel: 'none' as Panel };
      if (state.panel === 'pause') return { panel: 'none' as Panel, paused: false };
      return { panel: 'pause' as Panel, paused: true };
    }),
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
