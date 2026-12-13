// Mission-facing UI state: the §8.3 tracker, the §8.11 completion banner and a
// short journal of objective lines. The runtime owns truth; this store only
// holds what the HUD renders.
import { create } from 'zustand';

export type BannerKind = 'start' | 'complete' | 'optional' | 'failed';

export interface TrackerObjective {
  id: string;
  text: string;
  state: 'locked' | 'active' | 'complete' | 'failed';
}

export interface MissionBanner {
  kind: BannerKind;
  title: string;
  subtitle: string;
  xp?: number;
  coins?: number;
  items?: string[];
}

export interface JournalEntry {
  at: number;
  text: string;
}

interface MissionUiState {
  missionId: string | null;
  /** §8.5 — only one mission is tracked at a time; tracking never abandons. */
  trackedMissionId: string | null;
  title: string;
  objectives: TrackerObjective[];
  distanceM: number | null;
  distanceTarget: string | null;
  collapsed: boolean;
  banner: MissionBanner | null;
  journal: JournalEntry[];
  trackMission: (missionId: string | null) => void;
  setTracker: (patch: {
    missionId: string | null;
    title: string;
    objectives: TrackerObjective[];
    distanceM: number | null;
    distanceTarget: string | null;
  }) => void;
  clearTracker: () => void;
  toggleCollapsed: () => void;
  showBanner: (banner: MissionBanner) => void;
  dismissBanner: () => void;
  pushJournal: (text: string) => void;
  reset: () => void;
}

export const useMissionStore = create<MissionUiState>((set) => ({
  missionId: null,
  trackedMissionId: null,
  title: '',
  objectives: [],
  distanceM: null,
  distanceTarget: null,
  collapsed: false,
  banner: null,
  journal: [],
  trackMission: (missionId) => set({ trackedMissionId: missionId }),
  setTracker: (patch) => set(patch),
  clearTracker: () =>
    set({ missionId: null, title: '', objectives: [], distanceM: null, distanceTarget: null }),
  toggleCollapsed: () => set((state) => ({ collapsed: !state.collapsed })),
  showBanner: (banner) => set({ banner }),
  dismissBanner: () => set({ banner: null }),
  pushJournal: (text) =>
    set((state) => ({ journal: [...state.journal.slice(-19), { at: Date.now(), text }] })),
  reset: () =>
    set({
      missionId: null,
      trackedMissionId: null,
      title: '',
      objectives: [],
      distanceM: null,
      distanceTarget: null,
      collapsed: false,
      banner: null,
      journal: [],
    }),
}));
