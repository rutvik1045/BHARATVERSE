# Development build guide

**Build:** `0.2.0-slice` · **Branch base:** `b83afbf` (main) · **Date:** 13 Dec 2026 · **GDD:** v2.0

## Quick start

```bash
npm install
npm run dev
```

Open the printed URL. The main menu offers:

- **Enter the river gate** — `Z1_GATE`, the town blockout from the Phase 1 gate.
- **Movement range** — `Z_TEST_RANGE`, the Phase 2 movement test scene (30° and 50° ramps, stairs, 1.2 m gap jump, camera torture corridor).

`Continue` is deliberately disabled with the reason "No save found" — save/load UI is Phase 8. There is no autosave yet.

## What is implemented

- Fixed **30 Hz** logic tick with accumulator + 5-step catch-up cap (§13.2), render uncapped.
- **Rapier kinematic character controller** with §13.4 parameters loaded from `src/content/tuning.json`.
- Walk / run / sprint / jump / fall / land state classification, 15-frame jump buffering (§9.4).
- Third-person **camera rig**: spring follow, pitch clamp −60°..55°, zoom 2.8–6.0 m, wall probe with 0.25 m radius, sprint FOV kick after 1.5 s (§13.5).
- **Slope contract**: 30° ramp climbs, 50° ramp blocks; enforced from contact normals because Rapier's own climb limit does not stop this capsule once it is on the face (see ADR-003).
- Zone data → meshes **and** colliders from one prop list, so they cannot drift.
- Asset bundling with determinate progress (`loaded / total`), per-zone bundles, shared texture cache.
- Dev overlay (`F3`): fps, frame ms, draw calls, triangles, textures, JS heap, logic tick rate, player state.
- Settings (persisted): quality preset, render scale, shadows, sensitivity, invert Y, sprint toggle, reduced motion, screen shake, subtitle flag, UI scale, master volume, overlay.

## What is deliberately absent (and why)

| Missing | Phase | Guard against pretending |
|---|---|---|
| Combat, enemies, stamina drain | 5–6 | No attack button, no enemy placeholders |
| NPCs, dialogue runtime | 3 & 6 | NPC data is authored + validated; nothing is rendered |
| Missions, tracker | 7 | Mission JSON is validated at boot; no tracker UI |
| Save/load, inventory, map | 8 | `Continue` disabled with reason; `Save game` disabled with reason |
| Audio playback | 9 | Sliders persist; no mute-looking-but-live controls |
| Touch combat layout | 11 | Joystick + jump stub only |
| Real Aarav mesh/rig | 3 | Capsule-man is labelled PLACEHOLDER in code and register |

## Testing

```bash
npm test                      # 50 tests, includes a headless Rapier simulation
npm run validate:content      # data gate (§13.8)
npm run build                 # type-check + bundle
```

The headless simulation (`src/game/physics/physics.smoke.test.ts`) builds the real test-range colliders and drives the real controller: landing, sprint speed, jump apex, buffered jump, slope contract, camera ray, and spawn sanity for all four zones.

## Content workflow

- Adding a mission = drop a JSON file in `src/content/missions/` → validated automatically, referenced ids must exist.
- Adding a zone = add to `src/content/zones.json` **and** its bundle in `src/content/manifest.json`.
- Every new asset gets a row in `docs/ASSET_LICENSES.md` in the same commit (§11.4).

## Known limitations (Phase 2)

1. Manual feel sheet and real FPS numbers are **not recorded** — this build was produced without a GPU-capable browser session. Numbers in the report are marked pending.
2. Jump apex is ≈0.59 m with `jumpVelocity = 4.6`, while §19.1 expects ≈1.05 m. Proposed fix in `docs/amendments/AMD-01-jump-height.md`.
3. Placeholder avatar is procedural (no clips, no foot IK); foot sliding is expected until Phase 3.
4. No camera shake implementation yet (setting exists, queued for Phase 5 hit feedback).
5. Bundle is ~3.2 MB JS (three + Rapier wasm inline); code-splitting is a Phase 10 task.
