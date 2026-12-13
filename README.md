# BHARATVERSE

An original Indian-inspired open-world action-adventure set in **Avaranya** — built solo, AI-assisted, to a ₹0 asset budget. This repository is the vertical slice.

> GDD: [`GAME_DESIGN_DOCUMENT.md`](./GAME_DESIGN_DOCUMENT.md) (v2.0) is the source of truth. Section IDs are stable; code comments cite them.

## Status — Phase 6 complete (of 12)

| Phase | Scope | State |
|---|---|---|
| 1 — Foundation | Vite + React + TS, R3F canvas, loader with real progress, dev overlay, content validator, tuning data | **Done** |
| 2 — Player & camera | Rapier capsule controller, locomotion state machine, camera rig with wall probe, input map, movement test range | **Done** (feel sheet needs a human pass — see report) |
| 3 — World kit & encounter | Authored modular kit, encounter blocking | Deferred — Phase 5 was pulled forward because combat is the slice's feel |
| 4 — Character art | Rigged Aarav mesh + 17-clip set | Deferred — placeholder avatar still procedural |
| 5 — Combat | Frame-data combat FSM, hit detection in active windows, i-frames, block, winded, composure, Scavenger/Initiate brains, combat arena | **Done** (automated gate green; recorded 30 fps capture still pending) |
| 6 — AI & NPCs | Full §7.4 enemy FSM, sight/hearing/group alert, 8 placed NPCs, dialogue trees + flags | **Done** (Android smoke not run — see the script in the report) |
| 7+ | Missions, UI shell, audio, mobile | Not started |

Current build: third-person blockout exploration across five zones (river gate, market, riverfront, movement test range, combat arena) with a working combat loop and a living town — eight NPCs across three zones (idle, walk, observe, bark), eight dialogue trees with flag-gated options, and enemies that patrol, see, hear, shout for allies and hold a guard. Missions are not built yet. Nothing is faked: unimplemented systems are absent from the UI, and disabled buttons state why.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server (0.0.0.0:5173) |
| `npm run build` | Type-check + production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Vitest: 136 tests (content data, movement/camera maths, combat maths, player combat FSM, enemy brains, save integrity, plus headless Rapier runs through the real test range and the real arena) |
| `npm run validate:content` | Content schema + cross-reference gate |
| `npm run gen:textures` | Regenerate the authored placeholder textures into `public/assets/tex/` |

## Controls (slice)

| Action | Binding |
|---|---|
| Move | `W A S D` / arrows / left joystick |
| Sprint (toggle) | `Shift` |
| Jump | `Space` |
| Camera | drag (mouse or right half of touch screen), wheel to zoom |
| Light attack | `LMB` (click) / `F` / touch **Attack** |
| Heavy attack | hold `LMB` ≥0.35 s and release / `H` |
| Block | hold `RMB` / keep `C` held |
| Dodge roll | `Q` / touch **Dodge** |
| Talk / interact | `E` near an NPC (prompt appears when facing them) |
| Dialogue | `E` / `Space` continue, `1–4` choose, `Esc` step away |
| Pause | `Esc` |
| Performance overlay | `F3` |

Lock-on, interact, inventory, map and mission log stay declared-but-hidden in the input map until their systems exist (§18 honesty clause).

## Repository map

```
src/
  content/            data only — tuning, zones, items, npcs, locations, missions/, dialogue/
  utils/              content validation + save schema (zod)
  store/              zustand stores: settings, ui, assets, player snapshot
  game/
    physics/          Rapier world wrapper
    player/           controller, movement maths, jump buffer, placeholder avatar
    camera/           camera maths + rig
    ai/               enemy FSM + perception maths (pure, unit-tested)
    combat/           frame-data combat FSM, director (Rapier bridge), FX, HUD store
    dialogue/         dialogue session walker, controller, UI store
    npc/              NPC brain, director, placeholder avatars, interaction prompt
    input/            input map, mutable input state, DOM listeners
    world/            zone renderer, lighting presets
    assets/           bundle loader, material library
    debug/            dev-overlay stats
  ui/                 menu, loading, HUD, pause, settings, dev overlay, touch controls
docs/
  adr/                architecture decision records
  test-reports/       phase reports (10-line format, §16)
  amendments/         proposed design changes (AMD-##)
  ASSET_LICENSES.md   asset register — every file, same commit
public/assets/tex/    authored placeholder textures (see register)
scripts/              texture generator, tooling
```

## Honesty rules this build follows

- Content is validated at boot; bad data stops the build with the exact broken row.
- Loading progress is asset-count driven, never a timer.
- Disabled controls state their reason instead of pretending to work.
- Perf numbers are only reported when measured. The Phase 2 report marks the manual feel sheet and FPS readings as **pending**, not green.
