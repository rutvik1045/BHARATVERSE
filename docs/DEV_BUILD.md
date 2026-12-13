# Development build guide

**Build:** `0.7.0-slice` · **Branch base:** `8644b4f` (main) · **Date:** 13 Dec 2026 · **GDD:** v2.0

## Quick start

```bash
npm install
npm run dev
```

Open the printed URL. The main menu offers:

- **Enter the river gate** — starts a fresh run (flags, missions, inventory, dusk and checkpoint all reset) in `Z1_GATE`, with Elder Bhuvan, Naina, Captain Viraj and the gate guard.
- **Market square** — `Z2_TOWN` with Dhanraj and Kuldeep.
- **Riverfront** — `Z3_RIVER` with Ketan and his mother.
- **Combat arena** — `Z_COMBAT_ARENA`, the Phase 5 scene: one training post (passive target) plus a 1v2 Scavenger encounter in a walled sandstone yard.
- **Movement range** — `Z_TEST_RANGE`, the Phase 2 movement test scene (30° and 50° ramps, stairs, 1.2 m gap jump, camera torture corridor).

`Continue` is deliberately disabled with the reason "No save found" — save/load UI is Phase 8. There is no autosave yet, so a reload restarts the run. Missions do survive zone changes and game-over restarts within a session.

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
- **Missions (§7.6/§7.7)** — three shipped missions with a pure runtime: start conditions (flags + time of day), ordered objectives (reach / talk / interact / interactCount / follow / travel / traverse / puzzle), optional objectives, rewards paid exactly once, and a snapshot that validates against the save schema. Mission state lives outside the scene, so it survives zone changes.
- **World interactables** — `src/content/interactables.json`: search spots, a bench that waits for dusk, shrine weight plates, a locked door, the charm pickup, and the zone roads that travel between the gate, market and wharf.
- **Objective tracker (§8.3)** — right-hand HUD column: mission title, up to three objectives with current/completed marks, collapse chevron, and a live `~N m` distance to the current target. Toggleable in Settings.
- **Mission banner + rewards panel (§8.11)** — start toast auto-dismisses; completion waits for Continue and lists XP, coins and items.
- **Checkpoints (§8.11)** — one per zone, written on mission start/complete and on first entry; game over restarts at that checkpoint instead of the zone spawn.
- **Step fix** — Rapier reports capsule-vs-ledge contacts as diagonal normals, which the slope guard read as a wall. A 0.55 m probe now distinguishes a ≤ stepHeight ledge from a real wall, so stairs, dock steps and shrine steps are walkable.
- **Feedback** — pooled sparks and floating damage numbers, camera micro-shake (respects the screen-shake and reduced-motion settings), XP → level 1–6 with a level-3 sword bonus, and a real game-over → checkpoint restart.

## What is deliberately absent (and why)

| Missing | Phase | Guard against pretending |
|---|---|---|
| Combat, enemies, stamina drain | 5–6 | No attack button, no enemy placeholders |
| NPCs, dialogue runtime | 3 & 6 | NPC data is authored + validated; nothing is rendered |
| Mission log, map markers, mini-map | 8 | Tracker shows only the current mission; pause → Missions stays disabled |
| Mission save/load | 8 | Snapshot exists and is tested; nothing is written to disk |
| Save/load, inventory, map | 8 | `Continue` disabled with reason; `Save game` disabled with reason |
| Audio playback | 9 | Sliders persist; no mute-looking-but-live controls |
| Touch combat layout | 11 | Joystick + jump stub only |
| Real Aarav mesh/rig | 3 | Capsule-man is labelled PLACEHOLDER in code and register |

## Testing

```bash
npm test                      # 166 tests, includes headless Rapier simulations
npm run validate:content      # data gate (§13.8)
npm run build                 # type-check + bundle
```

The headless simulations build the real zone colliders and drive the real controllers:

- `src/game/physics/physics.smoke.test.ts` — landing, sprint speed, jump apex, buffered jump, slope contract, camera ray, spawn sanity.
- `src/game/player/stepUp.smoke.test.ts` — 0.3 m climbs, 0.9 m refuses, 60° refuses.
- `src/game/missions/shrinePath.smoke.test.ts` — the dock → pier → shrine route is jumpable.
- `src/game/missions/missionFlow.smoke.test.ts` — all three missions start-to-finish, three times, across all three zones.

## Content workflow

- Adding a mission = drop a JSON file in `src/content/missions/` → validated automatically, referenced ids must exist.
- Adding a zone = add to `src/content/zones.json` **and** its bundle in `src/content/manifest.json`.
- Every new asset gets a row in `docs/ASSET_LICENSES.md` in the same commit (§11.4).

## Mission walkthrough (first human run)

1. Menu → **Enter the river gate**. Talk to Elder Bhuvan (`E`), pick "I will go". M1 starts and the tracker appears top-right.
2. Walk to the gate and talk to the gate guard, then Captain Viraj. The duty-post step completes when you step onto the stairs at the bottom of the gate.
3. M1 completes → banner with rewards → **Continue**. Walk north through the gate to the road prompt and travel to the market.
4. In the market, wait at the stone bench ("Wait — wait for dusk"); M2 starts. Talk to Dhanraj, then search the three alley spots (crate, brazier, sack) — the roped crate holds the ledger.
5. Return to Viraj: his tree is now the delivery tree. M2 completes (60 coins).
6. Take the wharf road south, cross the dock steps, jump the two pier gaps, land on the shrine apron (an Ashen Initiate patrols it).
7. Step on both weight plates, open the door, take the charm. Cross back and talk to Ketan — his tree is now the return tree. M3 completes.
8. Die anywhere in between and the game-over screen restarts you at the last mission checkpoint.

## Known limitations

1. Manual feel sheet and real FPS numbers are **not recorded** — this build was produced without a GPU-capable browser session. Numbers in the report are marked pending.
2. Jump apex now measures ≈1.05 m: AMD-01 Option A applied (`jumpVelocity = 6.15`); owner sign-off still pending. See `docs/amendments/AMD-01-jump-height.md`.
3. Placeholder avatar is procedural (no clips, no foot IK); foot sliding is expected until Phase 3.
4. Combat feedback is placeholder-grade: no sword trail mesh, no enemy attack animation, no audio. Hit stop, sparks, damage numbers and micro-shake are real.
5. Enemy blocking is a deterministic every-4th defensive read, not a roll — see the PHASE-06 report.
6. NPCs and enemies have no navmesh: they path straight and slide around props. Only the walled arena has patrol waypoints.
7. Barks are text-only toasts; there is no voice or portrait art yet.
8. Dialogue freezes the world. Flags reset on reload (no save system until Phase 8).
9. Android smoke test (Phase 6.4) has not been run — the checklist lives in `docs/test-reports/PHASE-06.md`.
10. Missions do not persist across a reload; a menu restart resets the run.
11. M3 activates off `m1_complete` (shipped data) and runs alongside M2; the tracker prefers the main line.
12. The shrine door latches each plate on contact; both plates cannot be stood on at once.
13. The mission log screen, map markers and mini-map are Phase 8.
14. Bundle is ~3.2 MB JS (three + Rapier wasm inline); code-splitting is a Phase 10 task.
