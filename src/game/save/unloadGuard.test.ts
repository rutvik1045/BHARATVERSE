// @vitest-environment jsdom
// §8.4 / §12.1 — the tab-close warning: pure rule first, then the real listener.
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  UNLOAD_MIN_PLAYTIME,
  currentUnloadState,
  installUnloadGuard,
  shouldWarnBeforeUnload,
} from './unloadGuard';
import { playClock } from './playClock';
import { clearCleanMark, hasUnsavedProgress, markClean } from './saveSession';
import { setSaveStorage, type KeyValueStore } from './saveSlots';
import { resetCheckpoint, setCheckpoint } from '../checkpoint';
import { resetMissionSession } from '../missions/missionSession';
import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useSaveStore } from '../../store/useSaveStore';
import { useTimeStore } from '../../store/useTimeStore';
import { useUiStore } from '../../store/useUiStore';

const base = { inGame: true, dirty: false, hasSave: true, playtimeSec: 600 };

/** The same throwaway store `saveLayer.test.ts` uses: no browser needed. */
function fakeStorage(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

afterEach(cleanup);

describe('unload guard rule (§8.4)', () => {
  it('never warns outside the game screen', () => {
    expect(shouldWarnBeforeUnload({ ...base, inGame: false, dirty: true })).toBe(false);
  });

  it('warns when progress is unsaved', () => {
    expect(shouldWarnBeforeUnload({ ...base, dirty: true })).toBe(true);
  });

  it('stays quiet after a save with nothing since', () => {
    expect(shouldWarnBeforeUnload(base)).toBe(false);
  });

  it('warns for a brand-new run once real time is on the clock', () => {
    expect(
      shouldWarnBeforeUnload({ ...base, hasSave: false, playtimeSec: UNLOAD_MIN_PLAYTIME - 1 }),
    ).toBe(false);
    expect(
      shouldWarnBeforeUnload({ ...base, hasSave: false, playtimeSec: UNLOAD_MIN_PLAYTIME }),
    ).toBe(true);
  });
});

describe('unload guard listener (§19.8)', () => {
  beforeEach(() => {
    playClock.reset(0);
    useFlagStore.getState().clear();
    useSaveStore.setState({ exists: false, dirty: false, savedAt: null, playtimeSec: 0 });
    useUiStore.setState({ screen: 'game' });
    markClean();
  });

  it('reads live state rather than a snapshot taken at mount', () => {
    expect(currentUnloadState().inGame).toBe(true);
    useUiStore.setState({ screen: 'menu' });
    expect(currentUnloadState().inGame).toBe(false);
  });

  it('calls preventDefault only when a warning is warranted', () => {
    playClock.reset(120); // fresh run, no save, two minutes played
    useSaveStore.setState({ exists: false });
    const dispose = installUnloadGuard();

    const warn = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(warn);
    expect(warn.defaultPrevented).toBe(true);

    useUiStore.setState({ screen: 'menu' });
    const quiet = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(quiet);
    expect(quiet.defaultPrevented).toBe(false);
    dispose();
  });

  it('removes the listener on dispose', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const dispose = installUnloadGuard();
    dispose();
    expect(remove.mock.calls.map(([type]) => type)).toContain('beforeunload');
  });
});

// BUG-001 — the old suite proved the *rule* with hand-written state objects and
// never touched the save pipeline, so it could not notice that the guard was
// quiet where it mattered. These tests drive the real stores: a real new game,
// real progress, a real slot write, a real checkpoint and a real slot deletion.
describe('unload guard against the real save pipeline (BUG-001)', () => {
  const storage = fakeStorage();

  const resetPipeline = (): void => {
    setSaveStorage(storage);
    storage.data.clear();
    useFlagStore.getState().clear();
    useInventoryStore.getState().reset();
    usePlayerStore.setState({
      hp: 100,
      hpMax: 100,
      stamina: 100,
      level: 1,
      xp: 0,
      xpToNext: 100,
      pos: [0, 0, 0],
    });
    useTimeStore.getState().setTimeOfDay('day');
    useUiStore.setState({ screen: 'game', activeZone: 'Z1_GATE' });
    resetCheckpoint();
    resetMissionSession();
    playClock.reset(0);
    useSaveStore.setState({ exists: false, dirty: false, savedAt: null, playtimeSec: 0 });
  };

  beforeEach(resetPipeline);
  afterEach(() => setSaveStorage(null));

  it('is silent on a new game, warns after real progress, and silent again after a real save', () => {
    useSaveStore.getState().noteNewGame(); // the menu's New Game path
    expect(currentUnloadState().dirty).toBe(false);
    expect(shouldWarnBeforeUnload(currentUnloadState())).toBe(false);

    useFlagStore.getState().setFlag('prologue_done'); // real progress
    expect(hasUnsavedProgress()).toBe(true);
    expect(shouldWarnBeforeUnload(currentUnloadState())).toBe(true);

    expect(useSaveStore.getState().save()).toBe(true); // real slot write + markClean
    expect(storage.data.size).toBe(1);
    expect(hasUnsavedProgress()).toBe(false);
    expect(shouldWarnBeforeUnload(currentUnloadState())).toBe(false);

    useInventoryStore.getState().addCoins(25); // progress after the save
    expect(hasUnsavedProgress()).toBe(true);
    expect(shouldWarnBeforeUnload(currentUnloadState())).toBe(true);
  });

  it('counts a reached checkpoint as progress even when no flag moved', () => {
    useSaveStore.getState().noteNewGame();
    expect(useSaveStore.getState().save()).toBe(true);
    expect(hasUnsavedProgress()).toBe(false);

    setCheckpoint('Z2_TOWN', [3, 0, 4]); // §8.11 progress the document carries
    expect(hasUnsavedProgress()).toBe(true);
    expect(shouldWarnBeforeUnload(currentUnloadState())).toBe(true);
  });

  it('treats the whole run as unsaved once its slot is deleted mid-run', () => {
    useSaveStore.getState().noteNewGame();
    useSaveStore.getState().save();
    playClock.reset(45);
    expect(hasUnsavedProgress()).toBe(false);

    useSaveStore.getState().remove(); // deleting the slot must not silence the guard
    expect(useSaveStore.getState().exists).toBe(false);
    expect(useSaveStore.getState().dirty).toBe(true);
    expect(hasUnsavedProgress()).toBe(true);
    expect(shouldWarnBeforeUnload(currentUnloadState())).toBe(true);

    const event = new Event('beforeunload', { cancelable: true });
    const dispose = installUnloadGuard();
    window.dispatchEvent(event);
    dispose();
    expect(event.defaultPrevented).toBe(true);
  });

  it('lets a new game clear the forced-dirty state after a deletion', () => {
    useSaveStore.getState().noteNewGame();
    useSaveStore.getState().save();
    useSaveStore.getState().remove();
    expect(hasUnsavedProgress()).toBe(true);

    useSaveStore.getState().noteNewGame(); // deliberate fresh run
    expect(hasUnsavedProgress()).toBe(false);
  });

  it('has no baseline before a run starts, so the fresh-run clock is the only net', () => {
    clearCleanMark();
    expect(hasUnsavedProgress()).toBe(false); // documented: nothing to compare yet
    playClock.reset(UNLOAD_MIN_PLAYTIME);
    expect(shouldWarnBeforeUnload(currentUnloadState())).toBe(true); // no save + real time
  });
});
