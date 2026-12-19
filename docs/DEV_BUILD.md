# Development build guide

**Build:** `0.12.9-rc10` · **Branch base:** `5da006d` (main) · **Date:** 13 Dec 2026 · **GDD:** v2.0

## Quick start

```bash
npm install
npm run dev
```

### Performance commands

```bash
npm run perf:report        # per-zone budgets from content data; non-zero exit on breach
npm run budget:startup     # startup payload in kB gzip vs budget (needs a build first)
npm run build              # production build (dist/)
npm run build:share        # build + share/bharatverse-<version>/ (RUN.txt, manifest, no maps)
npm run gen:icons          # regenerate the three app icons from the palette (§10.6)
npm run art:keyart         # capture the in-game key-art set (needs Playwright + a GPU; not run here)
```

Verification sweep: `docs/test-reports/VERIFICATION-SWEEP.md` (the §19 soaks that run headlessly).
Hardware session: `docs/HARDWARE-SESSION.md` (the ordered sitting that closes the remaining gates), and
`npm run evidence:ingest -- <report.json> [--write]` to turn returned diagnostics/soak JSON into rows in
`docs/test-reports/DEVICE-EVIDENCE.md`.

Tester hand-out for this build: `docs/RUN-GUIDE.md`, `docs/KNOWN-ISSUES.md`,
`docs/DEMO-SCRIPT.md`, `docs/FEEDBACK-FORM.md`. Bug triage lives in
`docs/test-reports/BUGS.md`.

In `npm run dev` the footer reads `v0.0.0-dev · build dev`. That is expected: Vite 5 does not
substitute `define` values for modules it serves in dev, so `src/utils/buildInfo.ts` falls back to
readable dev values instead of throwing (BUG-014). Release builds print the real version and SHA.

The `F3` overlay also shows **zone load** (last, median, count, and whether any load passed the 3 s
§13.6 target) and offers **Download diagnostics (JSON)**: build identity, device, quality tier, every
timed transition with its bundle/scene split, resource timings for the hashed chunks, and the last
benchmark — plus the soak verdict when one exists. BUG-004 sat open for want of that number; the app
now records it itself.

Soak harness: open `?soak=1&minutes=30`, play normally, and leave the tab alone. The `F3` overlay
shows elapsed/target minutes and the live growth rate; when the target is reached the sampler stops,
judges the session against §19.8 (duration, ≤15% heap growth, at least one real collection, median fps)
and offers **Download soak report (JSON)** in the overlay. `finishSoak()` also runs on unmount, so a
session you cut short still produces an honest `incomplete` report. `?minutes=5` is the smoke-test
version of the same thing. The rules live in `src/game/perf/soakVerdict.ts` and are unit-tested; the
30 minutes themselves still need a browser and a person. Settings → Display holds the Low/Medium/High/Auto presets and
the "Run 5 s benchmark" button; Auto never applies a tier without the confirmation dialog.

## Install it as an app (handheld)

`npm run build` emits `manifest.webmanifest`, `sw.js` and three icons. Serve `dist/` over HTTPS
(or `localhost`) and Chrome offers *Install app*; the installed app opens fullscreen, landscape,
and keeps working offline after the first load because the hashed JS/CSS chunks are cached while
navigations stay network-first. The service worker is registered in production builds only.

Handhelds are detected from the user agent or a coarse pointer with touch. They start on the *low*
preset with DPR capped at 1.5 and render scale at 0.7; the display tab says so and the render-scale
slider stops at 0.7. Settings → Controls has the mirrored (left-handed) touch layout. See
`docs/DEVICE-MATRIX.md` for what still has to be measured on real hardware — every result there is
currently empty on purpose.

The menu bundles React, the shell and `three` (336 kB gzip). Rapier and the scene load as a
separate chunk when the game screen mounts — first entry shows "Preparing scene" while it
arrives. Do not `await RAPIER.init()` in `main.tsx`; physics init belongs to
`src/game/physics/ready.ts`. See `docs/test-reports/PHASE-10.md`.

Open the printed URL. The main menu sits over a slow 3D dusk shot of the river gate and offers:

- **Continue** — enabled only when slot 1 holds a save; loads position, HP/level, flags, inventory, missions, settings and playtime, then enters the saved zone.
- **New game** — starts a fresh run (flags, missions, inventory, time of day, checkpoint all reset) in `Z1_GATE`. With a save present it first asks for confirmation, because starting over replaces slot 1 on the next save.
- **Load** — slot 1 metadata (state, last saved, playtime), load and delete with a confirmation.
- **Settings** — the same six-tab panel used in game, over the menu backdrop.
- **Credits** — engine, asset-register and authorship note.
- **Dev zones** (bottom-right, intentionally low-contrast): market, riverfront, combat arena, movement range. These load a zone directly without touching the save.

There is no autosave (§12.4 keeps saves manual), but closing the tab with unsaved progress raises the browser's own prompt. The guard counts checkpoints and treats a run whose slot was deleted as unsaved; it reads the live stores, so it never acts on a snapshot taken at mount. Quitting to the menu with unsaved progress asks for confirmation; the pause screen states whether slot 1 is stale. Saving is blocked while a dialogue is open or a hostile is within 20 m, and the save screen prints that reason instead of disabling a button with no explanation.

## What is implemented

- Fixed **30 Hz** logic tick with accumulator + 5-step catch-up cap (§13.2), render uncapped.
- **Rapier kinematic character controller** with §13.4 parameters loaded from `src/content/tuning.json`.
- Walk / run / sprint / jump / fall / land state classification, 15-frame jump buffering (§9.4).
- Third-person **camera rig**: spring follow, pitch clamp −60°..55°, zoom 2.8–6.0 m, wall probe with 0.25 m radius, sprint FOV kick after 1.5 s (§13.5).
- **Slope contract**: 30° ramp climbs, 50° ramp blocks; enforced from contact normals because Rapier's own climb limit does not stop this capsule once it is on the face (see ADR-003).
- Zone data → meshes **and** colliders from one prop list, so they cannot drift.
- Asset bundling with determinate progress (`loaded / total`), per-zone bundles, shared texture cache.
- Dev overlay (`F3`): fps, frame ms, draw calls, triangles, textures, JS heap, logic tick rate, player state.
- **Audio (§11, §9.1–§9.3)** — five buses (master/music/SFX/ambience/UI) with the §11.3 perceptual curve, dialogue ducking (music −6 dB), combat ducking (ambience −3 dB), suspend on tab hide, and unlock on the first gesture. Footsteps follow real speed and the surface under the feet (stone/dirt/wood/water) with three-variant jitter; combat emits swing, hit, block, dodge, hurt, death and level-up cues from the real combat events. Three ambience beds (river, market, shrine) cross-fade per zone; four music layers (menu, dawn, town, tension) cross-fade 1.5 s in / 3 s out and react to combat. There are **no audio files** — everything is synthesised by `src/game/audio/synthBackend.ts`, and the register records that as PROCEDURAL.
- **Credits from the register (§11.4, §9.G)** — `npm run gen:credits` parses `docs/ASSET_LICENSES.md`, fails unless files ↔ rows are 1:1, and writes `src/content/generated/credits.json`; the Credits screen renders that document (and the build fails the test if it drifts).
- **Post FX (§9.4)** — time-of-day grade/vignette overlay, Aether glow breath on one material, FX pool caps (12 sparks / 10 numbers) exported and visible in the overlay.
- **Accessibility (§2.3, §9.5)** — reduced motion now also kills panel slide/scale animations and the Aether breath; 48 px minimum touch targets on coarse pointers; high-contrast class; independent volumes; hold-vs-toggle for sprint and block; subtitle size and UI scale.
- **UI shell (§8.2–§8.12)** — main menu (3D dusk backdrop, real build hash in the footer), pause menu (Resume / Missions / Inventory / Map / Settings / Save / Main menu), missions screen (Main / Side / Completed tabs, real objective states, rewards, location, Track), inventory (category tabs, grid, detail sheet, coins), map (schematic paint-over from zone props, fog on undiscovered POIs, secrets hidden, zoom/pan/centre), save screen, settings (Controls / Audio / Display / Gameplay / Accessibility / Advanced), credits, and a 10 Hz minimap.
- **Save/load (§12.1)** — one slot (`bharatverse.save.slot1`), FNV-1a checksum on every field including zone and time of day, schema validation with typed failure reasons (`invalid-json`, `schema`, `damaged`, `future-version`, `too-large`), playtime advanced by the fixed logic tick, and a pending-restore bridge so the scene can adopt a loaded run. Loading refuses a save whose zone is not in the shipped content.
- **Settings (persisted)** — quality preset, render scale, shadows, sensitivity X/Y, invert Y, sprint and block toggle, reduced motion, screen shake, subtitles + size, text speed, UI scale, high contrast, HUD and tracker visibility, camera assist, anti-aliasing, five audio sliders, assist mode, overlay. Every value is clamped on write and copied into the save.
- **Enemy AI (§7.4)** — 14-state FSM: patrol → suspicious → investigate → chase → combat stance → windup/active/recovery → block → retreat → search → return to patrol, plus stagger and death. Sight is a 100° cone × 14 m with a raycast line-of-sight check; hearing is a 8 m sprint / 12 m combat / 4 m interaction noise bus; a shout wakes allies within 15 m; at most 4 enemies commit at once, the rest circle at 3 m.
- **NPCs (§7.5)** — 8 registered NPCs placed from data across three zones; idle breathing + look-around, three waypoint walkers, observe within 5 m, barks for nearby combat and for being swung at. Non-combatants: they block movement but cannot be hurt.
- **Dialogue (§8.7)** — data trees with paging at 110 characters, flag-gated options, typewriter at 40 chars/s (or instant), `E` to continue, `1–4` to choose, `Esc` to step away; subtitle size changes the dialogue type size. Flags live in `useFlagStore` and are saved.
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
| Sampled instruments, voice, murmurs | post-slice | All audio is synthesised; the register lists three PROCEDURAL rows instead of files |
| Touch combat layout | 11 | Joystick + jump stub only; no fake buttons |
| Real Aarav mesh/rig | 3 | Capsule-man is labelled PLACEHOLDER in code and register; the inventory character pane is a schematic silhouette and says so |
| Equipping, dropping, selling | post-slice | Inventory shows real items and the action buttons are disabled with the reason |
| Remapping, difficulty, colour-blind filters | post-slice | Settings lists only live controls and names these as pending subsystems |
| Lock-on | post-slice | Declared in the input map with `implemented: false`; not shown in the controls list |
| Autosave, multiple slots, cloud | post-slice | One slot; the save contract is versioned and migration-ready |
| Illustrated map, zone-stitched world map | art phase | Map screen is a schematic paint-over from the same prop data and is labelled as such |
| Bloom/DOF/real post-processing | 10+ | Post FX is a CSS grade plus a material pulse; the settings checkbox names exactly that |
| Colour-blind filters | post-slice | Named as pending in Settings → Accessibility; no fake filter buttons |
| Voice acting | out of scope | Dialogue is text; no "murmur" audio is faked |
| Mission log abandon/sell flows | post-slice | Missions screen reviews and tracks; it never offers abandoning |

## Testing

```bash
npm test                      # 224 tests across 27 files, includes headless Rapier simulations and jsdom UI tests
npm run gen:credits           # asset register ↔ files 1:1, then regenerate credits
npm run validate:content      # data gate (§13.8)
npm run build                 # type-check + bundle
```

The headless simulations build the real zone colliders and drive the real controllers:

- `src/game/physics/physics.smoke.test.ts` — landing, sprint speed, jump apex, buffered jump, slope contract, camera ray, spawn sanity.
- `src/game/player/stepUp.smoke.test.ts` — 0.3 m climbs, 0.9 m refuses, 60° refuses.
- `src/game/missions/shrinePath.smoke.test.ts` — the dock → pier → shrine route is jumpable.
- `src/game/missions/missionFlow.smoke.test.ts` — all three missions start-to-finish, three times, across all three zones.
- `src/game/save/saveLayer.test.ts` — slot round-trip, tampered/oversized/malformed saves, capture/apply, settings clamping, mission snapshot rebuild, and the §8.4 save gate (13 tests, fake storage).
- `src/ui/kit/kit.test.tsx` — dialog focus/Esc/Tab trap and tab arrow/Home/End semantics in jsdom (6 tests). React tests need a `// @vitest-environment jsdom` docblock; the default environment stays `node` for physics.
- `src/game/audio/audio.test.ts` — mix curve, ducking maths, cue budget, planner (footsteps, beds, music, pickups, banners), runtime→backend ordering, surface lookup (19 tests).
- `src/game/audio/audioSession.test.ts` — unsupported-browser path, store publishing, cue counting, mixer sync (5 tests).
- `src/utils/assetRegister.test.ts` — register ↔ files 1:1 and generated credits coverage (6 tests).
- `src/utils/accessibility.test.ts` — §2.3 defaults, clamps and the CSS rules that implement motion/touch commitments (9 tests).

## Phase 8 manual check (still awaiting a human)

1. Menu: Continue disabled on a fresh profile; New game enters the gate; Esc pauses.
2. Pause → Missions: M1 shows its description and objective; Track moves the HUD tracker.
3. Pause → Inventory: quest items from M1 appear with quantity badges; disabled action buttons show their reason on hover.
4. Pause → Map: gate POIs appear; walking into a new place reveals it after reopening the map; zoom and drag work.
5. Complete M1, save, reload the page, Continue → position, HP, inventory, mission state and playtime survive.
6. Open a dialogue, pause, Save game → blocked with the conversation reason.
7. Keyboard-only pass: Tab strip arrows, Esc closes one level (sub-screen → pause → game), dialog default focus on Cancel.

## Phase 9 manual check (not yet run by a human)

1. First click unlocks sound; the menu bed and menu music start, and Settings → Audio flips to `running`.
2. Walk, run, sprint: cadence changes and footsteps differ on stone, the olive road and the dock planks.
3. Enter the market and the river: the bed cross-fades and the town dawn cue changes; start a fight and tension fades in over ~1.5 s and out over ~3 s.
4. Talk to an NPC: music drops ~6 dB for the length of the conversation and returns after.
5. Hit, block, dodge, take a hit: each has a distinct cue; kills add a low thud.
6. Toggle Reduced motion: panel slides stop, the Aether breath stops, screen shake stops.
7. `npm run gen:credits`, then open Credits: 8 textures + 3 procedural audio rows, attribution "none".

## Audio troubleshooting

- **Silence at the menu:** browsers only allow audio after a gesture. Click once; the Settings → Audio tab shows `idle → running`.
- **`unsupported`:** the browser has no Web Audio (or it is blocked by policy). The game stays silent and says so; there is nothing to download.
- **`suspended`:** the tab lost focus. Return to the tab and it resumes.
- **No sound from a specific event:** press `F3`; the overlay shows `audio: running · N cues · bed/music`, so you can tell a missing cue from a broken engine.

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
