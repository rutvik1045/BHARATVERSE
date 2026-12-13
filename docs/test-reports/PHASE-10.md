# Phase 10 report — PC tuning & performance

**Date:** 2026-12-13 · **Build:** `0.10.0-slice` (branch `arena/ba3f2173-bharatverse`, base `3e3d591`) · **GDD:** v2.0 §17 Phase 10, §15.1–§15.3, §19.8
**Author:** implementation pass (AI-assisted, per §20)

## Delivered against the task table

| Task     | Deliverable                                                                      | State                                                                                                                                                                                                                                                                                      |
| -------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 10.1     | Profile all zones; fix top 10 costs (draw calls, materials, overdraw)            | Done **statically**: every zone's props are now batched into one `InstancedMesh` per material, so draw calls equal material count (5–7) instead of prop count (14–27). Entry payload split so the menu stops paying for Rapier. Numbers below are computed, not read from a GPU — see gaps |
| 10.2     | Quality presets change the real §15.1 knobs; Auto benchmark path                 | Done — one `QUALITY_PROFILES` table drives render scale, shadows, shadow map size, AA, post FX, fog, point lights, FX caps, anisotropy; a 5 s in-canvas benchmark proposes a tier and only applies it after the player confirms                                                            |
| 10.3     | 30-min soak: heap flat-ish, no listener growth, no texture re-load (tests §19.8) | Partial — the _tracker_ (heap ring buffer, stability verdict, `?soak=1` overlay line) and the **listener/interval leak tests** exist and pass; a 30-minute wall-clock soak has not been run (no browser with a GPU in this environment)                                                    |
| 10.4     | Shareable web build folder + run instructions                                    | Done — `npm run build:share` writes `share/bharatverse-0.10.0-slice/` (3.6 MB, source maps stripped) with `RUN.txt` and `manifest.json`                                                                                                                                                    |
| **10.G** | Gate: §15.1 PC minimum tier on the actual dev laptop; soak report attached       | **Not met as written.** Every _data_ claim is verified (budgets, instancing, preset wiring, leak tests); no fps, draw-call counter or heap curve has been read on real hardware, so the "on the actual dev laptop" half of the gate stays open and this report says so                     |

## Gate evidence — what was actually run

| Check                                       | Result                                                                                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `npx tsc -b --noEmit`                       | clean                                                                                                                                     |
| `npm run lint` (eslint 8, `.eslintrc.json`) | clean                                                                                                                                     |
| `npx vitest run`                            | **248 tests / 30 files pass** (Phase 9 baseline: 224 / 27)                                                                                |
| `npm run validate:content`                  | 10/10 pass                                                                                                                                |
| `npm run perf:report`                       | all 5 zones within the static budget, exit 0                                                                                              |
| `npm run build`                             | success — entry 165 kB (51 kB gzip) + `vendor-react` 305 kB (92 kB gzip) + `vendor-three` 721 kB (190 kB gzip), CSS 31.3 kB (7.6 kB gzip) |
| Game chunk (on demand)                      | `GameCanvas` 2,125 kB (783 kB gzip) — contains Rapier; **not** loaded by the menu                                                         |
| `npm run build:share`                       | `share/bharatverse-0.10.0-slice` 3.6 MB after map stripping (was 9.5 MB with maps)                                                        |
| Dev server                                  | `/`, `/src/App.tsx`, `/src/game/GameCanvas.tsx`, `/src/game/physics/ready.ts` all 200; `App.tsx` serves exactly one `lazy(`               |
| `?soak=1`                                   | wired: 10 s heap sampling, overlay line "`+x MB/min · n samples · flat/unproven`"                                                         |

## Static budget (`npm run perf:report`)

Read from `src/content/zones.json` + the asset manifest; the script exits 1 on a breach.

| Zone             | Props | Draw calls (= materials) | Triangles | Lights |
| ---------------- | ----- | ------------------------ | --------- | ------ |
| `Z1_GATE`        | 27    | 6                        | 324       | 1      |
| `Z2_TOWN`        | 17    | 7                        | 204       | 1      |
| `Z3_RIVER`       | 19    | 7                        | 228       | 1      |
| `Z_COMBAT_ARENA` | 14    | 5                        | 168       | 1      |
| `Z_TEST_RANGE`   | 25    | 6                        | 300       | 1      |

Budgets (§15.1 PC): ≤150 draw calls, ≤800 k triangles, ≤120 materials, ≤3 point lights.
Every zone clears the draw-call budget by ~20×, so props were never the bottleneck; the
measured bottleneck was **startup payload**, which is where the work went.

## The ten costs and what was done

| #   | Cost                                                                  | Fix                                                                                                                        |
| --- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | One draw call per prop (14–27/zone)                                   | `InstancedMesh` per material; `instancing.ts` groups props once, `matrixFor` composes translate/scale/YXZ rotation         |
| 2   | Material duplication across props                                     | Grouping by material key, so unique materials == draw calls                                                                |
| 3   | Rapier (~760 kB gzip) in the entry chunk, blocking the menu           | Physics moved out of `main.tsx`; `physics/ready.ts` memoises `RAPIER.init()`, the canvas (itself `React.lazy`) gates on it |
| 4   | One 3.3 MB JS bundle                                                  | Function-form `manualChunks`: `vendor-three`, `vendor-react`, lazy game chunk                                              |
| 5   | `devicePixelRatio` uncapped → 3× render on hi-dpi laptops             | DPR capped, multiplied by the profile's render scale                                                                       |
| 6   | Shadows and shadow-map size independent of tier                       | Profile owns `shadowMapSize` (512/1024/2048) and shadows require both the setting and the profile                          |
| 7   | Fog and point lights fixed cost                                       | Fog density × profile (`0.7/1.0/1.25`), lights sliced to `maxPointLights` (0/2/3)                                          |
| 8   | FX pools sized for the desktop case                                   | `fxCaps()` scales spark/number caps (12/10 → 6/5, floor 2)                                                                 |
| 9   | Anisotropy fixed at max                                               | `profile.anisotropy` 2/4/8                                                                                                 |
| 10  | Share build shipped 5.9 MB of source maps and had no run instructions | `makeShare.mjs` strips maps, writes `RUN.txt` + `manifest.json`; `share/` is git-ignored                                   |

## Quality profiles (§15.1)

|              | low | medium | high |
| ------------ | --- | ------ | ---- |
| renderScale  | 0.6 | 0.9    | 1.0  |
| shadows      | off | low    | high |
| shadow map   | 512 | 1024   | 2048 |
| antialias    | off | on     | on   |
| post FX      | off | on     | on   |
| fog ×        | 0.7 | 1.0    | 1.25 |
| point lights | 0   | 2      | 3    |
| FX scale     | 0.5 | 1.0    | 1.0  |
| anisotropy   | 2   | 4      | 8    |

`Auto` is not a fourth profile: it resolves through the stored benchmark tier
(`settings.autoTier`, default `medium`) and adopts a new tier only on confirmation.

## Benchmark policy (Auto)

- 5 s window, first 400 ms discarded as warm-up; samples ≤0, ≥1000 ms or NaN are rejected.
- `high` requires median ≥55 fps **and** p95 ≤20 ms; `medium` ≥30 fps and p95 ≤34 ms; else `low`.
- Fewer than 30 usable frames → `low`, and the dialog says the sample was too small.
- Below 28 fps median is reported as `belowFloor` — the game says it is under the minimum tier instead of quietly calling it "low".
- Results are immutable once the run finishes; the dialog applies the preset only on **Apply preset**.

## Bundle before / after

|                        | Phase 9  | Phase 10                              |
| ---------------------- | -------- | ------------------------------------- |
| Menu/startup JS (gzip) | 1,114 kB | **333 kB** (−70 %)                    |
| Game entry adds        | —        | 783 kB, fetched when the scene mounts |
| CSS (gzip)             | 7.5 kB   | 7.6 kB                                |
| Share folder           | n/a      | 3.6 MB                                |

## Verified properties (tests, not hardware)

| Property                                                                                                        | Evidence                                                                           |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Props group into one instance list per material; YXZ matrix composition                                         | 3 instancing assertions                                                            |
| Every shipped zone clears the PC budget                                                                         | table-driven test + `perf:report` exit code                                        |
| Presets only touch the knobs they own, stay inside clamps, resolve `auto`                                       | 5 quality tests                                                                    |
| Benchmark rejects warm-up/outliers, refuses tiny samples, is immutable when done                                | 5 benchmark tests                                                                  |
| Soak tracker: stable only after 300 s with ≤2 MB/min growth; ring buffer bounded; non-monotonic samples ignored | 3 soak tests                                                                       |
| FX caps scale with tier and never fall below 2                                                                  | 1 test                                                                             |
| Physics init is memoised and retryable                                                                          | 2 tests (`physics/ready.test.ts`)                                                  |
| DOM listeners and intervals are removed on unmount (audio controller)                                           | 3 jsdom tests                                                                      |
| No new per-frame allocation in the instancing path                                                              | matrices built once per zone in `useMemo`; per-frame work is `useFrame` pulse only |

## Honest gaps

1. **No GPU, no frame counter.** This environment has no browser with a GPU, so _fps, draw
   calls read from the overlay, texture memory and the heap curve are all unmeasured_. The
   numbers above come from the content files and the bundle output. The §15.1 PC gate
   ("on the actual dev laptop") is therefore **open**, not passed.
2. **The 30-minute soak was not run.** The tracker, the sampling hook and the leak tests are
   real; the wall-clock graph is not. `?soak=1` exists so a human can produce it in one sitting.
3. **The benchmark has never run on real hardware.** Its maths is tested against synthetic frame
   arrays; whether a 5 s window on a mid laptop lands on the same tier twice in a row is unknown.
4. **Texture memory is not measured.** 8 authored PNGs at 512² are small, but nothing asserts a
   budget in MB.
5. **Startup still ships 190 kB gzip of `three`** because the menu backdrop is a real 3D scene.
   A 2D menu would remove it; that trade was made deliberately (the dusk shot is part of the pitch).
6. **No CI.** `npm run perf:report` is a script; nothing runs it on push.
7. **Overdraw was not profiled.** Instancing fixed call count, not fill rate; the fog/vignette pass
   and the Aether pulse are cheap by inspection, not by measurement.
8. **Zone transitions were not re-timed** after the chunk split; the first entry now also fetches
   the game chunk (783 kB gzip) behind a "Preparing scene" state.
9. **Share folder is git-ignored**, so it is regenerated per build and never stale-but-present —
   but it also is not downloadable from the repository.
10. **Presets are not verified visually.** Switching low/high changes what the code reads; nobody
    has looked at whether low looks acceptable.

## Feel sheet (human, performance-specific)

**Not signed.** Judge these first:

1. From a cold click to a playable character — does the "Preparing scene" state read as loading, or as a stall?
2. Switch low → high in the gate zone: is the difference visible, and does low still look intentional?
3. Run the 5 s benchmark twice in a row: does it suggest the same tier both times?
4. Play for ten minutes with `?soak=1`: does the heap line stay flat?
5. Does the menu still feel instant on a phone hotspot?

## What Phase 11 must not break

- `QUALITY_PROFILES` is the only place tier→knob numbers live; a second table is a bug.
- `fxCaps()` is the single source for pool sizes; spawn guards and the overlay both read it.
- `ensurePhysicsReady()` is the only physics init; do not `await RAPIER.init()` in `main.tsx` again
  or the menu pays for the wasm.
- Rapier must stay out of `manualChunks` overrides, or the split silently regresses.
- The benchmark must never apply a preset without confirmation (§8.9 "auto must be honest").
- `perf:report` must stay runnable without a browser — it is the only budget gate that works here.
