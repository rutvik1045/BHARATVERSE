# Verification sweep — closing the automated half of §19

**Date:** 2026-12-13 · **Build:** `0.12.1-rc2` (branch `arena/a78b3e5d-bharatverse`, base `a71eb04`) · **GDD:** §19.1, §19.3, §19.4, §19.6, §23.1, §23.4
**Follows:** `docs/test-reports/PHASE-12.md` (RC) and `docs/test-reports/BUGS.md` (triage)

The Phase-12 report marked a list of §19 items as "unrun because they need a human or a device". Several of
those did not need either — they needed a headless simulation. This sweep runs them. Nothing here closes the
**hardware** or **human** gaps; those are re-stated at the bottom so the scoreboard cannot drift.

## What is now automated

| §           | Item                                                                    | How it is run now                                                                                                                               | Result                                                                                                                                                             |
| ----------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 19.1        | "5 minutes of random jumps incl. off ledges, no permanent fall states"  | `src/game/player/movementFuzz.smoke.test.ts` — 9,000 fixed ticks (5 min) of deterministic random movement, sprint changes and jumps (seed 1337) | **Pass.** 674+ jumps, longest airborne streak well under the 10 s failure bar, never leaves the test range, y never leaves the world                               |
| 19.1        | Ledge/drop recovery                                                     | same file — a 20 m teleport drop                                                                                                                | **Pass.** Grounded within 5 s, finishes on the floor                                                                                                               |
| 19.1        | "50 wall pass-through attempts"                                         | same file — 50 sprints into walls/pillars at off-axis angles, capsule radius honoured                                                           | **Pass.** 0 attempts ended inside geometry                                                                                                                         |
| 19.3 / 23.4 | "20 consecutive fights without a single soft-lock or state-stuck enemy" | `src/game/combat/fightSoak.smoke.test.ts` — 20 fresh arena builds, a scavenger killed each time, player FSM forced back to idle                 | **Pass.** 20/20 kills, `killCount === 20`, every enemy in a legal FSM state, player returns to `idle` after every fight, no fight hit the tick budget              |
| 19.3        | Being hit while blocking stays finite                                   | same file — 6 s of a scavenger attacking a blocking player                                                                                      | **Pass.** HP finite, no NaN, no unrecoverable state                                                                                                                |
| 19.4        | "Patrol route holds 20 min without stuck"                               | `src/game/npc/patrolSoak.smoke.test.ts` — 36,000 ticks per zone in `Z1_GATE` and `Z3_RIVER`                                                     | **Pass.** Walkers travel and cover multiple tiles; stationary NPCs stay put; no teleports, NaNs or out-of-zone positions                                           |
| 19.6        | "Dialogue unreachable-trap test (exit always visible)"                  | `src/ui/dialogueOverlay.test.tsx` — the real overlay, controller spied                                                                          | **Pass.** Step-away always present and closes; options are real buttons; locked options disabled; digit keys choose; a choice never double-fires as a page advance |
| 23.1 / 15.1 | Startup payload as a gate                                               | `npm run budget:startup` — gzips every file `dist/index.html` loads                                                                             | **Pass.** 52.4 kB entry + 89.7 kB React + 185.2 kB three + 7.6 kB CSS = **334.8 kB gzip** against a 360 kB ceiling                                                 |

Every fuzz uses a fixed seed, so a failure is reproducible from the log alone.

## Findings the sweep produced

1. **The market has no patrolling NPCs.** `NPC_DHANRAJ` and `NPC_KULDEEP` have zero waypoints in
   `src/content/npcs.json` — they are shopkeeper/observer archetypes. §19.4's "patrol route holds 20 min" was
   never applicable to the market; the walkers are `NPC_NAINA` (gate), `NPC_KETAN` and `NPC_KETAN_MOTHER`
   (river). The soak therefore asserts walker behaviour where walkers exist and _stationary_ behaviour where
   they do not. This is a content fact, not a bug, but the phase reports had implied otherwise.
2. **The first wall-fuzz placement was wrong, not the collision system.** Approaching walls from outside the
   market floor teleported the player off the edge; the test now approaches from inside the zone. Worth
   recording because "player fell out of the world" was a test artefact here, not a shipped bug.
3. **A fight that ends mid-swing leaves the player FSM in `attacking`.** Correct behaviour — the soak now
   ticks 60 frames of no input afterwards and asserts the FSM returns to `idle`. That is the actual
   soft-lock check, and it passes.

## Numbers

| Check                            | Value                                                           |
| -------------------------------- | --------------------------------------------------------------- |
| Tests                            | **318 / 44 files** (Phase 12: 305 / 40)                         |
| Added this sweep                 | movement fuzz 3, fight soak 2, patrol soak 2, dialogue 6        |
| Wall-clock cost of the new soaks | movement 1.4 s · fights 1.3 s · patrol 29.2 s · dialogue 0.14 s |
| Simulated game time exercised    | 5 min movement + 20 min × 2 zones of NPC behaviour + 20 fights  |
| Startup payload                  | 334.8 kB gzip (budget 360)                                      |

## Still unverified (unchanged by this sweep)

| Gap                                            | Why it survives                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| Median fps, draw calls, heap on real hardware  | No GPU or browser in the environment — bytes and logic are verifiable, frames are not |
| Cold-load **seconds** (criterion 1)            | Needs a real machine; the byte budget is a proxy, not the metric                      |
| 30-minute wall-clock soak (§19.8)              | Requires a real session; the tracker and leak tests exist                             |
| Audio mix (§19.9)                              | Needs ears                                                                            |
| Accessibility with assistive tech (§19.10)     | Needs a screen reader and a person                                                    |
| 20 consecutive fights **played by a human**    | The soak proves the FSM does not wedge; it cannot prove it feels fair                 |
| Key-art screenshot set                         | Needs Playwright + a GPU (`npm run art:keyart`)                                       |
| External tester completing the prologue (12.G) | Needs a person with the build                                                         |

## What this changes in the scoreboard

- §19.1, §19.3 and §19.4 move from "unrun" to **"automated, with the human half still open"**.
- §23.4 ("20 consecutive fights without a soft-lock") is now evidenced at the state-machine level.
- §23.1 gains a real regression gate (bytes), while the seconds target stays open.
- Gate 12.G is **still not met** — it hinges on external testers, not on more tests.

## Follow-up, same day — the market walks now (`0.12.2-rc3`)

Finding 1 above was a content defect, not just a documentation one: the README advertised eight NPCs
that "idle, walk, observe and bark" while the market had two statues. Fixed:

- **Kuldeep** now walks a ten-point loop around the market square — clear of both stalls' footprints,
  both houses, the bench and the aether channel by ≥0.3 m at the tightest point — at 1.1 m/s.
- **Dhanraj** stays behind his stall on purpose: a merchant who leaves his goods is the wrong fix.
- The patrol soak now runs **three zones** (`Z1_GATE`, `Z2_TOWN`, `Z3_RIVER`) and asserts walker
  behaviour where waypoints exist and _stationary_ behaviour where they do not.
- Measured: `Z2_TOWN` holds 20 simulated minutes (36,000 ticks) with no stuck NPC, no teleport
  (per-tick displacement < 0.9 m), no NaN and no excursion outside the zone; soak cost 7.7 s.

That makes four walkers of eight NPCs — the "living town" claim is now true for the market, not just
the gate and the riverbank. It is still **not** seen by a human: whether the loop reads as purpose or
as pacing needs eyes, and that remains on the demo-script checklist.

## Follow-up 2 — the tab-close guard now has teeth (`0.12.3-rc4`, BUG-001)

The sweep left BUG-001 as "mitigated by a warning". That was half a claim: the guard's *rule* had tests,
but none of them touched the save pipeline, so nothing could notice where the guard went quiet. It went
quiet in two places that lose real progress:

1. **A reached checkpoint.** `runSignature()` did not include the checkpoint, though the save document
   carries it (§8.11). Reaching one after a save changed nothing the guard compared, so closing the tab
   stayed silent — exactly the progress a player expects to keep.
2. **A deleted slot mid-run.** `remove()` called `clearCleanMark()`, which means "no baseline to compare
   against", and reset the play clock to zero. Deleting slot 1 while in game therefore silenced the guard
   for the rest of the run.

Fixes: the signature now carries the checkpoint; a `markDirty()` path makes a run whose slot was deleted
unsaved by definition; `remove()` no longer rewinds the run clock.

Evidence the tests bite: with `saveSession.ts` reverted to the previous commit, the new suite fails **3 of
12** (`counts a reached checkpoint…`, `treats the whole run as unsaved…`, `lets a new game clear the
forced-dirty state…`). With the fix, 12/12 pass. The suite drives the real stores — a real new game, a real
`setFlag`, a real `writeSlot` through an injected store, a real `setCheckpoint`, a real `remove()` — so it
cannot drift from the pipeline the way hand-written state objects can.

What is still true: there is **no autosave**, and §12.4 keeps it that way for this slice. A guard can only
warn; a browser prompt is not a save. What changed is that the warning now appears where silence cost the
player a checkpoint.

## Follow-up 3 — the 30-minute soak is runnable now (`0.12.4-rc5`)

§19.8 asks for a thirty-minute session per zone with heap growth ≤15%, a non-monotonic heap, stable
listener counts and p95 frame time inside the tier. The old `?soak=1` sampled the heap for an overlay line
and stopped there: no duration, no verdict, nothing a tester could send back. A number on a screen is not
evidence; a file with a PASS in it is.

What is now proven headlessly:

- `soakVerdict.judgeSoak` — duration, ≤15% growth, at least one real collection (a monotonic rise under the
  cap still fails), median fps ≥27 or an explicit `skip` when the browser hides the heap API. 9 tests.
- The harness wiring — query parsing and clamping, the 10 s sampler on faked time, self-stop at target,
  verdict on stop, report shape, file name, and the fact that a session stopped early reports
  `incomplete`. 9 more tests across two files.
- `SoakTracker` keeps its **true first sample** after the ring buffer shifts, so a 181-point session is not
  judged from its second point.

Smoke-testing the harness in a dev server turned up one more real defect: the menu footer read
`__APP_VERSION__`/`__BUILD_SHA__` directly, and Vite 5 skips the `define` step for modules it serves in
dev, so `npm run dev` would have thrown a ReferenceError when the menu rendered (BUG-014, fixed — build
identity now resolves safely in one module, and a test forbids any other file from naming the globals).

What is still not proven, and is not claimed anywhere: that any machine holds 30 minutes of this build
under 15% heap growth. That needs Chrome, the game, and a person with half an hour. The harness only makes
that half hour produce a verdict instead of a glance.

## Follow-up 4 — the transition number is recorded, not guessed (`0.12.5-rc6`, BUG-004)

BUG-004 has been open since Phase 10: splitting the zone payloads out of the entry chunk made "how long
does entering the market take" a question, and answering it meant DevTools throttling plus a person
watching a stopwatch. The app knew both ends of the wait the whole time.

- `beginTransition` fires when `beginLoad` starts the loading screen; `markBundlesReady` when both
  bundles report complete; `markSceneReady` on the first frame the scene renders. One record, three
  marks, and the two halves are reported separately because they fail for different reasons (network vs
  chunk parse/physics init).
- The 3 s §13.6 target is the budget: every record is labelled in-budget or over, and the overlay line
  reads `last 1.2 s · median 1.6 s · 3 loads · in budget`.
- The diagnostics JSON (§23.9) carries the records, the per-chunk resource timings the browser measured,
  the last benchmark and the soak verdict — one button in `F3`, no DevTools.

Honest status: **the number exists, the value does not.** No transition has been timed on real hardware
with a cold cache, so BUG-004 is *mitigated*, not fixed: the next laptop sitting has to paste the JSON
into the Phase-12 addendum. What the tests prove is that the timer measures the right span, ignores marks
that arrive out of order or twice, refuses to call an unfinished transition on time, and bounds its own
memory at twelve records.

## Follow-up 5 — the keyboard can reach every button (`0.12.7-rc8`, BUG-015)

§19.10 opens with "keyboard-only full menu run". The suite had never done one, and doing it found the
panel problem: every modal declares `role="dialog" aria-modal="true"`, and none of them moved focus.
Opening pause left the keyboard on the game canvas, so Tab walked the world behind the panel — a keyboard
player could not reach Resume without clicking.

- One `useModalFocus` hook now serves all seven panels (pause, inventory, map, missions, save, settings,
  game over) and the confirmation dialog, because §21 forbids six copies of the same behaviour. Focus
  enters on open, Tab/Shift+Tab wrap inside, and focus returns to whatever opened the panel.
- Nested panels are a stack: a confirm dialog over the pause menu takes the trap, and the pause menu gets
  it back when the dialog closes.
- Writing the wiring test caught a second, subtler defect in my own first fix: `GamePanels` is mounted for
  the whole session, so a focus effect keyed only to mount never fires for a panel opened later. Settings
  now renders through its own component and mounts with the panel. The test that fails against the
  first attempt is `moves focus into the settings panel when pause hands over to it`; it passes now.

Still unrun after that branch: 120 % UI scale clipping, subtitle sizes at 1080p, contrast over the brightest
scene, and any session with a screen reader. Follow-up 6 below took the measurable halves of the first
three; the screenshots and the screen reader remain.

## Follow-up 6 — contrast and 120 % scale, measured (`0.12.8-rc9`, BUG-016/017/018)

§19.10 asked for three things a GPU screenshot was standing in for: contrast of the HUD over the
brightest scene, 120 % UI scale, and the palette holding up. The screenshot is still owed, but the
arithmetic underneath it was never done, and doing it found three defects.

- `themeContrast.test.ts` reads `src/styles/theme.css` — tokens, gradient stops, per-rule colours — and
  runs WCAG 2.1 ratios on the pairs the file actually paints. Body text on `--bg` and on the panel
  composite: 15.56 / 15.03:1 (`--ink`), 8.39 / 8.10 (`--ink-dim`), 7.88 (`--brass`), 14.85
  (`--sandstone-light`), 13.47 (`--ink-dark` on sandstone).
- It found the primary button failing: `#fff5e6` on the old `#d06145 → #c4553b` gradient was **3.55:1**
  over the light stop, and its 78 %-alpha sub-label was worse. The fill is now `#a8452f → #9f4029`, the
  hover step darkens instead of lightening, and the sub-label is 90 %: worst cases **5.47** and **4.74:1**.
- It also caught the HUD. Zone name, hint and build stamp were painted straight onto the 3D scene; over
  a white sky that is **1.02:1**. Each now carries a `rgba(20,16,14,0.82)` scrim, and the test composites
  that scrim over pure white — the worst a scene can do — so legibility no longer depends on the shot.
  Measured: zone 8.73, hint 4.83, build 5.40, brass level chip 5.15, XP 4.59.
- `themeScale.test.ts` covers the 120 % option. It asserts the root `font-size` reads `--ui-scale`, that
  **every** `font-size` in the sheet grows with it, that no fixed-pixel height clips text (allowlist: bars
  and graphics, which clip a fill and carry none), and that the HUD bar still yields to `42vw`. It found
  three sizes that ignored the setting — the mission-tracker toggle, map POI labels and the player label
  on the map — now `calc(px * var(--ui-scale, 1))`.

Proving the tests bite: reverting the gradient fails the contrast case, reverting a `font-size` or adding
a fixed-height text panel fails the scale cases, and setting the HUD scrim to 12 % fails at 1.02:1.

Still unrun, and now clearly separated from the code half: the 120 % *screenshot* (looking for overlap,
not legibility), subtitle sizes at 1080p, and any session with assistive technology.

## Follow-up 7 — subtitle sizes, against a number (`0.12.9-rc10`, BUG-019)

"Subtitle size Large readable at 1080p" had no number behind it, so nothing could fail. Dialogue text
is sized in rem on a `16px * --ui-scale` root, which means every option has an exact pixel value at
1080p — the measurement was one multiplication away.

- Floors fixed in `src/ui/subtitleLegibility.test.ts` and written down there: Small ≥ 14 px, Medium ≥ 16 px,
  Large ≥ 20 px at 1080p, and Large ≥ 24 px at the 120 % UI scale. They are the project's own numbers
  (Large = a quarter above body), stated explicitly so a later edit has something to argue with.
- It found Large at `1.16rem` = **18.6 px** — under its own floor, and the option a low-vision player
  picks first. Now `1.3rem` = 20.8 px, 25 px at 120 %.
- The same test covers the things that break long subtitles: `line-height` ≥ 1.4, a `ch`-based line
  length inside 45–75 characters, a rem `min-height` with no fixed height or hidden overflow, and the
  dialogue panel's two gradient stops — text **11.64 / 9.93:1**, speaker label **5.58 / 4.76:1**.
- `themeContrast.test.ts` also gained the high-contrast toggle: `.app.is-contrast` re-declares `--ink-dim`
  and `--bg-panel`, and the test asserts the override *raises* the ratio (14.0:1) rather than merely
  changing it.

Proving it bites: reverting Large to `1.16rem` fails two cases; `line-height: 1.2` fails the cramped-text
case.

Still unrun: whether Large actually reads comfortably over a moving bright scene, and whether the 1080p
layout leaves the panel clear of the HUD. That is a person and a screen.

## What the next branch must not break

- Soak tests are deterministic by seed; do not replace the PRNG with `Math.random`.
- They are time-boxed by tick counts, not wall clock, so they stay stable on slow machines — keep it that way.
- `budget:startup` reads the real `dist/`; run it after `npm run build`, and keep the 360 kB ceiling honest
  (raise it only with a measured reason, in the commit message).
- A green sweep is not a green gate. The reports must keep saying which half is proven.
