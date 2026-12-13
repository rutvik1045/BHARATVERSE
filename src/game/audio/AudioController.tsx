// App-level audio glue: unlock on the first gesture, keep the menu bed/music
// running outside the game loop, mirror settings into the mixer, and turn
// pointer activity on buttons into the §11.2 UI set.
import { useEffect } from 'react';

import { useSettingsStore } from '../../store/useSettingsStore';
import { useUiStore } from '../../store/useUiStore';
import { useDialogueStore } from '../dialogue/dialogueStore';
import { emitCue, drainCues } from './audioBus';
import { buildAudioSnapshot } from './audioSnapshot';
import {
  audioTick,
  currentAudioRuntime,
  resumeAudio,
  setAudioRuntime,
  suspendAudio,
  syncAudioMixer,
  unlockAudio,
} from './audioSession';
import { useAudioStore } from './audioStore';
import { AudioRuntime } from './audioRuntime';
import { NullBackend } from './synthBackend';
import { previewBusTargets } from './audioSession';

const MENU_TICK_HZ = 10;

export function AudioController(): null {
  // Unlock exactly once, on the first real gesture (autoplay policy).
  useEffect(() => {
    let done = false;
    const unlock = () => {
      if (done) return;
      done = true;
      void unlockAudio();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { once: false });
    window.addEventListener('keydown', unlock, { once: false });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Settings → mixer, live.
  useEffect(() => {
    syncAudioMixer();
    const unsub = useSettingsStore.subscribe(() => syncAudioMixer());
    return unsub;
  }, []);

  // Tab hidden → suspend; back → resume. Never leaves a loop playing to nobody.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') suspendAudio();
      else if (useAudioStore.getState().status === 'suspended') void resumeAudio();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // UI set: hover and click on any button/tab, throttled for hover.
  useEffect(() => {
    let lastHover = 0;
    const interactive = (target: EventTarget | null): boolean =>
      target instanceof Element && Boolean(target.closest('button, [role="tab"], .btn'));
    const onPointerOver = (event: PointerEvent) => {
      if (!interactive(event.target)) return;
      const now = performance.now();
      if (now - lastHover < 90) return;
      lastHover = now;
      emitCue('ui_hover');
    };
    const onPointerDown = (event: PointerEvent) => {
      if (interactive(event.target)) emitCue('ui_click');
    };
    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  // Panel and dialogue opens get one open/close pair each.
  useEffect(() => {
    let lastPanel = useUiStore.getState().panel;
    const unsubPanel = useUiStore.subscribe((state) => {
      if (state.panel === lastPanel) return;
      const wasNone = lastPanel === 'none';
      lastPanel = state.panel;
      emitCue(wasNone ? 'ui_open' : state.panel === 'none' ? 'ui_close' : 'ui_click');
    });
    let lastDialogue = useDialogueStore.getState().open;
    const unsubDialogue = useDialogueStore.subscribe((state) => {
      if (state.open === lastDialogue) return;
      lastDialogue = state.open;
      emitCue(state.open ? 'ui_open' : 'ui_close');
    });
    return () => {
      unsubPanel();
      unsubDialogue();
    };
  }, []);

  // Menu / loading keep their own slow tick; in game the fixed loop drives audio.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (useUiStore.getState().screen === 'game') return;
      if (!currentAudioRuntime()) return;
      audioTick(1 / MENU_TICK_HZ, buildAudioSnapshot());
      drainCues();
    }, 1000 / MENU_TICK_HZ);
    return () => window.clearInterval(id);
  }, []);

  return null;
}

/** Test seam for UI tests: an audio runtime backed by the silent backend. */
export function installSilentAudioForTests(): AudioRuntime {
  const runtime = new AudioRuntime(new NullBackend(), {
    master: 0.8,
    music: 0.7,
    sfx: 0.8,
    ambience: 0.65,
    ui: 0.75,
  });
  setAudioRuntime(runtime);
  return runtime;
}

export { previewBusTargets };
