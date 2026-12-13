// GDD §8.9 — settings tables. Values persist in localStorage; every field is
// clamped on write so no screen can put the game into an unsupported state.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Quality = 'auto' | 'low' | 'medium' | 'high';
export type ShadowQuality = 'off' | 'low' | 'high';
export type SubtitleSize = 'S' | 'M' | 'L';

export interface Settings {
  quality: Quality;
  renderScale: number;
  shadows: ShadowQuality;
  sensitivity: number;
  invertY: boolean;
  sprintToggle: boolean;
  reducedMotion: boolean;
  screenShake: boolean;
  subtitles: boolean;
  subtitleSize: SubtitleSize;
  uiScale: number;
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  ui: number;
  assistMode: boolean;
  showDevOverlay: boolean;
  /** §8.3 — the objective tracker can be hidden, and distances can be switched off. */
  showMissionTracker: boolean;
  showMissionDistances: boolean;
}

export const SETTINGS_LIMITS = {
  sensitivity: [0.2, 3.0] as const,
  renderScale: [0.5, 1.0] as const,
  uiScale: [1.0, 1.2] as const,
  volume: [0, 1] as const,
};

const clamp = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

export const DEFAULT_SETTINGS: Settings = {
  quality: 'auto',
  renderScale: 0.9,
  shadows: 'low',
  sensitivity: 1.0,
  invertY: false,
  sprintToggle: true,
  reducedMotion: false,
  screenShake: true,
  subtitles: true,
  subtitleSize: 'M',
  uiScale: 1.0,
  master: 0.8,
  music: 0.7,
  sfx: 0.8,
  ambience: 0.65,
  ui: 0.75,
  assistMode: false,
  showDevOverlay: false,
  showMissionTracker: true,
  showMissionDistances: true,
};

export function clampSettings(input: Partial<Settings>): Settings {
  const merged = { ...DEFAULT_SETTINGS, ...input };
  return {
    ...merged,
    renderScale: clamp(merged.renderScale, ...SETTINGS_LIMITS.renderScale),
    sensitivity: clamp(merged.sensitivity, ...SETTINGS_LIMITS.sensitivity),
    uiScale: clamp(merged.uiScale, ...SETTINGS_LIMITS.uiScale),
    master: clamp(merged.master, ...SETTINGS_LIMITS.volume),
    music: clamp(merged.music, ...SETTINGS_LIMITS.volume),
    sfx: clamp(merged.sfx, ...SETTINGS_LIMITS.volume),
    ambience: clamp(merged.ambience, ...SETTINGS_LIMITS.volume),
    ui: clamp(merged.ui, ...SETTINGS_LIMITS.volume),
    subtitleSize: (['S', 'M', 'L'] as const).includes(merged.subtitleSize) ? merged.subtitleSize : 'M',
    shadows: (['off', 'low', 'high'] as const).includes(merged.shadows) ? merged.shadows : 'low',
  };
}

/** Effective quality tier. "auto" is provisional until the Phase-10 benchmark. */
export function resolveQuality(settings: Settings): 'low' | 'medium' | 'high' {
  if (settings.quality === 'auto') return 'medium';
  return settings.quality;
}

export function resolvedShadows(settings: Settings): ShadowQuality {
  if (settings.quality === 'low') return 'off';
  if (settings.quality === 'high') return 'high';
  return settings.shadows;
}

interface SettingsStore extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  reset: () => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set((state) => clampSettings({ ...state, [key]: value })),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'bharatverse.settings.v1',
      version: 1,
      partialize: (state) => {
        const rest: Partial<SettingsStore> = { ...state };
        delete rest.set;
        delete rest.reset;
        return rest;
      },
    },
  ),
);
