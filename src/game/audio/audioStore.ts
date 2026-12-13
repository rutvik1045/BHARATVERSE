// Audio status for the settings panel and dev overlay. The engine owns truth;
// this store only mirrors it into React.
import { create } from 'zustand';

export type AudioStatus = 'idle' | 'running' | 'suspended' | 'unsupported' | 'error';

interface AudioUiState {
  status: AudioStatus;
  /** Cues rendered since boot — a cheap liveness check in the overlay. */
  cuesPlayed: number;
  activeBed: string | null;
  activeMusic: string | null;
  duck: string | null;
  message: string | null;
  setStatus: (status: AudioStatus, message?: string | null) => void;
  setScene: (patch: { bed?: string | null; music?: string | null; duck?: string | null }) => void;
  noteCue: () => void;
  reset: () => void;
}

export const useAudioStore = create<AudioUiState>((set) => ({
  status: 'idle',
  cuesPlayed: 0,
  activeBed: null,
  activeMusic: null,
  duck: null,
  message: null,
  setStatus: (status, message = null) => set({ status, message }),
  // The engine speaks in plan terms (bed/music); the store exposes active*.
  setScene: (patch) =>
    set((state) => ({
      activeBed: patch.bed !== undefined ? patch.bed : state.activeBed,
      activeMusic: patch.music !== undefined ? patch.music : state.activeMusic,
      duck: patch.duck !== undefined ? patch.duck : state.duck,
    })),
  noteCue: () => set((state) => ({ cuesPlayed: state.cuesPlayed + 1 })),
  reset: () => set({ status: 'idle', cuesPlayed: 0, activeBed: null, activeMusic: null, duck: null, message: null }),
}));
