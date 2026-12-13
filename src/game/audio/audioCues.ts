// GDD §11.2 — the slice's audio content list, as code. The ₹0 budget and the
// §11.4 rule (every file needs a register row) both point the same way: the
// slice ships **synthesised** audio instead of downloaded files. Each cue below
// is a recipe a Web Audio graph renders at runtime, so the asset register stays
// honest: no file lands without a row, because no file lands at all.

export type CueCategory = 'sfx' | 'ui' | 'ambience' | 'music';

export type WaveShape = 'sine' | 'triangle' | 'square' | 'sawtooth';

/** How a recipe is rendered by the engine. Kept declarative so it is testable. */
export type SynthKind =
  | 'tone' // pitched blip with an exponential decay
  | 'thud' // low sine drop + noise transient
  | 'noise' // filtered noise burst
  | 'whoosh' // noise with a moving band-pass
  | 'ping' // bright inharmonic partials (metal)
  | 'bell' // a few partials with long decay
  | 'chime'; // stacked thirds, short

export interface CueSpec {
  category: CueCategory;
  kind: SynthKind;
  /** Base level in dBFS before the bus. §11.3 keeps SFX peaks around −6 dBFS. */
  baseDb: number;
  /** ± ratio of pitch jitter, e.g. 0.05 = ±5 % (§11.2). */
  pitchJitter: number;
  durationSec: number;
  /** Starting frequency in Hz for tonal parts. */
  frequency: number;
  wave: WaveShape;
  /** Band-pass centre for noise-based recipes. */
  filterHz: number;
  /** Filter Q for noise-based recipes. */
  q: number;
}

const spec = (partial: Partial<CueSpec> & Pick<CueSpec, 'kind' | 'frequency'>): CueSpec => ({
  category: 'sfx',
  baseDb: -12,
  pitchJitter: 0.05,
  durationSec: 0.2,
  wave: 'sine',
  filterHz: 900,
  q: 0.9,
  ...partial,
});

export const CUES = {
  // Weapons (§11.2): swing ×3 by jitter, hit flesh, hit stone, block.
  swing_light: spec({ kind: 'whoosh', frequency: 520, filterHz: 1400, q: 1.1, baseDb: -16, durationSec: 0.16, pitchJitter: 0.08 }),
  swing_heavy: spec({ kind: 'whoosh', frequency: 300, filterHz: 900, q: 0.9, baseDb: -13, durationSec: 0.26, pitchJitter: 0.06 }),
  hit_flesh: spec({ kind: 'thud', frequency: 130, baseDb: -9, durationSec: 0.22, pitchJitter: 0.07 }),
  hit_stone: spec({ kind: 'ping', frequency: 880, baseDb: -15, durationSec: 0.18, pitchJitter: 0.04 }),
  block: spec({ kind: 'ping', frequency: 1320, baseDb: -13, durationSec: 0.22, pitchJitter: 0.03 }),
  guard_break: spec({ kind: 'thud', frequency: 90, baseDb: -8, durationSec: 0.3 }),
  // Body.
  dodge: spec({ kind: 'whoosh', frequency: 240, filterHz: 700, baseDb: -18, durationSec: 0.28, pitchJitter: 0.1 }),
  hurt: spec({ kind: 'thud', frequency: 110, baseDb: -10, durationSec: 0.25, pitchJitter: 0.04 }),
  death: spec({ kind: 'thud', frequency: 62, baseDb: -7, durationSec: 0.7, pitchJitter: 0 }),
  enemy_death: spec({ kind: 'thud', frequency: 74, baseDb: -10, durationSec: 0.5, pitchJitter: 0.05 }),
  footstep: spec({ kind: 'noise', frequency: 120, filterHz: 700, q: 1.4, baseDb: -20, durationSec: 0.11, pitchJitter: 0.12 }),
  land: spec({ kind: 'noise', frequency: 90, filterHz: 420, q: 1.0, baseDb: -14, durationSec: 0.2, pitchJitter: 0.06 }),
  jump: spec({ kind: 'noise', frequency: 160, filterHz: 900, q: 0.8, baseDb: -22, durationSec: 0.14, pitchJitter: 0.08 }),
  splash: spec({ kind: 'noise', frequency: 300, filterHz: 1800, q: 0.6, baseDb: -16, durationSec: 0.4, pitchJitter: 0.1 }),
  // NPC presence.
  shout: spec({ kind: 'tone', frequency: 220, wave: 'sawtooth', baseDb: -18, durationSec: 0.35, pitchJitter: 0.05 }),
  // UI (§11.2): one consistent set.
  ui_hover: spec({ category: 'ui', kind: 'tone', frequency: 1180, baseDb: -30, durationSec: 0.05, pitchJitter: 0.01 }),
  ui_click: spec({ category: 'ui', kind: 'tone', frequency: 760, baseDb: -24, durationSec: 0.07, pitchJitter: 0.02 }),
  ui_open: spec({ category: 'ui', kind: 'chime', frequency: 520, baseDb: -26, durationSec: 0.22, pitchJitter: 0.02 }),
  ui_close: spec({ category: 'ui', kind: 'chime', frequency: 420, baseDb: -28, durationSec: 0.18, pitchJitter: 0.02 }),
  ui_error: spec({ category: 'ui', kind: 'tone', frequency: 180, wave: 'square', baseDb: -26, durationSec: 0.16, pitchJitter: 0 }),
  toast: spec({ category: 'ui', kind: 'chime', frequency: 640, baseDb: -28, durationSec: 0.2, pitchJitter: 0.02 }),
  // Mission notifications (§11.2).
  mission_accept: spec({ category: 'ui', kind: 'chime', frequency: 480, baseDb: -22, durationSec: 0.5, pitchJitter: 0 }),
  objective_tick: spec({ category: 'ui', kind: 'tone', frequency: 980, baseDb: -24, durationSec: 0.14, pitchJitter: 0 }),
  mission_complete: spec({ category: 'ui', kind: 'bell', frequency: 392, baseDb: -20, durationSec: 1.6, pitchJitter: 0 }),
  pickup: spec({ category: 'ui', kind: 'chime', frequency: 700, baseDb: -22, durationSec: 0.26, pitchJitter: 0.03 }),
  level_up: spec({ category: 'ui', kind: 'bell', frequency: 523.25, baseDb: -18, durationSec: 1.2, pitchJitter: 0 }),
} as const satisfies Record<string, CueSpec>;

export type CueId = keyof typeof CUES;

export const CUE_IDS = Object.keys(CUES) as CueId[];

export function cueSpec(id: CueId): CueSpec {
  return CUES[id];
}

export function cuesInCategory(category: CueCategory): CueId[] {
  return CUE_IDS.filter((id) => CUES[id].category === category);
}
