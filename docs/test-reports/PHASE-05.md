# Phase 5 report — Combat

**Date:** 2026-12-13 · **Build:** `0.5.0-slice` (working tree on `arena/c52e7236-bharatverse`, base `ed51b2a`) · **GDD:** v2.0 §17 Phase 5
**Author:** implementation pass (AI-assisted, per §20)

Phases 3 and 4 (world kit, character art) were deliberately deferred: neither blocks the combat loop, and Phase 5 is the phase that decides whether the slice *feels* like the game. The deferral is recorded in the README status table; art stays placeholder and labelled as such.

## Delivered against the task table

| Task | Deliverable | State |
|---|---|---|
| 5.1 | Player combat FSM + frame data (§7.3) + input buffer windows | Done — `frameData.json` is the single source; 15-frame buffer on light/heavy/dodge |
| 5.2 | Hit detection (arc query + hit-ID dedupe), damage numbers, hit stop, sparks | Done — arc query against live enemy positions, one hit per target per swing, pooled FX |
| 5.3 | Scavenger + Initiate base behaviour (Phase 6 extends AI) | Done — chase/windup/active/recovery/stagger/retreat, 4-attacker cap, 3 m orbit |
| 5.4 | Player damage, i-frames, "winded"; health/stamina regen rules | Done |
| 5.5 | Combat arena with dummy + 1v2 encounter | Done — `Z_COMBAT_ARENA`: passive training post + 2 Scavengers |
| **5.G** | Gate: 10-point checklist + recorded 30 fps capture of hit stop and i-frames | **Automated 10/10; frame-counted capture still pending** |

## §19.3 ten-point checklist — evidence

| # | Point | Evidence | Verdict |
|---|---|---|---|
| 1 | Input works on all bindings | LMB click, hold-LMB (≥350 ms), `F`, `H`, RMB, `C`, `Q`, touch Attack/Dodge all route through `consumeCombatInput()` into the same FSM | Pass (keyboard/mouse), touch untested on hardware |
| 2 | Damage only in active windows | `phaseForFrame` unit tests (6/4/12, 5/4/13, 7/5/16) + director integration test: exactly 10 damage from one L1, 0 damage from a swing that misses the arc | Pass (automated) |
| 3 | Block negates damage, costs stamina | Unit: blocked hit → hp unchanged, stamina −8; guard break at insufficient stamina; integration: 3 s of RMB against a Scavenger ends at full health | Pass |
| 4 | Dodge i-frames exactly frames 3–12 | `isDodgeInvulnerable` sweep test + FSM test: damage ignored on frames 3–12, applied on frame 13 | Pass (logic), capture pending |
| 5 | Stamina denial → "winded" + no attack + feedback | Denial sets `winded`, all attacks rejected with a `denied` event, HUD chip appears, lock lifts at 25 stamina (tested) | Pass |
| 6 | 3-hit stagger lock prevention | Composure counter: 4th stagger inside 4 s is ×1.4 longer (test) | Pass |
| 7 | Enemy windup ≥18 f readable | Scavenger 20 f, Initiate 18 f, dummy 30 f; telegraph marker present for the whole windup | Pass (numbers); camera-default readability needs a human |
| 8 | Health clamps [0, max] everywhere | `takeDamage` clamps at 0, level-up sets hp = hpMax, regen clamps at hpMax (tests) | Pass |
| 9 | Death → checkpoint with correct world state | Death sets game over → overlay → restart revives player, resets the encounter, clears the flag (integration test) | Pass |
| 10 | XP granted once per enemy | Kill path awards archetype XP exactly once; re-stepping over a corpse does not double-award (integration test) | Pass |

Totals: **97 tests across 10 files, all passing** — 47 of them new for combat (15 maths, 14 player FSM, 11 enemy brain, 7 real-Rapier director integration). Type-check, ESLint and production build are clean.

## Measurements (headless, real Rapier, real arena colliders)

| Check | Expected | Measured |
|---|---|---|
| Arena spawn | dummy + 1v2 | 3 actors: `E_TRAINING_DUMMY`, 2 × `E_SCAVENGER` |
| Light chain duration | 6+4+12 = 22 f + hit stop | returns to idle by frame 25–32 with hit stop |
| One L1 on a dummy | 10 damage, once | 10 damage; second swing required for more |
| Swing behind the player | 0 damage | 0 damage |
| Scavenger vs idle player, 4 s | health drops | health < max |
| Scavenger vs blocking player, 3 s | health intact | health = max |
| Player at 4 hp, 3 s | dead + game over | dead, `gameOver = true`, restart clears it |
| Kill award | XP once | XP rises once, `killCount = 1` |

## Feel sheet (human)

**Not signed.** No GPU-capable browser session was available, so nothing about *feel* is claimed: hit-stop length, camera shake amplitude, telegraph readability from the default camera, and whether the winded lock is punishing or fair all need a human at the keyboard playing `Z_COMBAT_ARENA`.

Judge these first, in order:

1. Does the L1 → L2 → L3 chain read as three distinct swings, and does the 3-frame hit stop feel like impact rather than a stutter?
2. Is the 20-frame Scavenger windup + telegraph visible enough at the default camera distance (4.2 m) while you are also being circled?
3. Is "winded" (attacks locked until 25 stamina) teachable in one fight, or does it read as a bug?
4. Does the +20% second-dodge cost stop dodge-spam without making escapes feel bad?
5. Does the 4-attacker orbit keep the fight readable when the Initiate is added in Phase 6?

## Known limitations (carried into Phase 6)

1. **No recorded 30 fps capture** of hit stop / i-frame windows — the gate's second half is unimplemented instrumentation. The frame windows are asserted in unit and integration tests instead.
2. **Placeholder combat visuals.** Swings are a rotating blade box on the procedural avatar; enemies are hooded blockouts with a telegraph ring. No animation clips, no sword trail, no audio (§11: no licensed assets registered, so none added).
3. **No lock-on, no stamina-drain chip on block** (chip is 0 per the table), no knockdown pose — `knockdown` exists in frame data but only produces a stagger.
4. **Enemy pathing is straight-line + character-controller collision**; no navigation mesh, no ledge awareness. Fine in the walled arena, not in the town.
5. **Damage numbers are always on**; the toggle lands with the settings pass in Phase 9 (§8.9).
6. **`E_INITIATE` is registered but not spawned** — the 1v2 gate encounter is dummy + 2 Scavengers; the Initiate joins when Phase 6 adds its combo ×2 behaviour.
7. AMD-01 (jump apex) is applied in tuning but still needs the owner's sign-off line.

## What Phase 6 must not break

- `frameData.json` windows are asserted in tests; retuning them means retuning the tests in the same commit.
- `PlayerCombat` and `EnemyBrain` must stay free of Rapier/three imports — `CombatDirector` is the only bridge, and that is what keeps the headless tests honest.
- The arena zone reuses `Z_TEST_RANGE`'s prop list contract: every prop marked `solid` becomes a collider, so enemies cannot walk through the walls the player cannot.
