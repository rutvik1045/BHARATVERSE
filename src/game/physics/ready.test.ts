// §15.1 / §17 10.1 — physics init is memoised so the canvas can gate on it and
// the menu never pulls the Rapier wasm.
import { describe, expect, it, beforeEach } from 'vitest';

import { ensurePhysicsReady, resetPhysicsReady } from './ready';

describe('physics init gate', () => {
  beforeEach(() => {
    resetPhysicsReady();
  });

  it('shares one init promise between concurrent callers', async () => {
    const first = ensurePhysicsReady();
    const second = ensurePhysicsReady();
    expect(second).toBe(first);
    await expect(first).resolves.toBeUndefined();
  });

  it('starts a fresh promise after a reset', async () => {
    const first = ensurePhysicsReady();
    await first;
    resetPhysicsReady();
    const second = ensurePhysicsReady();
    expect(second).not.toBe(first);
    await second;
  });
});
