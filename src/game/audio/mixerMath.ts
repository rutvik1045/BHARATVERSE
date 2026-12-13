// GDD §11.3 — mix plan maths, pure and testable. Sliders are linear in the UI and
// perceptual in the graph: dB = −60 + slider² × 60. Ducking: music −6 dB during
// dialogue, ambience −3 dB during combat.

export const BUSES = ['master', 'music', 'sfx', 'ambience', 'ui'] as const;
export type Bus = (typeof BUSES)[number];

/** §11.3 curve. slider 0 → silence (−60 dB is treated as silence). */
export function sliderToDb(slider: number): number {
  const s = Math.min(1, Math.max(0, Number.isFinite(slider) ? slider : 0));
  return -60 + s * s * 60;
}

export function dbToGain(db: number): number {
  if (db <= -60) return 0;
  return 10 ** (db / 20);
}

/** Bus gain from a 0..1 slider. */
export function busGain(slider: number): number {
  return dbToGain(sliderToDb(slider));
}

export type DuckReason = 'dialogue' | 'combat' | null;

/** dB attenuation applied per bus for a duck reason (§11.3). */
export function duckDbFor(reason: DuckReason): Partial<Record<Bus, number>> {
  if (reason === 'dialogue') return { music: -6 };
  if (reason === 'combat') return { ambience: -3 };
  return {};
}

/** Bus gain after both the slider curve and any ducking. */
export function effectiveBusGain(bus: Bus, slider: number, reason: DuckReason): number {
  const duck = duckDbFor(reason)[bus] ?? 0;
  return dbToGain(sliderToDb(slider) + duck);
}

/** Equal-power crossfade pair for a 0..1 position. */
export function equalPowerFade(t: number): { out: number; in: number } {
  const p = Math.min(1, Math.max(0, t));
  return { out: Math.cos((p * Math.PI) / 2), in: Math.sin((p * Math.PI) / 2) };
}

/**
 * Slider values for the five settings fields. Kept here so the engine never
 * invents a second mapping.
 */
export interface MixerSettings {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  ui: number;
}

export function busTargets(settings: MixerSettings, reason: DuckReason): Record<Bus, number> {
  return {
    master: busGain(settings.master),
    music: effectiveBusGain('music', settings.music, reason),
    sfx: effectiveBusGain('sfx', settings.sfx, reason),
    ambience: effectiveBusGain('ambience', settings.ambience, reason),
    ui: effectiveBusGain('ui', settings.ui, reason),
  };
}

/** Predicted loudness of a cue in dBFS after its bus (for tests and the overlay). */
export function cueLevelDb(baseDb: number, busGainValue: number): number {
  return baseDb + 20 * Math.log10(Math.max(busGainValue, 1e-6));
}
