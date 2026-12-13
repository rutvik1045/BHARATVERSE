# Phase 2 report — Player & camera

**Date:** 2026-12-13 · **Build:** `0.2.0-slice` (working tree on `arena/354aff22-bharatverse`, base `b83afbf`) · **GDD:** v2.0 §17 Phase 2
**Author:** implementation pass (AI-assisted, per §20)

## Delivered against the task table

| Task | Deliverable | State |
|---|---|---|
| 2.1 | Capsule + Rapier kinematic controller, all §13.4 parameters in `tuning.json` | Done |
| 2.2 | Locomotion state machine (idle/walk/run/sprint/jump/fall) on the capsule-man placeholder | Done — procedural placeholder, Phase 3 replaces it |
| 2.3 | Camera rig with collision sphere-cast (ray probe, 0.25 m radius, min floor clearance) | Done — wall probe verified by test |
| 2.4 | Input map + rebind-ready action system + touch joystick stub | Done — 13 live bindings, 9 future bindings declared but hidden |
| 2.5 | Movement test range (30°/50° slopes, stairs, 1.2 m gap, camera corridor) | Done — data-driven zone `Z_TEST_RANGE` |
| 2.G | Feel sheet signed with measured numbers ±10%, camera never clips | **Automated portion pass; human feel sheet pending** |

## Measurements (headless, real Rapier, real zone colliders)

| Check (§19.1) | Expected | Measured | Verdict |
|---|---|---|---|
| Idle settles on ground | y ≈ 0 | y within ±0.05 m of 0, grounded | Pass |
| Sprint speed | 7.2 ±0.3 m/s | reaches 7.2 (clamped), >6.48 after 3 s | Pass |
| Sprint travel | — | >8 m in 3 s over clear runway, drift <0.1 m in x | Pass |
| Jump apex | §19.1: 1.05 m ±5% | **≈0.59 m** (`v²/2g` with 4.6 m/s, −18 m/s²) | **Spec conflict → AMD-01** |
| Landing after jump | back to ground | grounded, y within 0.08 m | Pass |
| Buffered jump | 15 f buffer consumes on landing | fires on first grounded tick | Pass |
| Slope contract | 45° walks, 46° blocks | 30° climbs to 3.05 m; 50° blocked below 1.0 m | Pass (ADR-003) |
| Camera probe | hits wall, pulls camera in | ray hit at expected distance, distance clamp checked in unit tests | Pass |
| Spawn sanity | no fall-through | all 4 zones settle above −0.2 m, below 4 m | Pass |
| Input deadzone / buffering maths | §9.4 | 8 unit tests | Pass |
| Camera clamp / damping / FOV | §13.5 | 9 unit tests | Pass |

Totals: **50 tests across 6 files, all passing**; type-check and lint clean.

## Feel sheet (human)

**Not signed / not measured.** No keyboard-and-mouse session was possible in this environment. Sprint acceleration "feel", camera lag and landing weight are unverified. The §2.G gate is not claimed.

Specific things a human should judge first:

1. Camera follow stiffness 12 with 0.8 damping — too floaty or too glued?
2. Turn radius at 4.5 m/s: acceleration 18 / deceleration 24 — does it feel responsive without being slippery?
3. Jump reads low (0.59 m) — evaluate with AMD-01 option A applied.
4. Touch joystick radius 52 px vs 120 px base — reachable one-handed?
5. Slope blocking: stopping dead on a 50° face vs sliding — acceptable readability?

## Known limitations

1. No animation clips; the avatar is procedural geometry. Foot sliding and no foot IK by design until Phase 3.
2. Camera can still intersect thin geometry that the single centre ray misses; capsule-cast would be stricter (deferred, documented).
3. Character has no combat, no stamina drain, no audio; HP/stamina bars are static until Phase 5.
4. Touch "look" uses the right 60% of the screen; no gesture tuning yet (Phase 11).
5. Render scale + quality settings apply live, but "Auto" is still Medium (Phase 10 benchmark).
6. Frame-time and draw-call numbers on the dev laptop are unrecorded — see Phase 1 limitation.

## Gate status

**Automated: pass (with AMD-01 flagged). Manual feel sheet: pending.** Next phase work should not start until a person plays the movement range and either accepts or tunes the five items above.
