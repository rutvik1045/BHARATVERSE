# ADR-001 — Web stack as the slice runtime

- **Status:** Accepted
- **Date:** 13 Dec 2026
- **Phase:** 1
- **GDD refs:** §13.1, §13.10, §15.1, R2

## Context

The project has a ₹0 budget, one developer, a PC-first target, and an Android goal. A native engine (Unreal/Unity) brings licensing and storage cost; a bespoke C++ engine brings months of foundation work with no gameplay. The GDD already commits to a browser-based build with a later WebView wrapper, and to measurable performance budgets instead of engine-brand promises.

## Decision

Use **React 18 + Vite + TypeScript** as the app shell, **three.js via React Three Fiber** for rendering, **Rapier (`@dimforge/rapier3d-compat`)** for physics, and **Zustand** for persistent state.

Rules that make the stack hold up:

1. **No gameplay logic in React components.** Components render store state and forward intent; the 30 Hz loop and controller live outside React (`src/game/**`).
2. **Two sources of truth, explicitly bridged.** Rapier owns transient positions; Zustand owns persistent state (HP, inventory, missions). `PlayerBridge` copies a snapshot at 2 Hz (§13.1).
3. **Rapier initialises once at boot** (`main.tsx`), before React mounts, so game modules are synchronous.
4. **StrictMode is off.** Its double-invoked effects would build and dispose a second physics world. Documented here so it is a decision, not a mystery.

## Consequences

- + Free, portable, fast iteration; the entire game is inspectable text.
- + WebView packaging for Android remains viable (§13.10) without rewriting.
- − JS/GC and draw-call ceilings are tighter than native; §15.1 budgets are hard.
- − Rapier's WASM is inlined into the bundle (~1 MB gzip). Acceptable now; revisit at Phase 10 (dynamic import or compressed streaming).
- − WebGL context loss must be handled before RC (tracked for Phase 10/12).

## Alternatives rejected

- **Unity / Unreal / Godot:** licence or storage cost, export size, and no browser-first iteration at this budget.
- **Bespoke WebGL engine:** reinvents renderer, input, and asset pipeline; the slice would never reach Phase 5.
- **Rapier replaced by custom capsule sweep:** loses 30 minutes of setup, gains weeks of edge cases (slopes, steps, CCD).
