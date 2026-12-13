# Phase 8 report — UI shell & save/load

**Date:** 2026-12-13 · **Build:** `0.8.0-slice` (branch `arena/888a1b2c-bharatverse`, base `9c87e6a`) · **GDD:** v2.0 §17 Phase 8
**Author:** implementation pass (AI-assisted, per §20)

## Delivered against the task table

| Task | Deliverable | State |
|---|---|---|
| 8.1 | Design tokens + component kit: buttons, panels, `Dialog`, `Tabs`, chips, toasts already shipped | Done — `src/ui/kit/Dialog.tsx`, `src/ui/kit/Tabs.tsx`, ~700 lines of new tokens/components in `theme.css` |
| 8.2 | Main menu over a 3D backdrop, loading screen, credits, platform exit handling | Done — dusk `ZoneView` backdrop with a 0.6 m camera drift, honest Continue/Load state, Credits screen, no fake Exit (explained in the menu) |
| 8.3 | Pause, missions, inventory, map screens with real data; minimap | Done — all five screens plus a 10 Hz minimap; one panel router (`useUiStore.panel` + `GamePanels`) |
| 8.4 | Settings tabs + persistence + apply-live semantics (§8.9) | Done — six tabs, every control wired to a live setter; new fields (sensitivity Y, block toggle, text speed, contrast, HUD, camera assist, AA) actually applied |
| 8.5 | Save/load UI + confirmations; fresh-eyes playtest #1 | Save/load UI **done** and tested; playtest **not run** — see the gate section |
| **8.G** | Gate: §19.5 UI checklist on 1920×1080, 1366×768, 915×412, safe areas, throttled loading | **NOT PASSED — no browser in this environment.** See "Gate evidence" |

## Gate evidence — what was actually run, and what was not

The gate requires a human or browser run at three resolutions. This environment has no browser,
no GPU and no device, so the gate **cannot be claimed**. What ran instead:

| Check | Result |
|---|---|
| `npx tsc -b --noEmit` | clean |
| `npx eslint src` | clean |
| `npx vitest run` | **185 tests / 23 files pass** (was 166/21 at Phase 7 end) |
| `npm run validate:content` | 10/10 pass |
| `npm run build` | success — 747 modules, JS 3,286 kB (1,106 kB gzip), CSS 28.7 kB (7.2 kB gzip) |
| Dev server module fetch | `/`, `/src/main.tsx`, every new screen and save module return 200 |
| Save round-trip | 13 new tests with injected storage: write/read, tampered, malformed, quota failure, capture/apply, settings clamp, mission rebuild, §8.4 gate |
| Dialog / tabs | 6 new jsdom tests: cancel default focus, Esc, Tab trap, arrow/Home/End, roving tabindex |

What is **not** verified: actual pixel layout at 1920×1080 / 1366×768 / 915×412, safe-area insets on a
notched device, contrast ratios measured on screen, pointer hit targets, throttled-network loading,
and anything about how the menu looks while the WebGL backdrop runs. Breakpoints exist in CSS
(`980px`, `720px`, reduced-motion fallback) but a breakpoint is not a screenshot.

## Save document — what is stored

`SaveV1` (schema-versioned, FNV-1a checksum over every field):

`saveVersion, createdAt, checksum, playtimeSec, chapter, zone, timeOfDay, player{pos, rotY, hp,
hpMax, stamina, level, xp, xpToNext, coins}, inventory[{id, qty}], missions{completed, active,
objectives}, locationsDiscovered, flags, settings, checkpoint{id, respawnPos}, warnings`

- Key `bharatverse.save.slot1`; one slot, contract ready for more.
- Load failures are typed: `invalid-json`, `schema`, `damaged` (checksum), `future-version`,
  `too-large`; the UI prints the reason and never half-applies a document.
- A save whose `zone` is not in shipped content is refused (`saveZoneExists`).
- Playtime advances on the fixed 30 Hz tick, so pausing does not inflate it.
- Settings are copied into the save and clamped on apply (a hand-edited `sensitivity: 99` becomes 3.0).
- `applySave` stages a pending restore; `GameScene` consumes it only when the zone matches, then
  restores position, yaw, HP/HP-max, stamina, level/XP and the play clock.

Save rules (§8.4): blocked while a dialogue is open, or while an alive, in- combat enemy is within
20 m. Both branches are tested against the real dialogue controller and a stubbed director.

## Screens as shipped

| Screen | Real data it shows | What it refuses to fake |
|---|---|---|
| Main menu | Save state/date in Continue, zone count, build SHA (injected from `git rev-parse`), binding list | Exit (web cannot close itself), disabled Continue explains why |
| Missions | Runtime mission/objective state, giver, location, rewards, optional XP, Track | Abandoning; locked missions show "Not started", not a fake progress bar |
| Inventory | Owned items, quantities, category, rarity, description, stats, coins | Equip/use/drop are disabled with the post-slice reason; character pane is a labelled schematic |
| Map | Zone props as a schematic, discovered POIs, secret POIs hidden until found, tracked target, player arrow, zoom/pan | Illustrated map, cross-zone stitched map (art phase) |
| Minimap | 10 Hz compass ring, discovered POIs within 42 m, tracked target | Full map art; it is a schematic by design |
| Settings | Six §8.9 tabs, every control live | Remapping, difficulty, colour-blind filters (named as pending, not shown as controls) |
| Save | Slot metadata, gate reason, overwrite/load confirmations | Autosave, multiple slots, cloud |
| Credits | Engine, art register, authorship note | Third-party art/audio that does not exist |
| Dialog (`kit/`) | One confirmation component used by new game, overwrite, load, delete, quit | — |

## Bugs and inconsistencies found while building this phase

1. **Stale build labels.** The HUD said "Phase 7 slice build"; the pause footer and menu still
   carried Phase 2/7 notes. Both replaced with the real version from `package.json` intent and a
   build hash injected at build time.
2. **`SaveV1` had no zone or time of day.** Loading could restore stats but not *where* or *when*.
   Both fields added and covered by the checksum (and by `saveSchema.test.ts`).
3. **Mission descriptions did not exist.** §8.5 asks for 3–4 lines of pitch; the mission JSON only
   had `designNote`, which is designer-facing. `description` added to the schema, required, and
   written for M1–M3.
4. **Input map still hid inventory/map/missions.** The bindings were declared `implemented: false`
   from Phase 1. Now implemented, with panel routing; Tab is prevented from stealing focus.
5. **Esc did not unwind the panel stack.** It toggled `paused`, so Esc from Settings resumed the
   game behind an open panel. `closePanel()` now pops sub-screen → pause → gameplay.
6. **Settings that persisted but did nothing.** `sensitivityY`, `blockToggle`, `typewriterSpeed`,
   `subtitleSize`, `highContrast`, `showHud`, `antialias` and `cameraAssist` existed in the store
   and save but had no consumer. All eight are wired now (input config, dialogue, App root class,
   canvas AA, camera idle re-centre).
7. **`hpMax` was restored from the live director, not the save.** Fixed by carrying `hpMax` in the
   pending restore.
8. **Menu backdrop would render flat colours.** Zone materials are built before the texture bundle
   loads. The menu now warms `bundle_core` and remounts the zone group when it finishes; a failed
   load leaves the flat palette, which is a valid fallback.
9. **`getTexture` returns `null` before load**, so nothing crashes before the bundle — confirmed by
   reading the material factory rather than assuming.

## Specification evidence

| § | Requirement | Evidence |
|---|---|---|
| §8.2 | Menu: Continue/New/Load/Settings/Credits, 3D backdrop, version + hash, no fake exit | `MenuScreen.tsx`, `MenuBackdrop.tsx`; Continue disabled without a save; overwrite confirm via `Dialog` |
| §8.4 | Pause stack, sub-screens, resume state, save gate reason | `PauseMenu.tsx`, `useUiStore.panel`, `saveRules.ts`; tested gate branches |
| §8.5 | Missions: main/side/completed tabs, objective states, rewards, track | `MissionsScreen.tsx`; tracker prefers `trackedMissionId` (`missionDirector.ts:215`) |
| §8.6 | Inventory: category tabs, grid + badges, detail, coins, reason for disabled actions | `InventoryScreen.tsx` |
| §8.8 | Map: fog, POIs, secrets hidden, zoom/pan, minimap | `MapScreen.tsx`, `MiniMap.tsx`; flag `location:<id>` gates discovery |
| §8.9 | Settings tabs, persistence, apply-live | `SettingsPanel.tsx` + consumer wiring listed above |
| §8.12 | One confirmation dialog, cancel-focused, Esc, focus trap | `Dialog.tsx`, 4 jsdom tests |
| §12.1 | Versioned save, checksum, validation, migration hook | `saveSchema.ts`, `saveLayer.test.ts` (13 tests) |
| §18 | No dead buttons, disabled states explain | Every disabled control in the new screens carries a `title` reason |

## Measurements (headless)

| Check | Result |
|---|---|
| Type-check | clean |
| ESLint | clean |
| Tests | 185 pass / 23 files (19 new: 13 node save + 6 jsdom UI) |
| Content validation | 10 pass |
| Production build | 747 modules; JS 3,286 kB / 1,106 kB gzip; CSS 28.7 kB |
| Save document size (typical run) | < 8 kB JSON, far under the 512 kB guard |
| New source | ~2.4 k insertions across 32 modified + 12 new files |

## Honest gaps

1. **Gate 8.G is not passed.** No browser, no screenshots, no three-resolution check, no safe-area
   test, no throttled-network loading test. The next person to open the build should run the
   checklist in `docs/DEV_BUILD.md` and file BUG-### rows.
2. **No fresh-eyes playtest.** Task 8.5 asks for one external tester or a documented failure to
   find one. This environment has no people; the failure is documented here rather than glossed.
3. **Character preview is a silhouette.** §8.6 asks for an animated idle in the inventory. No rig
   exists (Phase 3/4 deferred), so the pane is a labelled schematic.
4. **Map is a paint-over.** It is legible and data-true, but it is not the illustrated map art.
5. **No audio.** The five audio sliders persist and are honest about feeding buses that do not
   exist yet (Phase 9).
6. **No autosave / no quit prompt on tab close.** Reload without saving loses the run.
7. **Save load is single-zone-safe, not mid-combat-safe.** Position is restored, but any enemy
   encounter state is rebuilt at spawn; that is intentional for the slice, and saving is blocked
   near hostiles.
8. **`Continue` after a load that fails leaves the player on the menu**, with the reason printed in
   the Load panel. There is no toast on the menu for a silent failure triggered by Continue.
9. **Panel screens freeze the world** (paused frameloop), so opening the map is not live-updating.
10. **Android/iOS smoke still not run**, unchanged from Phase 6.

## Feel sheet (human)

**Not signed.** Judge these first:

1. Does the dusk backdrop read as a place, or as a screensaver behind the logo?
2. Is the Continue sub-label (slot date) the information you want, or do you want playtime/zone?
3. Missions: is the description text useful at a glance, or too long above the objectives?
4. Inventory: does the three-column layout survive at 1366×768 without scrolling the detail pane?
5. Map: is the schematic legible without the world's textures, and is fog obvious enough to read as fog?
6. Does Esc unwinding one level at a time feel right, or do you expect Esc to leave everything?

## What Phase 9 must not break

- `src/game/save/*` owns persistence; the UI store must not start writing localStorage.
- `SaveV1` changes require a migration entry and a checksum test update in the same commit.
- The panel stack (`useUiStore.panel`) is the only routing surface; add screens to `GamePanels`.
- `saveBlockReason()` is the single gate; do not add a second save condition in a component.
- Settings must stay clamped in `clampSettings`; UI-level validation duplicates are a bug.
- `Dialog` and `Tabs` are the only confirmation/tab implementations (§21).
