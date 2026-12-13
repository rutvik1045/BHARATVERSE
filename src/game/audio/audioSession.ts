// Session singleton: unlocks the context on the first gesture, mirrors status
// into the UI store, and forwards planner output to the backend. Everything is
// guarded so a hostile browser (autoplay policy, no Web Audio) degrades to
// silence with a stated reason.
import { useSettingsStore } from '../../store/useSettingsStore';
import { useAudioStore, type AudioStatus } from './audioStore';
import type { AudioPlan, AudioSnapshot } from './audioPlan';
import { AudioRuntime } from './audioRuntime';
import { busTargets, type MixerSettings } from './mixerMath';
import { createBackend, NullBackend } from './synthBackend';

let runtime: AudioRuntime | null = null;

export function mixerFromSettings(): MixerSettings {
  const s = useSettingsStore.getState();
  return { master: s.master, music: s.music, sfx: s.sfx, ambience: s.ambience, ui: s.ui };
}

export function currentAudioRuntime(): AudioRuntime | null {
  return runtime;
}

export function audioStatus(): AudioStatus {
  return useAudioStore.getState().status;
}

/** Called from the first pointer/key gesture (§11: autoplay policy). */
export async function unlockAudio(): Promise<boolean> {
  if (!runtime) {
    const backend = createBackend();
    runtime = new AudioRuntime(backend, mixerFromSettings());
    if (backend instanceof NullBackend) {
      useAudioStore
        .getState()
        .setStatus('unsupported', 'This browser has no Web Audio, or audio is blocked. The game runs silent.');
      return false;
    }
  }
  if (runtime.backend instanceof NullBackend) return false;
  try {
    await runtime.backend.resume();
    useAudioStore.getState().setStatus('running', null);
    syncAudioMixer();
    return true;
  } catch (error) {
    useAudioStore
      .getState()
      .setStatus('error', `Audio could not start: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  }
}

export function syncAudioMixer(): void {
  if (!runtime) return;
  runtime.setMixer(mixerFromSettings());
}

export function audioTick(dtSeconds: number, snapshot: AudioSnapshot): AudioPlan | null {
  if (!runtime) return null;
  const status = useAudioStore.getState().status;
  if (status === 'unsupported' || status === 'error') return null;
  const plan = runtime.tick(dtSeconds, snapshot);
  const store = useAudioStore.getState();
  store.setScene({ bed: plan.bed, music: plan.music, duck: plan.duck });
  for (let i = 0; i < plan.cues.length; i += 1) store.noteCue();
  return plan;
}

export function suspendAudio(): void {
  runtime?.backend.suspend();
  if (useAudioStore.getState().status === 'running') useAudioStore.getState().setStatus('suspended');
}

export async function resumeAudio(): Promise<void> {
  if (!runtime) return;
  try {
    await runtime.backend.resume();
    useAudioStore.getState().setStatus('running');
  } catch {
    useAudioStore.getState().setStatus('error', 'Audio could not resume.');
  }
}

/** Test seam: swap in a runtime built on a fake backend. */
export function setAudioRuntime(next: AudioRuntime | null): void {
  runtime?.dispose();
  runtime = next;
  if (!next) useAudioStore.getState().reset();
}

export function resetAudioSession(): void {
  runtime?.dispose();
  runtime = null;
  useAudioStore.getState().reset();
}

export function previewBusTargets() {
  return busTargets(mixerFromSettings(), null);
}
