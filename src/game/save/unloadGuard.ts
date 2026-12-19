// §8.4 / §12.1 — leaving the tab mid-run loses everything since the last save.
// The page cannot save on its own here (a 3D world is not serialisable
// synchronously), so it warns instead of pretending.
import { playClock } from './playClock';
import { hasUnsavedProgress } from './saveSession';
import { useSaveStore } from '../../store/useSaveStore';
import { useUiStore } from '../../store/useUiStore';

export interface UnloadState {
  inGame: boolean;
  dirty: boolean;
  hasSave: boolean;
  playtimeSec: number;
}

/** A fresh run is worth a warning once the player has actually played for a bit. */
export const UNLOAD_MIN_PLAYTIME = 30;

export function shouldWarnBeforeUnload(state: UnloadState): boolean {
  if (!state.inGame) return false;
  if (state.dirty) return true;
  // No save yet and real time on the clock: closing the tab throws the run away.
  return !state.hasSave && state.playtimeSec >= UNLOAD_MIN_PLAYTIME;
}

export function currentUnloadState(): UnloadState {
  const screen = useUiStore.getState().screen;
  const save = useSaveStore.getState();
  return {
    inGame: screen === 'game',
    dirty: hasUnsavedProgress(),
    hasSave: save.exists,
    playtimeSec: playClock.seconds(),
  };
}

/** Adds the `beforeunload` prompt; returns the disposer (§19.8). */
export function installUnloadGuard(
  target?: Pick<Window, 'addEventListener' | 'removeEventListener'>,
): () => void {
  const bus = target ?? (typeof window === 'undefined' ? null : window);
  if (!bus) return () => undefined;

  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!shouldWarnBeforeUnload(currentUnloadState())) return;
    // Browsers show their own generic copy; a custom string is ignored by design.
    event.preventDefault();
    event.returnValue = '';
  };

  bus.addEventListener('beforeunload', onBeforeUnload as EventListener);
  return () => bus.removeEventListener('beforeunload', onBeforeUnload as EventListener);
}
