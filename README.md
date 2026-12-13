# BHARATVERSE

An original Indian-inspired open-world action-adventure set in **Avaranya** — built solo, AI-assisted, to a ₹0 asset budget. This repository is the vertical slice.

> GDD: [`GAME_DESIGN_DOCUMENT.md`](./GAME_DESIGN_DOCUMENT.md) (v2.0) is the source of truth. Section IDs are stable; code comments cite them.

## Status — Phase 2 complete (of 12)

| Phase | Scope | State |
|---|---|---|
| 1 — Foundation | Vite + React + TS, R3F canvas, loader with real progress, dev overlay, content validator, tuning data | **Done** |
| 2 — Player & camera | Rapier capsule controller, locomotion state machine, camera rig with wall probe, input map, movement test range | **Done** (feel sheet needs a human pass — see report) |
| 3+ | Character art, world kit, combat, AI, missions, UI shell, audio, mobile | Not started |

Current build: third-person blockout exploration across four zones (river gate, market, riverfront, movement test range) with no combat, NPCs or missions yet. Nothing is faked: unimplemented systems are absent from the UI, and disabled buttons state why.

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
| `npm test` | Vitest: 50 tests (content data, movement maths, camera maths, save integrity, and a headless Rapier run through the real test range) |
| `npm run validate:content` | Content schema + cross-reference gate |
| `npm run gen:textures` | Regenerate the authored placeholder textures into `public/assets/tex/` |

## Controls (slice)

| Action | Binding |
|---|---|
| Move | `W A S D` / arrows / left joystick |
| Sprint (toggle) | `Shift` |
| Jump | `Space` |
| Camera | drag (mouse or right half of touch screen), wheel to zoom |
| Pause | `Esc` |
| Performance overlay | `F3` |

Combat verbs are declared in the input map (§9.1) but are not bound to UI until their systems exist.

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
