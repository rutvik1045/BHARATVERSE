# Development build guide

**Build:** `0.6.0-slice` · **Branch base:** `ed51b2a` (main) · **Date:** 13 Dec 2026 · **GDD:** v2.0

## Quick start

```bash
npm install
npm run dev
```

Open the printed URL. The main menu offers:

- **Enter the river gate** — `Z1_GATE`, now with four NPCs: Elder Bhuvan, Naina, Captain Viraj and the gate guard.

- **Enter the river gate** — `Z1_GATE`, the town blockout from the Phase 1 gate.
- **Market square** — `Z2_TOWN` with Dhanraj and Kuldeep.
- **Riverfront** — `Z3_RIVER` with Ketan and his mother.
- **Combat arena** — `Z_COMBAT_ARENA`, the Phase 5 scene: one training post (passive target) plus a 1v2 Scavenger encounter in a walled sandstone yard.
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
- **Enemy AI (§7.4)** — 14-state FSM: patrol → suspicious → investigate → chase → combat stance → windup/active/recovery → block → retreat → search → return to patrol, plus stagger and death. Sight is a 100° cone × 14 m with a raycast line-of-sight check; hearing is a 8 m sprint / 12 m combat / 4 m interaction noise bus; a shout wakes allies within 15 m; at most 4 enemies commit at once, the rest circle at 3 m.
- **NPCs (§7.5)** — 8 registered NPCs placed from data across three zones; idle breathing + look-around, three waypoint walkers, observe within 5 m, barks for nearby combat and for being swung at. Non-combatants: they block movement but cannot be hurt.
- **Dialogue (§8.7)** — data trees with paging at 110 characters, flag-gated options, typewriter at 40 chars/s, `E` to continue, `1–4` to choose, `Esc` to step away; flags live in `useFlagStore` (persistence is Phase 8).
- **Combat (§7.3)** — frame-data FSM (`idle / attacking / dodging / blocking / hurt / dead`) at 30 Hz: light 6/4/12 → 5/4/13 → 7/5/16, heavy 14/5/20, sprint attack 8/5/18; 15-frame input buffer; hit stop 3 f (light) / 5 f (heavy); damage applies only inside active windows with hit-ID dedupe.
- **Defence** — dodge 3 f windup + 10 f invulnerable (frames 3–12) + 8 f recovery, 3.2 m travel; second dodge inside 45 f costs +20%; block −12 stamina/s and −8 per blocked hit, guard break at zero stamina.
- **Vitals** — health 100, stamina 100; stamina denial sets **winded** and locks attacks until stamina is back to 25; health regen 5/s after 4 s, stamina 22/s after 0.7 s.
- **Enemies (§7.4 base)** — Scavenger (60 hp, 20 f windup, 8/15 damage) and Ashen Initiate archetypes with chase / windup / active / recovery / stagger / retreat states, a 4-attacker aggro cap with 3 m orbit, composure (+40% stagger resistance after 3 staggers in 4 s), and a passive training post.
- **Feedback** — pooled sparks and floating damage numbers, camera micro-shake (respects the screen-shake and reduced-motion settings), XP → level 1–6 with a level-3 sword bonus, and a real game-over → checkpoint restart.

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
2. Jump apex now measures ≈1.05 m: AMD-01 Option A applied (`jumpVelocity = 6.15`); owner sign-off still pending. See `docs/amendments/AMD-01-jump-height.md`.
3. Placeholder avatar is procedural (no clips, no foot IK); foot sliding is expected until Phase 3.
4. Combat feedback is placeholder-grade: no sword trail mesh, no enemy attack animation, no audio. Hit stop, sparks, damage numbers and micro-shake are real.
5. Enemy blocking is a deterministic every-4th defensive read, not a roll — see the PHASE-06 report.
6. NPCs and enemies have no navmesh: they path straight and slide around props. Only the walled arena has patrol waypoints.
7. Barks are text-only toasts; there is no voice or portrait art yet.
8. Dialogue freezes the world. Flags reset on reload (no save system until Phase 8).
9. Android smoke test (Phase 6.4) has not been run — the checklist lives in `docs/test-reports/PHASE-06.md`.
5. Bundle is ~3.2 MB JS (three + Rapier wasm inline); code-splitting is a Phase 10 task.
