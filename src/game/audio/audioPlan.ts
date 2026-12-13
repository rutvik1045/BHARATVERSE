// GDD §11.1–§11.3 — the decision layer. Given a snapshot of the game and the
// previous planner state, it decides which cue fires, which ambience bed and
// music layer should be running, and whether anything is ducked. Pure: the
// engine only renders what this returns, and tests drive it without a device.
import type { QueuedCue } from './audioBus';
import type { DuckReason } from './mixerMath';

export type BedId = 'river' | 'market' | 'shrine';
export type MusicId = 'menu' | 'dawn' | 'town' | 'tension';
export type SurfaceTag = 'stone' | 'dirt' | 'wood' | 'water';

/** §11.2: combat music in over 1.5 s, out over 3 s; beds cross-fade. */
export const MUSIC_FADE_IN_SEC = 1.5;
export const MUSIC_FADE_OUT_SEC = 3;
export const BED_FADE_SEC = 2;

export interface AudioSnapshot {
  screen: 'menu' | 'loading' | 'game';
  zone: string;
  timeOfDay: 'day' | 'dusk';
  paused: boolean;
  dialogueOpen: boolean;
  combatActive: boolean;
  speed: number;
  grounded: boolean;
  locomotion: string;
  surface: SurfaceTag;
  level: number;
  coins: number;
  itemCount: number;
  missionTitle: string;
  bannerKind: string | null;
  bannerTitle: string;
}

export interface PlannerState {
  strideDistance: number;
  stepIndex: number;
  lastZone: string | null;
  bed: BedId | null;
  music: MusicId | null;
  duck: DuckReason;
  level: number | null;
  coins: number | null;
  items: number | null;
  missionTitle: string | null;
  bannerKey: string | null;
  grounded: boolean;
  locomotion: string;
}

export interface AudioPlan {
  cues: QueuedCue[];
  bed: BedId | null;
  music: MusicId | null;
  duck: DuckReason;
}

export function initialPlannerState(): PlannerState {
  return {
    strideDistance: 0,
    stepIndex: 0,
    lastZone: null,
    bed: null,
    music: null,
    duck: null,
    level: null,
    coins: null,
    items: null,
    missionTitle: null,
    bannerKey: null,
    grounded: true,
    locomotion: 'idle',
  };
}

/** Zone → ambience bed (§11.2: river+farm, market crowd, shrine wind+drip). */
export function bedForZone(zone: string): BedId | null {
  if (zone === 'Z2_TOWN') return 'market';
  if (zone === 'Z3_RIVER') return 'river';
  if (zone === 'Z1_GATE') return 'river';
  if (zone === 'Z_COMBAT_ARENA' || zone === 'Z_TEST_RANGE') return 'shrine';
  return null;
}

/** Zone + time → music cue (§11.2: menu, Kerasi dawn, town day, tension). */
export function musicForSnapshot(snapshot: AudioSnapshot): MusicId | null {
  if (snapshot.screen === 'menu') return 'menu';
  if (snapshot.screen !== 'game') return null;
  if (snapshot.combatActive) return 'tension';
  if (snapshot.zone === 'Z2_TOWN') return 'town';
  if (snapshot.zone === 'Z1_GATE') return snapshot.timeOfDay === 'dusk' ? 'town' : 'dawn';
  if (snapshot.zone === 'Z3_RIVER') return 'dawn';
  return null;
}

export function duckForSnapshot(snapshot: AudioSnapshot): DuckReason {
  if (snapshot.dialogueOpen) return 'dialogue';
  if (snapshot.combatActive) return 'combat';
  return null;
}

/** Metres between footsteps: walk 0.8, run 1.05, sprint 1.35 (§11.2 cadence). */
export function strideFor(speed: number): number {
  if (speed > 5) return 1.35;
  if (speed > 2.6) return 1.05;
  return 0.8;
}

const SILENT_LOC = new Set(['jump', 'fall']);

export function planAudio(
  previous: PlannerState,
  snapshot: AudioSnapshot,
  dtSeconds: number,
): { state: PlannerState; plan: AudioPlan } {
  const state: PlannerState = { ...previous };
  const cues: QueuedCue[] = [];
  const dt = Math.max(0, Math.min(dtSeconds, 0.25));

  // --- one-shots from state diffs -----------------------------------------
  // Level-ups are emitted by PlayerCombat itself (`levelUp` event) so the chime
  // is frame-accurate; the planner only tracks the value to avoid double cues.
  state.level = snapshot.level;

  if (state.items === null) state.items = snapshot.itemCount;
  else if (snapshot.itemCount > state.items) {
    state.items = snapshot.itemCount;
    cues.push({ cue: 'pickup' });
  } else if (snapshot.itemCount < state.items) state.items = snapshot.itemCount;

  if (state.coins === null) state.coins = snapshot.coins;
  else if (snapshot.coins > state.coins) {
    state.coins = snapshot.coins;
    cues.push({ cue: 'pickup', gainDb: -6 });
  } else if (snapshot.coins < state.coins) state.coins = snapshot.coins;

  if (state.missionTitle === null) state.missionTitle = snapshot.missionTitle;
  else if (snapshot.missionTitle && snapshot.missionTitle !== state.missionTitle) {
    state.missionTitle = snapshot.missionTitle;
    cues.push({ cue: 'mission_accept' });
  } else if (!snapshot.missionTitle) state.missionTitle = null;

  const bannerKey = snapshot.bannerKind ? `${snapshot.bannerKind}:${snapshot.bannerTitle}` : null;
  if (bannerKey && bannerKey !== state.bannerKey) {
    state.bannerKey = bannerKey;
    if (snapshot.bannerKind === 'complete') cues.push({ cue: 'mission_complete' });
    else if (snapshot.bannerKind === 'failed') cues.push({ cue: 'ui_error' });
    else cues.push({ cue: 'objective_tick' });
  } else if (!bannerKey) {
    state.bannerKey = null;
  }

  // --- locomotion ----------------------------------------------------------
  const canStep =
    snapshot.screen === 'game' &&
    !snapshot.paused &&
    !snapshot.dialogueOpen &&
    snapshot.grounded &&
    snapshot.speed > 0.25 &&
    !SILENT_LOC.has(snapshot.locomotion);

  if (canStep) {
    const sprinting = snapshot.locomotion === 'sprint' || snapshot.speed > 5;
    const stride = strideFor(snapshot.speed) * (snapshot.surface === 'water' ? 1.6 : 1);
    state.strideDistance += snapshot.speed * dt;
    while (state.strideDistance >= stride) {
      state.strideDistance -= stride;
      state.stepIndex = (state.stepIndex + 1) % 36;
      if (snapshot.surface === 'water') {
        cues.push({ cue: 'splash', gainDb: -6 });
      } else {
        cues.push({
          cue: 'footstep',
          surface: snapshot.surface,
          gainDb: (sprinting ? 3 : 0) + ((state.stepIndex % 3) - 1) * 1.5,
        });
      }
    }
  } else {
    state.strideDistance = Math.min(state.strideDistance, 0.6);
  }

  // Jump / land transitions use the locomotion classifier, not raw velocity.
  if (snapshot.screen === 'game') {
    if (state.grounded && !snapshot.grounded && snapshot.locomotion === 'jump') {
      cues.push({ cue: 'jump' });
    }
    if (!state.grounded && snapshot.grounded) {
      cues.push({ cue: 'land' });
    }
    state.grounded = snapshot.grounded;
    state.locomotion = snapshot.locomotion;
  }

  // --- beds, music, ducking ------------------------------------------------
  const bed = snapshot.screen === 'game' ? bedForZone(snapshot.zone) : snapshot.screen === 'menu' ? 'river' : null;
  if (state.lastZone !== snapshot.zone) {
    state.lastZone = snapshot.zone;
  }
  state.bed = bed;
  state.music = musicForSnapshot(snapshot);
  state.duck = duckForSnapshot(snapshot);

  return {
    state,
    plan: { cues, bed, music: state.music, duck: state.duck },
  };
}
