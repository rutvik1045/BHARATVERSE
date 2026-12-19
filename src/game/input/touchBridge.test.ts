// @vitest-environment jsdom
// §8.3 / §19.8 — the touch bridge: every event maps to exactly one handler,
// multi-touch ordering survives, and teardown removes all of them.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { attachTouchBridge, emitTouch, TOUCH_EVENTS, type TouchHandlers } from './touchBridge';

afterEach(() => {
  vi.restoreAllMocks();
});

function handlers(): TouchHandlers & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    move: (x, z) => calls.push(`move:${x.toFixed(2)},${z.toFixed(2)}`),
    jump: () => calls.push('jump'),
    attack: () => calls.push('attack'),
    dodge: () => calls.push('dodge'),
    block: (held) => calls.push(held ? 'block:on' : 'block:off'),
    interact: () => calls.push('interact'),
    pause: () => calls.push('pause'),
  };
}

describe('touch bridge (§8.3)', () => {
  it('routes each button event to its own handler', () => {
    const bus = handlers();
    const dispose = attachTouchBridge(bus);

    emitTouch('jump');
    emitTouch('attack');
    emitTouch('dodge');
    emitTouch('interact');
    emitTouch('pause');
    emitTouch('blockStart');
    emitTouch('blockEnd');

    expect(bus.calls).toEqual([
      'jump',
      'attack',
      'dodge',
      'interact',
      'pause',
      'block:on',
      'block:off',
    ]);
    dispose();
  });

  it('passes joystick deflection through and rejects nonsense coordinates', () => {
    const bus = handlers();
    const dispose = attachTouchBridge(bus);

    emitTouch('move', { x: 0.5, z: -0.25 });
    emitTouch('move', { x: Number.NaN, z: 2 });

    expect(bus.calls).toEqual(['move:0.50,-0.25', 'move:0.00,2.00']);
    dispose();
  });

  it('keeps block-then-attack ordering from two thumbs', () => {
    const bus = handlers();
    const dispose = attachTouchBridge(bus);

    // Left thumb blocks while the right thumb attacks — both must survive.
    emitTouch('blockStart');
    emitTouch('attack');
    emitTouch('blockEnd');

    expect(bus.calls).toEqual(['block:on', 'attack', 'block:off']);
    dispose();
  });

  it('removes every listener on dispose', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const dispose = attachTouchBridge(handlers());
    dispose();

    const removed = remove.mock.calls.map(([type]) => String(type));
    for (const type of Object.values(TOUCH_EVENTS)) {
      expect(removed, `listener for ${type}`).toContain(type);
    }
    // A second dispose must not throw (React 18 double-invoked effects).
    expect(() => dispose()).not.toThrow();
  });

  it('binds to an injected bus, so tests never touch the real window', () => {
    const added: string[] = [];
    const removed: string[] = [];
    const fake = {
      addEventListener: (type: string) => added.push(type),
      removeEventListener: (type: string) => removed.push(type),
    };
    const dispose = attachTouchBridge(handlers(), fake as unknown as Window);

    expect(added.sort()).toEqual(Object.values(TOUCH_EVENTS).sort());
    dispose();
    expect(removed.sort()).toEqual(Object.values(TOUCH_EVENTS).sort());
  });
});
