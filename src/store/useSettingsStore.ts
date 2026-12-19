// GDD §8.9 — settings tables. Values persist in localStorage; every field is
// clamped on write so no screen can put the game into an unsupported state.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { currentDeviceProfile } from '../game/perf/device';

export type Quality = 'auto' | 'low' | 'medium' | 'high';
/** Concrete tier (no `auto`). Stored so `auto` has a resolved answer (§8.9). */
export type QualityTier = 'low' | 'medium' | 'high';
export type ShadowQuality = 'off' | 'low' | 'high';
export type SubtitleSize = 'S' | 'M' | 'L';
export type TypewriterSpeed = 'fast' | 'instant';
export type CameraAssist = 'off' | 'low' | 'medium' | 'high';

export interface Settings {
  quality: Quality;
  /** §8.9 "Auto": the tier the benchmark chose. Defaults to medium until measured. */
  autoTier: QualityTier;
  renderScale: number;
  shadows: ShadowQuality;
  /** Camera X sensitivity (horizontal). */
  sensitivity: number;
  /** Camera Y sensitivity (vertical), independent per §8.9. */
  sensitivityY: number;
  invertY: boolean;
  sprintToggle: boolean;
  /** Hold vs toggle for block (§8.9 Controls). */
  blockToggle: boolean;
  reducedMotion: boolean;
  screenShake: boolean;
  subtitles: boolean;
  subtitleSize: SubtitleSize;
  typewriterSpeed: TypewriterSpeed;
  uiScale: number;
  highContrast: boolean;
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  ui: number;
  assistMode: boolean;
  showDevOverlay: boolean;
  /** §8.3 — the HUD can be hidden entirely (§8.9 Gameplay). */
  showHud: boolean;
  /** §8.3 — the objective tracker can be hidden, and distances can be switched off. */
  showMissionTracker: boolean;
  showMissionDistances: boolean;
  /** §8.9 Gameplay — auto-centre behind the player after idle. */
  cameraAssist: CameraAssist;
  /** §8.9 Graphics — FXAA on/off. */
  antialias: boolean;
  /** §8.9 Graphics — light post pass: aether pulse + time-of-day grade. */
  postFx: boolean;
  /** §8.3 Controls — mirrored touch layout for left-handed play. */
  mirrorTouch: boolean;
}

export const SETTINGS_LIMITS = {
  sensitivity: [0.2, 3.0] as const,
  renderScale: [0.5, 1.0] as const,
  uiScale: [1.0, 1.2] as const,
  volume: [0, 1] as const,
};

const clamp = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

// §15.1 — a handheld starts on its own tier and inside its own render-scale
// band instead of inheriting the desktop defaults and failing 11.G on day one.
const DEVICE = currentDeviceProfile();

export const DEFAULT_SETTINGS: Settings = {
  quality: 'auto',
  autoTier: DEVICE.suggestedTier,
  renderScale: DEVICE.handheld ? DEVICE.renderScaleRange[1] : 0.9,
  shadows: 'low',
  sensitivity: 1.0,
  sensitivityY: 1.0,
  invertY: false,
  sprintToggle: true,
  blockToggle: false,
  reducedMotion: false,
  screenShake: true,
  subtitles: true,
  subtitleSize: 'M',
  typewriterSpeed: 'fast',
  uiScale: 1.0,
  highContrast: false,
  master: 0.8,
  music: 0.7,
  sfx: 0.8,
  ambience: 0.65,
  ui: 0.75,
  assistMode: false,
  showDevOverlay: false,
  showHud: true,
  showMissionTracker: true,
  showMissionDistances: true,
  cameraAssist: 'low',
  antialias: true,
  postFx: true,
  mirrorTouch: false,
};

export function clampSettings(
  input: Partial<Settings>,
  limits: { renderScaleMax?: number } = {},
): Settings {
  const merged = { ...DEFAULT_SETTINGS, ...input };
  const renderScaleMax = Math.min(
    SETTINGS_LIMITS.renderScale[1],
    limits.renderScaleMax ?? SETTINGS_LIMITS.renderScale[1],
  );
  return {
    ...merged,
    renderScale: clamp(merged.renderScale, SETTINGS_LIMITS.renderScale[0], renderScaleMax),
    sensitivity: clamp(merged.sensitivity, ...SETTINGS_LIMITS.sensitivity),
    sensitivityY: clamp(merged.sensitivityY, ...SETTINGS_LIMITS.sensitivity),
    uiScale: clamp(merged.uiScale, ...SETTINGS_LIMITS.uiScale),
    master: clamp(merged.master, ...SETTINGS_LIMITS.volume),
    music: clamp(merged.music, ...SETTINGS_LIMITS.volume),
    sfx: clamp(merged.sfx, ...SETTINGS_LIMITS.volume),
    ambience: clamp(merged.ambience, ...SETTINGS_LIMITS.volume),
    ui: clamp(merged.ui, ...SETTINGS_LIMITS.volume),
    subtitleSize: (['S', 'M', 'L'] as const).includes(merged.subtitleSize) ? merged.subtitleSize : 'M',
    shadows: (['off', 'low', 'high'] as const).includes(merged.shadows) ? merged.shadows : 'low',
    typewriterSpeed: (['fast', 'instant'] as const).includes(merged.typewriterSpeed)
      ? merged.typewriterSpeed
      : 'fast',
    cameraAssist: (['off', 'low', 'medium', 'high'] as const).includes(merged.cameraAssist)
      ? merged.cameraAssist
      : 'low',
    autoTier: (['low', 'medium', 'high'] as const).includes(merged.autoTier)
      ? merged.autoTier
      : 'medium',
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
      // §15.1 — the render-scale ceiling follows the device: 0.7 on handhelds.
      set: (key, value) =>
        set((state) =>
          clampSettings(
            { ...state, [key]: value },
            { renderScaleMax: currentDeviceProfile().renderScaleRange[1] },
          ),
        ),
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
