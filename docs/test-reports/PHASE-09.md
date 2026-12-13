# Phase 9 report — audio & polish

**Date:** 2026-12-13 · **Build:** `0.9.0-slice` (branch `arena/888a1b2c-bharatverse`, base `3e3d591`) · **GDD:** v2.0 §17 Phase 9, §11
**Author:** implementation pass (AI-assisted, per §20)

## Delivered against the task table

| Task | Deliverable | State |
|---|---|---|
| 9.1 | Audio system: buses, ducking, zone ambience crossfade, settings wiring | Done — 5 buses, §11.3 curve, dialogue/combat ducking, 3 beds with 2 s crossfade, suspend on tab hide, first-gesture unlock |
| 9.2 | Load the §11.2 slice content set, all registered (§11.4) | Done **as synthesis**: all cues, beds and music exist as code recipes; register carries three PROCEDURAL rows; no audio files, so no file rows were needed |
| 9.3 | Music layers + combat stinger transitions | Done — menu / dawn / town / tension layers, 1.5 s in and 3 s out, combat chosen by live hostiles within 30 m |
| 9.4 | Visual polish: vignette/tints per time, Aether glow pass, VFX pool caps | Done — CSS grade (`day`/`dusk`), Aether emissive breath (one material), caps exported (`12` sparks / `10` numbers) and surfaced in the dev overlay |
| 9.5 | Accessibility pass: all 6 commitments from §2.3 verified | Done as far as CI can — see the table below |
| **9.G** | Gate: credits ↔ register 1:1, ducking verified in dialogue, reduced motion kills shakes/slides | **2 of 3 automated, 1 partial.** Credits 1:1 is a failing test; ducking is verified numerically and in the graph; "kills shakes/slides" is verified in code + CSS assertions but not by eye |

## Gate evidence — what was actually run

| Check | Result |
|---|---|
| `npx tsc -b --noEmit` | clean |
| `npx eslint src` | clean |
| `npx vitest run` | **224 tests / 27 files pass** (was 185/23) |
| `npm run validate:content` | 10/10 pass |
| `npm run gen:credits` | "8 files registered, 3 procedural rows, 1:1 check passed" |
| `npm run build` | success — JS 3,310 kB (1,114 kB gzip), CSS 30.6 kB (7.5 kB gzip) |
| Dev server module fetch | audio modules, settings, credits JSON all 200 |

**Credits gate (passed).** `scripts/genCredits.mjs` parses the register and exits non-zero if a file
has no row or a row has no file; `assetRegister.test.ts` re-derives the same table independently and
asserts the generated `credits.json` covers every row and points only at existing files. The Credits
screen renders that JSON, so it cannot drift from the register by hand.

**Ducking gate (verified numerically, not audibly).** `planAudio` chooses `dialogue` over `combat`
when both are true; `AudioRuntime` applies `busTargets(..., 'dialogue')` to the graph, and tests read
the backend's recorded gains: the music bus lands at ×0.501 of its unducked value (−6 dB) while SFX
and ambience are untouched, then returns when dialogue closes. What is **not** verified: that the
duck is audible under a real conversation, because there is no audio device here.

**Reduced-motion gate (verified in code + CSS, not by eye).** `reducedMotion` disables camera shake
(existing), the Aether breath (new), the menu's 3D backdrop (CSS), and panel slide/scale animations
(new CSS + `.app.is-reduced-motion`). `accessibility.test.ts` asserts the class and the
`animation: none` rules exist in `theme.css`. Nobody has watched a panel open with the setting on.

## The ₹0 audio decision

The GDD asks for CC0 field recordings and a small ensemble. The budget and the environment's network
policy both rule out downloading sample packs, and shipping untraceable audio would violate §11.4.
So Phase 9 ships **runtime synthesis**:

- 22 cue recipes (`audioCues.ts`) — swings, hits, block, dodge, hurt, deaths, footsteps, UI set,
  pickup, level-up, mission accept/tick/complete.
- 3 ambience beds — filtered brown noise with slow LFO movement; river, market, shrine.
- 4 music layers — drone plus a pentatonic pluck scheduler; tension adds a pulse and tritone.
- No files, therefore nothing to license, and the register says exactly that in three PROCEDURAL rows.

This is honest but it is **not** the GDD's palette. It is a placeholder that behaves correctly; it
does not carry the "restraint carries the emotion" brief. That gap is listed below.

## What is verified about the audio

| Property | Evidence |
|---|---|
| Mix curve `dB = −60 + s²×60`, silence at 0, 0 dB at 1 | 5 assertions |
| Ducking: music −6 dB in dialogue, ambience −3 dB in combat, others untouched | maths + recorded backend gains |
| Cue budget: every cue ≤ −6 dBFS base, UI ≤ −18 dB, jitter ≤ 15 %, duration ≤ 2 s | loop over all 22 recipes |
| Footsteps: stride 0.8 / 1.05 / 1.35 m, cadence scales with speed, splash instead of step in water | planner tests over 30 Hz ticks |
| Beds/music change once per change, not per tick | backend set-counters |
| Surface lookup: topmost prop under the feet, overhead props ignored, stone fallback | geometry tests |
| Unsupported browser: stays silent with a stated reason | session test |
| Tab hidden → suspend; menu tick 10 Hz; game tick driven by the 30 Hz loop | code + session tests |
| FX caps exported and enforced on spawn | `FX_CAPS` + spawn guards |
| Register ↔ files ↔ credits 1:1 | 6 tests + the generator's exit code |

## Specification evidence

| § | Requirement | Evidence |
|---|---|---|
| §11.1–§11.2 | Categories, counts, behaviours (cadence by surface/speed, jitter, stinger fades) | `audioCues.ts`, `audioPlan.ts`, 19 tests |
| §11.3 | Mix plan, ducking amounts, perceptual slider curve | `mixerMath.ts` + 4 tests; graph gains asserted |
| §11.4 | Every file registered, credits generated from the register | `genCredits.mjs`, `credits.json`, Credits screen, 6 tests |
| §8.9 | Audio tab reflects the real engine, sliders persist and apply live | SettingsPanel Audio tab, mixer-sync test |
| §2.3 | Six accessibility commitments | `accessibility.test.ts` (9 assertions on defaults, clamps and CSS) |
| §9.4 | Reduced motion kills shakes/slides/pulses | camera gate, Aether gate, CSS rules, test |
| §15.3 | FX pool caps | `FX_CAPS`, spawn guards, overlay readout |
| §18 | No fake controls: silent browser states it, no files claim to exist | `audioStore.status`, register rows, Credits |

## Measurements (headless)

| Check | Result |
|---|---|
| Tests | 224 / 27 files (39 new: 19 audio + 5 session + 6 register + 9 accessibility) |
| Build | JS 3,310 kB (1,114 kB gzip); CSS 30.6 kB |
| Audio assets | 0 files; 22 cue recipes, 3 beds, 4 music layers |
| Runtime allocation | cue graphs are one-shot nodes; music/ambience are long-lived; no per-frame allocation added |
| Register | 8 texture files + 3 procedural rows, 0 attribution obligations |

## Honest gaps

1. **No listening test.** No audio device, no speakers, no human. Timbre, balance, loop seams and
   whether the tension cue actually feels tense are all unverified. This is the biggest gap of the
   phase and the report says so rather than calling the mix "tuned".
2. **The palette is synthesised, not the GDD's ensemble.** No plucked strings, flute, field
   recordings or murmur files exist. It is a coherent placeholder, not the brief.
3. **The credits gate has no CI.** The repo has no workflow runner; `npm test` and
   `npm run gen:credits` must be run locally (or by the agent) before merging.
4. **Post FX is a CSS grade plus one material pulse.** There is no bloom, no DOF, no tone curve
   beyond `ACESFilmicToneMapping`, and no per-checkpoint grade beyond day/dusk.
5. **Music is four short loops with a scheduler**, not composed cues with intro/outro transitions.
   Combat uses layer crossfade only.
6. **Voices/murmurs are absent** (honest: dialogue is text, subtitle setting is about text size).
7. **Mobile audio untested.** iOS requires a user gesture *and* may suspend on route change; the
   unlock path is written for it but has never run on a device.
8. **Footsteps use a 4 Hz surface sample**, so a step taken in the first quarter-second after
   crossing from stone to dirt can use the previous surface.
9. **No master limiter.** Overlapping combat cues can sum above 0 dBFS in the master bus; a
   compressor/limiter is post-slice.
10. **Accessibility "verified" means checked in code and tests**, not tested with assistive tech or
    users.

## Feel sheet (human, audio-specific)

**Not signed.** Judge these first:

1. Are the footsteps too clicky, or do they read as weight?
2. Does the tension layer arrive too early (30 m) for how the arenas read?
3. Is the market bed distinguishable from the river bed without looking?
4. Is −6 dB enough to duck music under dialogue, or does it still fight the text?
5. Do UI hover sounds feel responsive or nagging at 10–20 interactions per minute?
6. Does the menu backdrop + bed make the first ten seconds feel like a place?

## What Phase 10 must not break

- `audioPlan` stays pure; audibility decisions belong there, not in the backend.
- The backend interface is the only place Web Audio is touched; keep the silent backend working.
- `busTargets` is the single mapping from settings to gains; a second mapping is a bug.
- The register is the single source of credits; never hand-edit `credits.json`.
- `FX_CAPS` values are referenced by both spawn guards and the overlay.
- Reduced-motion routes through the App root class **and** the media query; keep both.
