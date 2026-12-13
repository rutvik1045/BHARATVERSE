// §11 audio: the mix curve, ducking, cue table, planner decisions, footsteps,
// beds/music transitions and the surface lookup — all headless.
import { describe, expect, it } from 'vitest';

import { CUES, CUE_IDS, cueSpec } from './audioCues';
import { busGain, dbToGain, duckDbFor, effectiveBusGain, equalPowerFade, sliderToDb, busTargets } from './mixerMath';
import {
  BED_FADE_SEC,
  MUSIC_FADE_IN_SEC,
  MUSIC_FADE_OUT_SEC,
  bedForZone,
  initialPlannerState,
  musicForSnapshot,
  planAudio,
  strideFor,
  type AudioSnapshot,
} from './audioPlan';
import { AudioRuntime } from './audioRuntime';
import { NullBackend } from './synthBackend';
import { surfaceAt } from './surface';
import type { Zone } from '../../utils/contentSchema';

const snapshot = (patch: Partial<AudioSnapshot> = {}): AudioSnapshot => ({
  screen: 'game',
  zone: 'Z1_GATE',
  timeOfDay: 'day',
  paused: false,
  dialogueOpen: false,
  combatActive: false,
  speed: 0,
  grounded: true,
  locomotion: 'idle',
  surface: 'stone',
  level: 1,
  coins: 0,
  itemCount: 0,
  missionTitle: '',
  bannerKind: null,
  bannerTitle: '',
  ...patch,
});

const mixer = { master: 0.8, music: 0.7, sfx: 0.8, ambience: 0.65, ui: 0.75 };

describe('mix curve (§11.3)', () => {
  it('maps slider² to dB from −60 to 0', () => {
    expect(sliderToDb(0)).toBeCloseTo(-60, 6);
    expect(sliderToDb(1)).toBeCloseTo(0, 6);
    expect(sliderToDb(0.5)).toBeCloseTo(-45, 6);
    expect(sliderToDb(-2)).toBeCloseTo(-60, 6);
    expect(sliderToDb(9)).toBeCloseTo(0, 6);
    expect(dbToGain(0)).toBeCloseTo(1, 6);
    expect(dbToGain(-6)).toBeCloseTo(0.5012, 3);
    expect(busGain(0)).toBe(0);
  });

  it('ducks music −6 dB in dialogue and ambience −3 dB in combat only', () => {
    expect(duckDbFor('dialogue')).toEqual({ music: -6 });
    expect(duckDbFor('combat')).toEqual({ ambience: -3 });
    expect(duckDbFor(null)).toEqual({});

    const baseMusic = busGain(0.7);
    const duckedMusic = effectiveBusGain('music', 0.7, 'dialogue');
    expect(duckedMusic / baseMusic).toBeCloseTo(10 ** (-6 / 20), 4);
    // Dialogue ducking leaves ambience and SFX untouched.
    expect(effectiveBusGain('ambience', 0.65, 'dialogue')).toBeCloseTo(busGain(0.65), 6);
    expect(effectiveBusGain('sfx', 0.8, 'dialogue')).toBeCloseTo(busGain(0.8), 6);
  });

  it('produces a full bus table including master', () => {
    const targets = busTargets(mixer, 'combat');
    expect(Object.keys(targets).sort()).toEqual(['ambience', 'master', 'music', 'sfx', 'ui']);
    expect(targets.master).toBeCloseTo(busGain(0.8), 6);
    expect(targets.ambience).toBeLessThan(busGain(0.65));
  });

  it('equal-power crossfade sums to constant power', () => {
    const mid = equalPowerFade(0.5);
    expect(mid.out).toBeCloseTo(Math.SQRT1_2, 6);
    expect(mid.in).toBeCloseTo(Math.SQRT1_2, 6);
    expect(equalPowerFade(0)).toEqual({ out: 1, in: 0 });
    expect(equalPowerFade(1).in).toBeCloseTo(1, 6);
    for (const t of [0.1, 0.25, 0.6, 0.9]) {
      const f = equalPowerFade(t);
      expect(f.out ** 2 + f.in ** 2).toBeCloseTo(1, 6);
    }
  });
});

describe('cue table (§11.2)', () => {
  it('has every listed category represented', () => {
    const categories = new Set(CUE_IDS.map((id) => CUES[id].category));
    expect(categories.has('sfx')).toBe(true);
    expect(categories.has('ui')).toBe(true);
    expect(CUE_IDS).toContain('swing_light');
    expect(CUE_IDS).toContain('swing_heavy');
    expect(CUE_IDS).toContain('hit_flesh');
    expect(CUE_IDS).toContain('hit_stone');
    expect(CUE_IDS).toContain('block');
    expect(CUE_IDS).toContain('dodge');
    expect(CUE_IDS).toContain('footstep');
    expect(CUE_IDS).toContain('ui_click');
    expect(CUE_IDS).toContain('mission_complete');
    expect(CUE_IDS).toContain('level_up');
  });

  it('keeps recipes inside the §11.3 budget and never silent', () => {
    for (const id of CUE_IDS) {
      const spec = cueSpec(id);
      expect(spec.durationSec).toBeGreaterThan(0);
      expect(spec.durationSec).toBeLessThanOrEqual(2);
      expect(spec.baseDb).toBeLessThanOrEqual(-6);
      expect(spec.baseDb).toBeGreaterThanOrEqual(-40);
      expect(spec.pitchJitter).toBeGreaterThanOrEqual(0);
      expect(spec.pitchJitter).toBeLessThanOrEqual(0.15);
      expect(spec.frequency).toBeGreaterThan(20);
      // UI must sit under gameplay effects so it never masks a hit.
      if (spec.category === 'ui') expect(spec.baseDb).toBeLessThanOrEqual(-18);
    }
  });
});

describe('planner (§11.1–§11.3)', () => {
  it('picks menu music and the river bed on the menu', () => {
    const { plan } = planAudio(initialPlannerState(), snapshot({ screen: 'menu' }), 0.1);
    expect(plan.music).toBe('menu');
    expect(plan.bed).toBe('river');
    expect(plan.duck).toBeNull();
  });

  it('maps zones and time to beds and cues', () => {
    expect(bedForZone('Z2_TOWN')).toBe('market');
    expect(bedForZone('Z3_RIVER')).toBe('river');
    expect(bedForZone('Z_COMBAT_ARENA')).toBe('shrine');
    expect(bedForZone('Z_UNKNOWN')).toBeNull();
    expect(musicForSnapshot(snapshot())).toBe('dawn');
    expect(musicForSnapshot(snapshot({ timeOfDay: 'dusk' }))).toBe('town');
    expect(musicForSnapshot(snapshot({ zone: 'Z2_TOWN' }))).toBe('town');
    expect(musicForSnapshot(snapshot({ combatActive: true }))).toBe('tension');
  });

  it('ducks for dialogue first, then combat', () => {
    expect(planAudio(initialPlannerState(), snapshot({ dialogueOpen: true }), 0).plan.duck).toBe('dialogue');
    expect(planAudio(initialPlannerState(), snapshot({ combatActive: true }), 0).plan.duck).toBe('combat');
    expect(
      planAudio(initialPlannerState(), snapshot({ dialogueOpen: true, combatActive: true }), 0).plan.duck,
    ).toBe('dialogue');
  });

  it('takes a footstep every stride and none while paused', () => {
    let state = initialPlannerState();
    let steps = 0;
    // 3 s of walking at 2 m/s = 6 m; walk stride is 0.8 m → ~7 steps.
    for (let i = 0; i < 90; i++) {
      const { state: next, plan } = planAudio(
        state,
        snapshot({ speed: 2, locomotion: 'walk', grounded: true }),
        1 / 30,
      );
      state = next;
      steps += plan.cues.filter((cue) => cue.cue === 'footstep').length;
    }
    expect(steps).toBeGreaterThanOrEqual(6);
    expect(steps).toBeLessThanOrEqual(8);
    expect(strideFor(2)).toBe(0.8);

    const paused = planAudio(state, snapshot({ speed: 2, locomotion: 'walk', paused: true }), 0.5);
    expect(paused.plan.cues.filter((cue) => cue.cue === 'footstep')).toHaveLength(0);
  });

  it('sprints with a longer stride and splashes in water', () => {
    const collect = (speed: number, locomotion: string, seconds: number, surface: AudioSnapshot['surface'] = 'stone') => {
      let state = initialPlannerState();
      const cues: string[] = [];
      const ticks = Math.round(seconds * 30);
      for (let i = 0; i < ticks; i += 1) {
        const { state: next, plan } = planAudio(
          state,
          snapshot({ speed, locomotion, surface }),
          1 / 30,
        );
        state = next;
        cues.push(...plan.cues.map((cue) => cue.cue));
      }
      return cues;
    };

    // Same 4 m of ground: walking (0.8 m stride) takes more steps than sprinting
    // (1.35 m stride), even though sprinting takes more steps per second.
    const walk = collect(2, 'walk', 2);
    const sprint = collect(6, 'sprint', 4 / 6);
    expect(walk.filter((c) => c === 'footstep').length).toBeGreaterThan(
      sprint.filter((c) => c === 'footstep').length,
    );

    const water = collect(2, 'walk', 3, 'water');
    expect(water.some((c) => c === 'splash')).toBe(true);
    expect(water.some((c) => c === 'footstep')).toBe(false);
  });

  it('fires jump/land, pickups, mission chimes and banners once', () => {
    const airborne = planAudio(initialPlannerState(), snapshot({ grounded: false, locomotion: 'jump' }), 0.1);
    expect(airborne.plan.cues.some((c) => c.cue === 'jump')).toBe(true);
    const landed = planAudio(airborne.state, snapshot({ grounded: true, locomotion: 'land' }), 0.1);
    expect(landed.plan.cues.some((c) => c.cue === 'land')).toBe(true);

    const baseline = planAudio(initialPlannerState(), snapshot({ itemCount: 2, missionTitle: 'M1' }), 0.1);
    const picked = planAudio(baseline.state, snapshot({ itemCount: 3, missionTitle: 'M1' }), 0.1);
    expect(picked.plan.cues.map((c) => c.cue)).toEqual(['pickup']);

    const banner = planAudio(picked.state, snapshot({ itemCount: 3, bannerKind: 'complete', bannerTitle: 'The Sealed Letter' }), 0.1);
    expect(banner.plan.cues.map((c) => c.cue)).toEqual(['mission_complete']);
    const repeat = planAudio(banner.state, snapshot({ itemCount: 3, bannerKind: 'complete', bannerTitle: 'The Sealed Letter' }), 0.1);
    expect(repeat.plan.cues).toHaveLength(0);

    const accepted = planAudio(repeat.state, snapshot({ missionTitle: 'Secrets of the Market' }), 0.1);
    expect(accepted.plan.cues.map((c) => c.cue)).toEqual(['mission_accept']);
  });
});

describe('runtime → backend', () => {
  it('applies beds and music once per change, then only cues', () => {
    const backend = new NullBackend();
    const runtime = new AudioRuntime(backend, mixer);

    runtime.tick(0.1, snapshot());
    expect(backend.bed).toBe('river');
    expect(backend.music).toBe('dawn');
    expect(backend.bedSets).toBe(1);
    expect(backend.musicSets).toBe(1);

    runtime.tick(0.1, snapshot());
    expect(backend.bedSets).toBe(1);
    expect(backend.musicSets).toBe(1);

    runtime.tick(0.1, snapshot({ zone: 'Z2_TOWN' }));
    expect(backend.bed).toBe('market');
    expect(backend.bedSets).toBe(2);
  });

  it('applies dialogue ducking to the music bus and restores it', () => {
    const backend = new NullBackend();
    const runtime = new AudioRuntime(backend, mixer);
    runtime.tick(0.1, snapshot());
    const before = backend.gains!.music;
    expect(before).toBeCloseTo(effectiveBusGain('music', mixer.music, null), 6);

    runtime.tick(0.1, snapshot({ dialogueOpen: true }));
    expect(backend.gains!.music).toBeCloseTo(effectiveBusGain('music', mixer.music, 'dialogue'), 6);
    // −6 dB is about half the linear gain.
    expect(backend.gains!.music / before).toBeCloseTo(0.501, 2);
    expect(backend.gains!.ambience).toBeCloseTo(effectiveBusGain('ambience', mixer.ambience, 'dialogue'), 6);

    runtime.tick(0.1, snapshot({ dialogueOpen: false }));
    expect(backend.gains!.music).toBeCloseTo(before, 6);
  });

  it('routes every planned cue to the backend in order', () => {
    const backend = new NullBackend();
    const runtime = new AudioRuntime(backend, mixer);
    for (let i = 0; i < 30; i += 1) {
      runtime.tick(1 / 30, snapshot({ speed: 2, locomotion: 'walk', itemCount: 0 }));
    }
    const cues = backend.cues.map((entry) => entry.cue);
    expect(cues.filter((cue) => cue === 'footstep').length).toBeGreaterThan(0);
    expect(cues).not.toContain('mission_complete');
  });

  it('honours a mixer change without waiting for a duck change', () => {
    const backend = new NullBackend();
    const runtime = new AudioRuntime(backend, mixer);
    runtime.tick(0.1, snapshot());
    runtime.setMixer({ ...mixer, music: 0.2 });
    expect(backend.gains!.music).toBeCloseTo(effectiveBusGain('music', 0.2, null), 6);
  });

  it('publishes the §11.2 fade constants', () => {
    expect(MUSIC_FADE_IN_SEC).toBe(1.5);
    expect(MUSIC_FADE_OUT_SEC).toBe(3);
    expect(BED_FADE_SEC).toBe(2);
  });
});

describe('surface lookup (§11.2 footsteps)', () => {
  const zone = {
    id: 'Z1_GATE',
    name: 'Gate',
    bundle: 'bundle_z1_gate',
    spawn: [0, 0, 0],
    props: [
      { id: 'floor', pos: [0, -0.5, 0], size: [40, 1, 20], material: 'sandstoneMid', solid: true, rotX: 0, rotY: 0 },
      { id: 'bridge', pos: [5, 6, 0], size: [4, 1, 4], material: 'brass', solid: true, rotX: 0, rotY: 0 },
      { id: 'dirt', pos: [5, -0.4, 0], size: [4, 1, 4], material: 'olive', solid: true, rotX: 0, rotY: 0 },
      { id: 'dock', pos: [-6, -0.4, 0], size: [4, 1, 4], material: 'teal', solid: true, rotX: 0, rotY: 0 },
      { id: 'water', pos: [0, -0.6, 12], size: [40, 0.4, 10], material: 'water', solid: false, rotX: 0, rotY: 0 },
    ],
  } as unknown as Zone;

  it('reads the topmost prop beneath the feet', () => {
    expect(surfaceAt(zone, 0, 0, 0)).toBe('stone');
    expect(surfaceAt(zone, 5, 0, 0)).toBe('dirt');
    expect(surfaceAt(zone, -6, 0, 0)).toBe('wood');
    expect(surfaceAt(zone, 0, 12, 0)).toBe('water');
  });

  it('ignores props above the feet and falls back to stone', () => {
    expect(surfaceAt(zone, -60, -60, 0)).toBe('stone');
    // The bridge overhead must not become the footstep surface.
    expect(surfaceAt(zone, 5, 0, 3)).toBe('dirt');
  });
});
