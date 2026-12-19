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
import { markClean } from './saveSession';
import { useFlagStore } from '../../store/useFlagStore';
import { useSaveStore } from '../../store/useSaveStore';
import { useUiStore } from '../../store/useUiStore';

const base = { inGame: true, dirty: false, hasSave: true, playtimeSec: 600 };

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
