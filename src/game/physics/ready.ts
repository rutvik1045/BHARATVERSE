// Lazily initialised Rapier (§15.1 cold load, §17 10.1 bundle size).
//
// `@dimforge/rapier3d-compat` inlines its wasm and weighs ~760 kB gzip, so it
// must not sit in the entry chunk. This module is imported only by the game
// canvas (itself a dynamic import), which keeps physics out of the menu payload.
// Init is idempotent and memoised: the first caller waits, everyone else reuses
// the same promise, and the returned promise never rejects twice.
import RAPIER from '@dimforge/rapier3d-compat';

let pending: Promise<void> | null = null;

export function ensurePhysicsReady(): Promise<void> {
  if (!pending) {
    pending = RAPIER.init().catch((error: unknown) => {
      // Allow a later retry: a transient wasm fetch failure should not brick
      // the session until reload.
      pending = null;
      throw error;
    });
  }
  return pending;
}

/** Test hook — drops the memoised init so suites can control ordering. */
export function resetPhysicsReady(): void {
  pending = null;
}
