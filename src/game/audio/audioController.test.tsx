// @vitest-environment jsdom
// §15.3 / §19.8 — mount/unmount balance. Every DOM listener and interval the
// audio glue adds must be removed; a second mount must not stack another set.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AudioController } from './AudioController';

afterEach(cleanup);

const TRACKED = ['pointerdown', 'keydown', 'pointerover', 'visibilitychange'];

type Target = Window | Document;

function spyListeners() {
  const adds: string[] = [];
  const removes: string[] = [];
  for (const target of [window, document] as Target[]) {
    const add = target.addEventListener.bind(target) as (
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) => void;
    const remove = target.removeEventListener.bind(target) as (
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | EventListenerOptions,
    ) => void;

    const addImpl = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) => {
      if (TRACKED.includes(type)) adds.push(type);
      add(type, listener, options);
    }) as unknown as typeof target.addEventListener;

    const removeImpl = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | EventListenerOptions,
    ) => {
      if (TRACKED.includes(type)) removes.push(type);
      remove(type, listener, options);
    }) as unknown as typeof target.removeEventListener;

    vi.spyOn(target, 'addEventListener').mockImplementation(addImpl);
    vi.spyOn(target, 'removeEventListener').mockImplementation(removeImpl);
  }
  return { adds, removes };
}

describe('audio listener hygiene (§19.8)', () => {
  it('removes every listener it added on unmount', () => {
    const { adds, removes } = spyListeners();
    const { unmount } = render(<AudioController />);
    // Unlock pair, visibility, UI pair, and the delegated pointer pair.
    expect(adds.length).toBeGreaterThanOrEqual(4);
    unmount();
    expect(removes.sort()).toEqual(adds.sort());
    vi.restoreAllMocks();
  });

  it('does not stack listeners across remounts', () => {
    const { adds, removes } = spyListeners();
    const first = render(<AudioController />);
    const firstAdds = adds.length;
    first.unmount();
    const second = render(<AudioController />);
    const secondAdds = adds.length - firstAdds;
    second.unmount();
    expect(secondAdds).toBe(firstAdds);
    cleanup();
    expect(removes.sort()).toEqual(adds.sort());
    vi.restoreAllMocks();
  });

  it('clears its menu tick interval', () => {
    const setIntervalSpy = vi.spyOn(window, 'setInterval');
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');
    const { unmount } = render(<AudioController />);
    const intervalIds = setIntervalSpy.mock.results.map((result) => result.value);
    expect(intervalIds.length).toBeGreaterThan(0);
    unmount();
    const cleared = clearIntervalSpy.mock.calls.map((call) => call[0]);
    for (const id of intervalIds) expect(cleared).toContain(id);
    vi.restoreAllMocks();
  });
});
