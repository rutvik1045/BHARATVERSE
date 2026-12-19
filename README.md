# BHARATVERSE

An original Indian-inspired open-world action-adventure set in **Avaranya** — built solo, AI-assisted, to a ₹0 asset budget. This repository is the vertical slice.

> GDD: [`GAME_DESIGN_DOCUMENT.md`](./GAME_DESIGN_DOCUMENT.md) (v2.0) is the source of truth. Section IDs are stable; code comments cite them.

## Status — release candidate `0.12.9-rc10` (phase 12 of 12), external testers pending

| Phase | Scope | State |
|---|---|---|
| 1 — Foundation | Vite + React + TS, R3F canvas, loader with real progress, dev overlay, content validator, tuning data | **Done** |
| 2 — Player & camera | Rapier capsule controller, locomotion state machine, camera rig with wall probe, input map, movement test range | **Done** (feel sheet needs a human pass — see report) |
| 3 — World kit & encounter | Authored modular kit, encounter blocking | Deferred — Phase 5 was pulled forward because combat is the slice's feel |
| 4 — Character art | Rigged Aarav mesh + 17-clip set | Deferred — placeholder avatar still procedural |
| 5 — Combat | Frame-data combat FSM, hit detection in active windows, i-frames, block, winded, composure, Scavenger/Initiate brains, combat arena | **Done** (automated gate green; recorded 30 fps capture still pending) |
| 6 — AI & NPCs | Full §7.4 enemy FSM, sight/hearing/group alert, 8 placed NPCs, dialogue trees + flags | **Done** (Android smoke not run — see the script in the report) |
| 7 — Missions | Mission runtime, M1–M3 content, world interactables, tracker, completion panel, checkpoints | **Done** (gate proven by 3 scripted headless runs; no human guided run yet) |
| 8 — UI shell & save | Main menu with 3D dusk backdrop, pause menu, missions/inventory/map/settings screens, minimap, credits, one-slot save/load with checksummed documents | **Done** (no human UI pass yet) |
| 9 — Audio & polish | Synthesised audio engine (buses, ducking, footsteps, combat cues, ambience beds, layered music), generated credits, post-FX grade + Aether pulse, accessibility pass | **Done** (no listening test — see report) |
| 10 — PC tuning | Quality presets that move real knobs, 5 s Auto benchmark, per-material instancing (draw calls = materials), physics/bundle split, heap soak tracker, shareable build | **Done** in code and data; **no fps/GPU reading has been taken** — see report |
| 11 — Android / handheld | Touch layout to spec with a floating stick and mirrored option, low tier + DPR 1.5 / render-scale 0.7 caps by device, 700 MB memory ceiling in the overlay, installable PWA (manifest, generated icons, offline shell) | **Implemented, not device-verified** — no phone, no browser, no GPU here. Gate 11.G closed on the owner's 2026-12-13 **PC-first** sign-off, Android flagged beta (decision record in the Phase-11 report) |
| 12 — Release candidate | Full §19 regression re-run, bug triage (0 critical / 0 high), brand mark + lock-up, run guide, known issues, 20-minute demo script, 5-question feedback form, RC build folder | **Candidate built; gate open** — no external tester has the build, and key art needs a GPU to capture. See `docs/test-reports/PHASE-12.md` |
| 12+ — Verification sweep | Headless soaks that needed no human: 5-min movement fuzz, 50 wall attempts, 20 consecutive fights, 20-min NPC soak per zone, dialogue trap test, startup byte budget | **Done** — `docs/test-reports/VERIFICATION-SWEEP.md`; hardware and human gaps unchanged |
| 12+++ — Soak harness | `?soak=1&minutes=30` records a real session, judges §19.8 (duration, ≤15% heap growth, a real collection, median fps) and downloads a PASS/FAIL JSON; verdict rules unit-tested; zone transitions timed in-app (loading → first frame) and shipped in a diagnostics JSON; build identity centralised so the menu can neither drift nor crash in dev; every modal now takes and traps keyboard focus | **Harness done** — no browser here, so the 30 minutes are still a human's to run |
| 12++ — Content & save fixes | The market got a walker (BUG-012); the tab-close guard now counts checkpoints and a deleted slot, proven end-to-end (BUG-001) | **Done** — `0.12.3-rc4`, 324 tests / 44 files |
| 12+++ — Keyboard reach | Every modal takes focus on open, traps Tab, hands it to a nested dialog and returns it on close, so the menu run §19.10 asks for works without a mouse | **Done** — `0.12.7-rc8`, 389 tests / 54 files |
| 12+++++ — Subtitle legibility | §19.10's "Large readable at 1080p" is now a pixel number: Large was 18.6 px and is 20.8 px (25 px at 120 %), with line-height, line length, panel contrast and the high-contrast toggle all asserted (BUG-019) | **Done** — `0.12.9-rc10`, 407 tests / 57 files |
| 12++++ — Contrast & 120 % scale | A test reads `theme.css` and holds every text/surface pair to WCAG AA (the primary button failed at 3.55:1 — BUG-016), HUD labels get their own scrim so a bright sky cannot wash them out (BUG-017), and every font size must follow `--ui-scale` (BUG-018) | **Done** — `0.12.8-rc9`, 399 tests / 56 files |

Current build: third-person blockout exploration across five zones (river gate, market, riverfront, movement test range, combat arena) with a working combat loop, a living town, a playable three-mission storyline and a complete UI shell — main menu over a live dusk backdrop, pause → missions/inventory/map/settings, a minimap, one-slot save/load that survives a reload, and synthesized sound that reacts to the world: footsteps by surface, weapon and hit cues, zone ambience, layered music and combat tension with dialogue ducking. Eight NPCs across three zones idle, walk, observe and bark — four of them (Naina at the gate, Kuldeep in the market, Ketan and his mother at the river) walk real patrol loops; twelve dialogue trees carry flag-gated options and mission givers change what they say as flags land. Enemies patrol, see, hear, shout for allies and hold a guard. Missions run start-to-finish: M1 *The Sealed Letter* at the gate, M2 *Secrets of the Market* at dusk, M3 *The Sunken Charm* across the broken pier, with an objective tracker, rewards paid exactly once, checkpoints and a game-over restart. Nothing is faked: unimplemented systems are absent from the UI, and disabled buttons state why.

## Try it

- **Play:** `docs/RUN-GUIDE.md` (serve `share/bharatverse-0.12.9-rc10/`, or `npm run dev`)
- **Known issues:** `docs/KNOWN-ISSUES.md` · **Tester script:** `docs/DEMO-SCRIPT.md` · **Feedback:** `docs/FEEDBACK-FORM.md`
- **What is verified vs. not:** `docs/test-reports/` — one honest report per phase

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
| `npm run gen:credits` | Parse the asset register, check it 1:1 against `public/assets/`, regenerate `src/content/generated/credits.json` |
| `npm test` | Vitest: 407 tests across 57 files (content data, movement/camera maths, combat maths, player combat FSM, enemy brains, mission runtime + flow, save schema + save layer, audio mix/planner/session, asset-register credits, accessibility rules, UI kit, plus headless Rapier runs through the real zones, the real arena and the shrine route) |
| `npm run validate:content` | Content schema + cross-reference gate |
| `npm run gen:textures` | Regenerate the authored placeholder textures into `public/assets/tex/` |

## Performance

```bash
npm run perf:report   # per-zone draw calls / triangles / lights vs the §15.1 budget; exits 1 on a breach
npm run budget:startup # gzip of everything index.html loads before the menu; 334.8 kB vs a 360 kB ceiling
npm run build:share   # production build + share/bharatverse-<version>/ with RUN.txt
npm run gen:icons     # regenerate the three PWA/app icons from the palette
```

- **Presets** (Settings → Display): *Low / Medium / High / Auto*. A preset sets render scale, shadows and
  shadow-map size, anti-aliasing, post FX, fog density, visible point lights, FX pool caps and texture
  anisotropy — see the table in `docs/test-reports/PHASE-10.md`.
- **Auto** measures 5 s of frame time in the live canvas (400 ms warm-up discarded, p95 and median used),
  then shows the numbers and asks before applying anything.
- **Instancing**: every zone batches its props into one `InstancedMesh` per material, so a zone view is
  ~6 draw calls instead of ~20.
- **Loading**: the menu ships 333 kB gzip of JS; the engine + physics chunk (783 kB gzip) is fetched when
  the scene mounts, behind a "Preparing scene" state. Physics init is lazy and memoised.
- **Soak**: open the game with `?soak=1`; the `F3` overlay then shows heap growth per minute, sample count
  and a flat/unproven verdict.
- **Handheld**: detected from the UA or a coarse pointer with touch, the game starts on the *low* preset,
  caps DPR at 1.5 and render scale at 0.7 (desktop: DPR 2, scale up to 1.0), and reports memory against a
  700 MB ceiling (PC: 1.6 GB) — §15.1. `npm run gen:icons` regenerates the app icons from the palette.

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
| Talk / interact | `E` on the prompt: NPCs, doors, search spots, benches, the charm, and travel roads between zones |
| Dialogue | `E` / `Space` continue, `1–4` choose, `Esc` step away |
| Pause | `Esc` |
| Missions | `J` (or pause → Missions) |
| Inventory | `Tab` (or pause → Inventory) |
| Map | `M` (or pause → Map) |
| Performance overlay | `F3` |
| Sound | starts on your first click or key press (browser policy); master/music/SFX/ambience/UI sliders in Settings → Audio |
| Touch | left stick (floating — it lands under your thumb anywhere in its quadrant), Attack / Jump / Dodge / Block bottom-right, Talk only when something is in reach, pause above the stick; **mirrored** option in Settings → Controls |

Lock-on stays declared-but-hidden in the input map until the lock-on system exists (§18 honesty clause). Inventory, map and missions are live screens; save/load is real and checksummed. Remapping, equipping gear, dropping items and selling are post-slice — the screens say so rather than offering dead buttons.

## Repository map

```
src/
  content/            data only — tuning, zones, items, npcs, locations, interactables, missions/, dialogue/
  utils/              content validation + save schema (zod)
  game/save/          playtime clock, slot storage, capture/apply, rules, mission rebuild
  store/              zustand stores: settings, ui, assets, player snapshot, save, flags, inventory, missions
  game/
    physics/          Rapier world wrapper + lazy init gate (ready.ts)
    player/           controller, movement maths, jump buffer, placeholder avatar
    camera/           camera maths + rig
    ai/               enemy FSM + perception maths (pure, unit-tested)
    combat/           frame-data combat FSM, director (Rapier bridge), FX, HUD store
    dialogue/         dialogue session walker, controller, UI store
    npc/              NPC brain, director, placeholder avatars, interaction prompt
    missions/         pure runtime + global session + scene director + tracker feeds
    interaction/      ranked prompt ladder (§7.9) shared by missions and NPCs
    input/            input map, mutable input state, DOM listeners
    world/            zone renderer, instancing, lighting presets, Aether glow pass
    perf/             quality profiles, frame benchmark, soak tracker, device rules, memory budget
    audio/            cue recipes, mix maths, planner, Web Audio synth, session glue
    assets/           bundle loader, material library
    debug/            dev-overlay stats
  ui/                 menu (+3D backdrop), loading, HUD + minimap, pause, missions, inventory, map, save, settings, kit/ (dialog, tabs), dev overlay, touch controls (touch/ = layout maths + hook)
docs/
  adr/                architecture decision records
  test-reports/       phase reports (10-line format, §16)
  amendments/         proposed design changes (AMD-##)
  ASSET_LICENSES.md   asset register — every file, same commit
public/assets/tex/    authored placeholder textures (see register)
public/assets/icons/  generated app icons (PWA wrapper, see register)
public/manifest.webmanifest, public/sw.js
                      installable app shell — manifest + cache policy (hash-only caching)
scripts/              texture/icon generators, perf budget + share tooling
public/assets/brand/ hand-authored mark + wordmark lock-up (SVG, palette-only)
docs/RUN-GUIDE.md, KNOWN-ISSUES.md, DEMO-SCRIPT.md, FEEDBACK-FORM.md
                      release-candidate hand-out kit
docs/DEVICE-MATRIX.md device test plan and expected numbers (results: not run)
docs/test-reports/    one report per phase, including what is *not* verified
```

## Honesty rules this build follows

- Content is validated at boot; bad data stops the build with the exact broken row.
- Loading progress is asset-count driven, never a timer.
- Disabled controls state their reason instead of pretending to work.
- Perf numbers are only reported when measured. The Phase 2 report marks the manual feel sheet and FPS readings as **pending**, not green.
- The Phase 7 mission gate is proven by scripted headless runs, not by a human playtest, and the report says so.
- The Phase 8 UI has been type-checked, linted, built and unit-tested in jsdom, but **no human has clicked through it** — the report marks layout, contrast and keyboard feel as pending.
- Saving is blocked in dialogue and near a hostile within 20 m, with the reason shown; a tampered save is refused rather than half-loaded.
- There are **no audio files**: every sound is synthesised from code, and the asset register says so. Credits are generated from that register and fail the build if a row and a file disagree.
- Nobody has listened to the mix. The Phase 9 report verifies ducking and cue wiring mathematically and in tests, and states plainly that no human ear was available.
- Performance is reported the same way: the Phase 10 report gives draw calls, triangle counts and bundle sizes computed from the content files and the build output, and states plainly that no frame rate was measured — there is no GPU in the build environment.
- **No phone has run this build.** The Phase 11 report marks fps, memory and a touch-only mission run as unmeasured, and the device matrix keeps every result cell empty rather than guessing.
- **No external tester has played it.** The RC gate is open for exactly that reason, and the key-art set is missing rather than mocked up — screenshots must come from the real build (`npm run art:keyart`).
