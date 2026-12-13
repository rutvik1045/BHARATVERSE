# Phase 7 report — Missions

**Date:** 2026-12-13 · **Build:** `0.7.0-slice` (working tree on `arena/a675351e-bharatverse`, base `8644b4f`) · **GDD:** v2.0 §17 Phase 7
**Author:** implementation pass (AI-assisted, per §20)

## Delivered against the task table

| Task | Deliverable | State |
|---|---|---|
| 7.1 | Mission runtime: evaluator, objective states, rewards exactly once, save-shape persistence | Done — `MissionRuntime` (pure), `missionSession` (global), 9 runtime tests |
| 7.2 | M1–M3 playable content: every referenced POI, item, dialogue and interaction exists | Done — 6 POIs added, 12 world interactables, 4 new dialogue trees, NPC reaction variants |
| 7.3 | Checkpoint / respawn + Game Over flow | Done — per-zone checkpoint store, mission start/complete checkpoints, restart uses it |
| 7.4 | Objective tracker in the HUD with distances | Done — title + ≤3 objectives, chevron collapse, "~120 m", distance toggle |
| **7.G** | Gate: three missions completable in one session, rewards once, no soft-locks | **Scripted headless equivalent passed (3 runs).** No human guided runs — see the honesty note |

## Gate evidence — what was actually run

The gate asks for three guided runs with no soft-locks. There is no browser, no GPU and no
person in this environment, so the substitute is a scripted headless equivalent that drives the
**real** `MissionDirector`, the **real** Rapier worlds for all three zones, and the **real**
stores. It is `src/game/missions/missionFlow.smoke.test.ts`, and it runs three times with
different route orders.

What is literal: zone construction from shipped JSON, player physics, positional triggers,
world interactables, flag writes from interactables, time-of-day, mission evaluation, reward
payouts into inventory/coins/XP, checkpoints, transitions, prompt routing.
What is scripted: the dialogue flag writes (`prologue_done`, `m1_guard_talked`,
`m1_gate_talked`, `dhanraj_met`, `dhanraj_pressed`, `m2_delivered`, `m3_returned`) are set
directly at the exact nodes the trees write them. The trees themselves are walked by
`dialogueRuntime.test.ts` and by `npcDirector.smoke.test.ts` through the real director.

Per run the test asserts: M1 → M2 → M3 all reach `complete`, rewards are paid once (extra ticks
change neither inventory nor XP nor the snapshot), the final mission save fragment validates
against `SaveV1Schema`, both piers and the shrine base are physically reachable
(`shrinePath.smoke.test.ts`), and the shrine door refuses cleanly before both plates are
weighed — a refusal, not a dead end.

Route variation between runs: alley search order (crate first vs last), plate order, whether
Dhanraj is pressed (optional S1 +20 XP), and whether the door is tried before the plates.

## Mission content as shipped

| Mission | Objectives | Gates | Rewards |
|---|---|---|---|
| M1 The Sealed Letter | reach gate → guard → Viraj → duty-post stairs | `prologue_done` | 120 XP, `ITM_TOKEN_01`, `ITM_NOTE_GATE_LEDGER`, sets `m1_complete`, unlocks M2 |
| M2 Secrets of the Market | Dhanraj → 3 alley spots (ledger) → Viraj delivery | `m1_complete` + dusk | 140 XP, 60 coins, `ITM_FAVOUR_DHANRAJ`, sets `m2_complete`; optional `dhanraj_pressed` +20 XP |
| M3 The Sunken Charm | shrine nave → pier → door puzzle → charm → Ketan | `m1_complete` (side) | 160 XP, 50 coins, sets `m3_complete` |

Total for a clean run: **420 XP** (+20 optional) and **110 coins**. XP levels through the
combat session's existing curve (`[100, 150, 220, 300, 400]`).

## Data gaps that were real, and what closed them

The Phase 7 read pass found content that missions referenced but the game did not have:

1. **Four missing POIs** (`POI_GATE_DUTY_POST`, `POI_ALLEY_SPOTS`, `POI_SHRINE_PIER`,
   `POI_SHRINE_DOOR`) plus a wrong `POI_MARKET` rectangle (it claimed x 10–80, z −140…−90 while
   the market actually sits at the origin). All added/fixed, and
   `content.test.ts` now fails CI if **any** mission objective target cannot be resolved.
2. **Flags nothing wrote** (`m2_delivered`, `m3_returned`). Fixed with NPC reaction trees:
   `variants: [{ dialogue, requiresFlag }]` on Viraj and Ketan, four new dialogue files.
   `content.test.ts` now proves every objective flag and start flag is producible by shipped
   content.
3. **No world objects to interact with.** Added `src/content/interactables.json` (schema +
   validation): search spots, a bench, plates, a door, the charm, and the zone roads.
4. **M2 needs dusk, but there was no time of day.** `useTimeStore` (day → dusk) and a bench
   that waits, with a bark line.
5. **The shrine had no reachable floor and no fight.** Pushed the plinth back to open a 3 m
   apron, added two dock steps (the 0.9 m dock lip was an unclimbable wall), and placed the
   slice's Ashen Initiate patrol on the apron.
6. **M3 paid out the charm twice** (pickup + reward). The reward is now 160 XP + 50 coins;
   the charm enters the bag only at pickup.

## A real controller bug found on the way

Walking into a 0.3 m step was treated like a 60° wall: Rapier reports capsule-vs-ledge contacts
with diagonal normals (`n.y ≈ 0.41`), and `PlayerController`'s slope guard read that as "too
steep" and zeroed movement. The controller now probes the surface 0.55 m ahead with a short
downward ray; if the top is within `stepHeight` of the feet it is a step and the guard yields.
`stepUp.smoke.test.ts` locks the contract: 0.3 m climbs, 0.9 m does not, 60° does not.

## Specification evidence

| § | Requirement | Evidence |
|---|---|---|
| §7.6 | Start conditions, sequential objectives, optional objectives, one main at a time | 9 runtime tests incl. prerequisite + dusk gating, side/main overlap, interactCount |
| §7.6 | Rewards granted exactly once | Runtime test + flow test: extra ticks and restored snapshots produce no second `missionComplete` |
| §7.7 | M1–M3 completable | Flow test (3 runs) + shrine path physics test |
| §7.9 | Priority mission objects > NPCs > pickups, 2.5 m / 3.5 m radii, dot ≥ 0.2 | `interactionCoordinator.test.ts` (5 tests) and `interactionTypes.scoreCandidate` |
| §8.3 | Tracker: title, ≤3 objectives, collapse chevron, distance, settings toggle | `MissionTracker.tsx`; settings `showMissionTracker` / `showMissionDistances`; flow test asserts title + ≤3 objective rows + a live distance |
| §8.11 | Banner → rewards → player-dismissed Continue; checkpoint restart | `MissionBanner.tsx`; completion never auto-advances; restart returns to the checkpoint recorded at mission start/complete |
| §7.6 | Persistence | `missionSnapshot()` / `missionSaveFragment()`; fragment validates against `SaveV1Schema.missions` |

## Measurements (headless, real Rapier, real zones)

| Check | Result |
|---|---|
| Missions completed in one scripted session | M1, M2, M3 = complete, 3/3 runs |
| Rewards after 3 extra ticks | inventory, coins, XP and snapshot byte-identical |
| Checkpoint after M1 | player position at the duty-post checkpoint after `restartCombat()` |
| M2 coins | 60 (then 110 after M3) |
| Charm count after M3 | 1 (no duplicate payout) |
| Shrine route | reaches z < −17.2 at y > 1.4 without falling below −12 |
| Prompt ladder | mission object wins over NPC; NPC wins over pickup; stale prompt cleared |
| Dusk gate | M2 stays `locked` until `timeOfDay === 'dusk'` |

Totals: **166 tests across 21 files, all passing** — 30 new in Phase 7. Type-check, ESLint and
production build clean. Dev server serves the app and every new module with 200s.

## Honest gaps

1. **No human guided runs.** The gate's 3-run requirement is met by the scripted equivalent
   above, not by a person holding a controller. First human run should follow the walkthrough in
   `docs/DEV_BUILD.md`.
2. **No minimap.** §8.3 places the tracker under the mini-map; there is no mini-map yet
   (Phase 8 UI shell), so the tracker sits at the top of the right-hand HUD column.
3. **No mission log screen, no map markers.** Pause → Missions is still disabled; tracker +
   banner are the whole mission UI this phase.
4. **Nothing persists across a reload.** Snapshot + fragment exist and are tested, but the
   writer/reader is Phase 8. Returning to the menu and starting again resets the run.
5. **M3's "take Ketan's boat" is a zone road, not a boat ride.** No vehicle/cutscene exists;
   the wharf road transitions to the river zone.
6. **The shrine door puzzle latches each plate on contact** rather than requiring both at once
   (two plates cannot be stood on simultaneously). The door reads both latches.
7. **M3 activates as soon as M1 completes** because that is what the shipped mission data says
   (`startCondition: m1_complete`, prerequisites `[M1]`). It overlaps M2; the tracker prefers
   the main mission.
8. **No navmesh.** The shrine Initiate patrols a rectangle on the apron; anything beyond that
   still walks straight lines (unchanged from Phase 6).
9. **Barks, sounds and music for missions are text only.** No mission stings, no voice.
10. **Android smoke still not run**, unchanged from Phase 6.

## Feel sheet (human)

**Not signed.** Judge these first:

1. Does the tracker's distance tick down in a way that reads as guidance, or as noise?
2. Is the M1 "walk 5 m to the duty post" step legible as a follow beat, or does it feel like a
   chore?
3. Does waiting at the bench read as an intentional time skip?
4. Is the shrine apron fight readable with the water behind the Initiate?
5. Does the completion panel's pause-for-Continue feel rewarding or interrupting?

## What Phase 8 must not break

- `MissionRuntime` stays pure and store-free; the session is the only place that pays rewards.
- Flags remain the single mission surface (`useFlagStore`), including `<mission>_started` /
  `<mission>_complete`.
- The save writer must persist `missionSaveFragment()` *and* the objective states, or a reload
  mid-mission silently re-walks completed objectives.
- `PlayerController.steppableAhead` is load-bearing for every step and stair; do not remove the
  probe without re-running `stepUp.smoke.test.ts`.
- Keep the interaction ladder ranked; adding a fourth provider means adding it to
  `InteractionCoordinator.candidates()` and its score table.
