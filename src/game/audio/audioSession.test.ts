// The session glue: status transitions, mixer sync from settings, and the tick
// that publishes plan output to the audio UI store. Uses the silent backend.
import { beforeEach, describe, expect, it } from 'vitest';

import { useAudioStore } from './audioStore';
import { AudioRuntime } from './audioRuntime';
import { NullBackend } from './synthBackend';
import { audioTick, setAudioRuntime, syncAudioMixer, unlockAudio, mixerFromSettings } from './audioSession';
import { busGain, effectiveBusGain } from './mixerMath';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { AudioSnapshot } from './audioPlan';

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

describe('audio session', () => {
  beforeEach(() => {
    setAudioRuntime(null);
    useAudioStore.getState().reset();
    useSettingsStore.getState().reset();
  });

  it('reports an unsupported browser instead of pretending', async () => {
    // Node has no window/AudioContext, which is exactly the "no Web Audio" path.
    const ok = await unlockAudio();
    expect(ok).toBe(false);
    expect(useAudioStore.getState().status).toBe('unsupported');
    expect(useAudioStore.getState().message).toContain('silent');
    setAudioRuntime(null);
  });

  it('does not plan without a runtime', () => {
    expect(audioTick(0.1, snapshot())).toBeNull();
  });

  it('publishes bed, music, duck and cue counts to the store', () => {
    const backend = new NullBackend();
    setAudioRuntime(new AudioRuntime(backend, mixer));
    useAudioStore.getState().setStatus('running');

    const plan = audioTick(0.1, snapshot({ dialogueOpen: true }));
    expect(plan?.bed).toBe('river');
    expect(useAudioStore.getState().activeBed).toBe('river');
    expect(useAudioStore.getState().activeMusic).toBe('dawn');
    expect(useAudioStore.getState().duck).toBe('dialogue');
    expect(useAudioStore.getState().cuesPlayed).toBe(0);
    // Music is ducked −6 dB in the graph, per §11.3.
    expect(backend.gains!.music).toBeCloseTo(effectiveBusGain('music', mixer.music, 'dialogue'), 6);
  });

  it('counts cues pushed through the planner', () => {
    const backend = new NullBackend();
    setAudioRuntime(new AudioRuntime(backend, mixer));
    useAudioStore.getState().setStatus('running');
    for (let i = 0; i < 30; i += 1) {
      audioTick(1 / 30, snapshot({ speed: 2, locomotion: 'walk' }));
    }
    expect(useAudioStore.getState().cuesPlayed).toBeGreaterThan(0);
    expect(backend.cues.some((entry) => entry.cue === 'footstep')).toBe(true);
  });

  it('syncs the mixer from settings, including a muted master', () => {
    const backend = new NullBackend();
    setAudioRuntime(new AudioRuntime(backend, mixer));
    useAudioStore.getState().setStatus('running');
    useSettingsStore.getState().set('master', 0);
    syncAudioMixer();
    expect(backend.gains!.master).toBe(busGain(0));
    expect(mixerFromSettings().master).toBe(0);
  });
});
