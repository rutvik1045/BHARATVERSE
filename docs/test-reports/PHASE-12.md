# Phase 12 report — release candidate

**Date:** 2026-12-13 · **Build:** `0.12.0-rc1` (branch `arena/38d39fee-bharatverse`, base `df41089`) · **GDD:** v2.0 §17 Phase 12, §19 (full regression), §23 (success criteria)
**Author:** implementation pass (AI-assisted, per §20)

## Delivered against the task table

| Task     | Deliverable                                                                 | State                                                                                                                                                                                                                                                                                                                        |
| -------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 12.1     | Full regression: §19 all sections re-run on RC build                        | **Automated half re-run and recorded below.** Every script that can run without a GPU, a phone or a human is green. §19.3–§19.7, §19.9, §19.10 are covered by tests; §19.1–§19.2, §19.4 and §19.8 are partly code-verified and partly unrun (see the table)                                                                  |
| 12.2     | Bug triage to zero critical/high; mediums documented                        | Done for **known** defects: `docs/test-reports/BUGS.md` — 0 critical, 0 high, 6 medium (2 fixed, 1 mitigated this pass), 5 low. Two real defects were found and fixed: a damaged save reported only inside the Load panel (menu looked dead), and a stale "Phase 8 build" caption                                            |
| 12.3     | Branding pass: logo lock-up, key art set (in-game, no fakes), title/credits | **Logo done, key art not captured.** `public/assets/brand/mark.svg` + `logo.svg` are hand-authored from the palette, wired into the menu, the favicon and the credits register. The screenshot set needs a GPU browser — `npm run art:keyart` (`scripts/captureKeyArt.mjs`) drives the eight-shot list the moment one exists |
| 12.4     | README + run guide + known-issues + demo script                             | Done: `README.md`, `docs/RUN-GUIDE.md`, `docs/KNOWN-ISSUES.md`, `docs/DEMO-SCRIPT.md`, `docs/FEEDBACK-FORM.md`, `docs/DEVICE-MATRIX.md`                                                                                                                                                                                      |
| 12.5     | Demo prep: 20-minute tester script, 5-question form, telemetry-free         | Done: timed 20-minute script with failure conditions; five-question form with optional rating rows; no analytics, no network calls, no identifiers anywhere in the build                                                                                                                                                     |
| **12.G** | Gate = §23 success criteria; publish RC to 3–5 external testers             | **NOT MET.** The RC artifact exists (`share/bharatverse-0.12.0-rc1/`) and the hand-out kit is complete, but **no external person has the build**, so the criterion "one external person completes the prologue unaided" cannot be evidenced here. This is the honest blocker, not a code defect                              |

## Regression — what was actually run on the RC build

| Check              | Command                                        | Result                                                                                                                                        |
| ------------------ | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Type check         | `npx tsc -b --noEmit`                          | clean                                                                                                                                         |
| Lint               | `npm run lint`                                 | clean                                                                                                                                         |
| Unit + integration | `npx vitest run`                               | **305 tests / 40 files pass** (Phase 11: 291 / 37)                                                                                            |
| Content schema     | `npm run validate:content`                     | 10/10                                                                                                                                         |
| Credits / register | `node scripts/genCredits.mjs`                  | 13 files, 3 procedural rows, 1:1                                                                                                              |
| Icon determinism   | `node scripts/genIcons.mjs` twice, `md5sum -c` | identical bytes                                                                                                                               |
| Zone budgets       | `npm run perf:report`                          | all 5 zones inside §15.1 PC budgets                                                                                                           |
| Production build   | `npm run build`                                | index 174.1 kB (53.7 gzip) + vendor-react 304.8 (92.0) + vendor-three 721.3 (190.2) + lazy GameCanvas 2,124.3 (782.4); CSS 32.2 kB (7.8 gzip) |
| Share folder       | `node scripts/makeShare.mjs`                   | `share/bharatverse-0.12.0-rc1` 3.6 MB, maps stripped                                                                                          |
| RC artifact served | `vite preview` + curl                          | `/`, `/manifest.webmanifest`, `/sw.js`, both brand SVGs, `/assets/icons/app-192.png` → 200; index wires manifest, SVG favicon, hashed entry   |

Startup payload is **336 kB gzip**; the engine + physics chunk (782 kB gzip) still loads on scene entry, behind "Preparing scene".

## §19 regression matrix

| §     | Item                                                                                                       | Status                                                                                                                                                                                                                                   |
| ----- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19.1  | Movement, sprint/jump numbers, fall states, wall fuzz, slope contract                                      | **Partly automated**: movement maths, jump buffer and slope contract are unit/smoke-tested; "no permanent fall states over 5 min of random jumps" and the 50-attempt wall fuzz are unrun                                                 |
| 19.2  | Camera whip, lock-on framing, floor clip, reduced motion                                                   | **Partly automated**: camera maths + reduced-motion gating tested; lock-on is declared-but-hidden (§18); no capture                                                                                                                      |
| 19.3  | Combat 10-point checklist                                                                                  | **9 of 10 automated**: active-window damage, block, dodge i-frames, stamina denial, composure, windup readability data, HP clamps, death→checkpoint, XP once. "Frame-counted from capture" (item 2) is asserted in tests, not from video |
| 19.4  | AI patrol 20 min without stuck, group alert, aggro cap, retreat, refill                                    | **Automated in the small** (brain unit tests, group alert radius, aggro cap); the 20-minute patrol walkthrough needs a human/recording                                                                                                   |
| 19.5  | M1–M3 start/objective/reward, mid-mission save, failure paths, dusk window, runner hint                    | **Automated**: three scripted mission runs plus mid-mission save/load (Phase 7); unguided human run missing                                                                                                                              |
| 19.6  | Every screen's buttons, destructive confirmations, 48 px targets, no overlap, dialogue trap, live settings | **Mostly automated**: dialog/tab contracts, destructive confirms, touch-target maths and settings clamping are tested; "no overlap at 4 resolutions" and screen-by-screen button walkthrough are not                                     |
| 19.7  | 5-slot corruption script, migration, ≤256 KB                                                               | **Automated**: 5 corruption cases, checksum flip, future version, size ceiling (Phase 8 tests)                                                                                                                                           |
| 19.8  | 30-min soak, listener count, duplicate asset loads, p95 frame time, thermal note                           | **Partly automated**: listener/interval leak tests, loader cache dedupe, the soak harness + verdict rules (`0.12.4-rc5`) and zone-transition timing with per-chunk resource timings (`0.12.5-rc6`) are tested — the session itself, p95 frame time and thermal note are still unrun                                                                      |
| 19.9  | Sliders→buses, dialogue duck, crossfade, missing-file fallback                                             | **Automated numerically**; nobody has listened (§19.9's ears are missing)                                                                                                                                                                |
| 19.10 | Keyboard-only menu, 120 % UI, subtitle sizes, contrast, reduced-motion matrix                              | **Keyboard path enforced** (14 tests). **Contrast and 120 % scale measured in code** (`themeContrast.test.ts`, `themeScale.test.ts`): every text/surface pair clears AA — the primary button was at 3.55:1 and is fixed (BUG-016), HUD labels are checked against pure white (BUG-017), every `font-size` follows `--ui-scale` (BUG-018). **Subtitle sizes measured** (`subtitleLegibility.test.ts`): Large was 18.6 px at 1080p, now 20.8 px / 25 px at 120 % (BUG-019); panel stops and the high-contrast toggle are ratio-checked. Unrun: the 120 % screenshot for overlap, how the subtitles *read* over a moving scene, and any assistive-tech session |

## §23 success criteria — status

| #   | Criterion                                                                                                              | Status                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Cold launch → gameplay input ≤ 12 s                                                                                    | **Unmeasured, now instrumented.** Startup bytes are known (337 kB gzip) and each transition is timed in-app; the seconds still need a laptop |
| 2   | Five zones walkable, each budget-compliant                                                                             | **Budgets pass statically** (5–7 draw calls, 168–324 tris); walkable zones are the same data that drives colliders and rendering |
| 3   | Movement responsive, tester rating ≥ 4/5                                                                               | **Maths verified, rating missing**                                                                                               |
| 4   | Combat reliable, 20 consecutive fights without soft-lock                                                               | **9/10 items tested**; the 20-fight soak is unrun                                                                                |
| 5   | All NPCs talk, flags persist, no dialogue trap                                                                         | **Automated**; no human run                                                                                                      |
| 6   | 3/3 guided runs, 1/1 unguided M1 ≤ 15 min                                                                              | **Scripted runs pass**; unguided human run missing                                                                               |
| 7   | 5/5 save-integrity scripts, manual round trip                                                                          | **Corruption suite passes**; manual round trip unrun on hardware                                                                 |
| 8   | §15.1 minimum tier on dev laptop and Android                                                                           | **Open for the laptop (10.G)**; 11.G closed by the documented PC-first decision (2026-12-13)                                                                                                    |
| 9   | PC build testable externally: build + README + script + known issues exist, one external person completes the prologue | **Kit complete; "one external person" not started**                                                                              |
| 10  | Android ≥ 27 fps + playable, **or** documented PC-first decision                                                       | **Met by the decision half** — owner signed off PC-first on 2026-12-13 (Phase 11 decision record); the Android fps half is still unmeasured                                                             |

## What changed in the RC pass

- **`beforeunload` guard** (`src/game/save/unloadGuard.ts`, 12 tests since `0.12.3-rc4`): warns while in-game with unsaved progress, or on a fresh run after 30 s of play. This closes the long-standing "no tab-close prompt" gap as a warning, not an autosave. The follow-up branch made it count a reached checkpoint and a deleted slot, which is where it used to be silent (BUG-001).
- **Menu error surface** (`src/ui/MenuError.tsx`, 3 tests): a failed Continue now prints its reason on the menu instead of looking like a dead button.
- **Brand assets**: `mark.svg` (torana + orb) and `logo.svg` (mark + wordmark), palette-only, no external references, registered 1:1 and checked by 4 tests; menu eyebrow no longer says "Phase 8".
- **Docs**: run guide, known issues, bug triage, 20-minute demo script, feedback form, key-art capture script.
- **Version** `0.12.0-rc1`.

## Honest gaps

1. **No external tester.** The gate's core requirement is unevidenced; nothing in this repository can fake it.
2. **Key art does not exist.** `scripts/captureKeyArt.mjs` is written and documented but has never run — there is no Playwright browser and no GPU here. Any "screenshot" produced off-device would be a fake, so none was made.
3. **No hardware numbers** for fps, memory, cold-load time or thermals (inherited from Phases 10–11).
4. **Audio, feel and accessibility remain unjudged by humans.**
5. **§19.1/19.4/19.8 human-scale checks** (20-minute patrol, 20 consecutive fights, 5-minute jump fuzz) are unrun.
6. **The share folder is git-ignored** and regenerated per build; testers receive it from the owner, not from the repository.
7. **`0.12.0-rc1` is a candidate, not a release.** No tag, no release notes for players, no store assets.

## Recommendation

Hand `share/bharatverse-0.12.6-rc7/` to three testers with `docs/DEMO-SCRIPT.md` and
`docs/FEEDBACK-FORM.md`, and do one hardware sitting — `docs/HARDWARE-SESSION.md` is that sitting, step by
step: cold load, the 5 s benchmark twice, the five zone transitions, `?soak=1&minutes=30` (the run ends in
a PASS/FAIL JSON instead of an eyeball), three missions by hand, and an M1 run on Android. What comes back
is recorded by `npm run evidence:ingest`, which appends validated rows to
`docs/test-reports/DEVICE-EVIDENCE.md`. That single sitting would close 10.G, most of 2.G/5.G/7.G/8.G and
criteria 1, 3, 4, 6, 7 and 8. Until then, gate 12.G stays open and this build is an RC, not a ship.

## What a follow-up branch must not break

- The unload guard must stay wired at `App` level and keep reading live state; a snapshot at mount
  would silently stop warning.
- `MenuError` is the only menu-level error surface; do not re-hide failures in the Load panel.
- Brand SVGs stay palette-only and registered; credits are generated, never hand-edited.
- `docs/DEMO-SCRIPT.md` timings and `docs/FEEDBACK-FORM.md` questions are the comparison baseline for
  the next round of testers — version them, do not rewrite them silently.
- `npm run art:keyart` must stay a real capture; never commit composited art.
