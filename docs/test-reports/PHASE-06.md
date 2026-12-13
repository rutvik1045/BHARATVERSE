# Phase 6 report — AI & NPCs

**Date:** 2026-12-13 · **Build:** `0.6.0-slice` (working tree on `arena/88544d59-bharatverse`, base `588cba7`) · **GDD:** v2.0 §17 Phase 6
**Author:** implementation pass (AI-assisted, per §20)

## Delivered against the task table

| Task | Deliverable | State |
|---|---|---|
| 6.1 | Full enemy FSM (§7.4) + perception + group alert + aggro cap | Done — 14 states, cone + raycast sight, hearing bus, 15 m shout, 4-attacker cap |
| 6.2 | NPC registry + world NPCs placed with idle/walk/observe/react | Done — 8 registered NPCs placed across 3 zones; 3 of them walk waypoint loops |
| 6.3 | Dialogue runtime + data trees (§8.7) incl. conditions/flags | Done — 8 trees, paging, locked options, flag store, full dialogue UI |
| 6.4 | Android first boot on a real device | **Not possible in this environment.** Gap documented below with a runnable checklist |
| **6.G** | Gate: readable off-screen windups, dialogue with 3 NPCs, Android smoke or gap documented | **Automated portion pass; human playtest + device boot pending** |

## §19.4 AI checklist — evidence

| Point | Evidence | Verdict |
|---|---|---|
| Patrol route holds without stuck | Patrol FSM walks a waypoint loop, pauses 2–4 s, resumes. Test drives 120 ticks and asserts movement + arrival handling. **No 20-minute soak was run** (no GPU session) | Partial |
| Detection via cone + hearing as specced | Cone maths unit-tested at 49°/51°, range edges, zero-distance; LOS helper tested; hearing radii 8/12/4 unit-tested; director integration test triggers a shout only from sight | Pass |
| Group alert radius 15 m | Shout event → allies inside `groupAlertRadius` (15 m) become suspicious. Integration test: one scavenger spots the player, the other wakes | Pass |
| Aggro cap 4 | `attackSlotAvailable` gates windup entry; brain test proves an enemy waits in combat stance when no slot is free | Pass |
| Retreat at ≤25% once per fight | Brain test: HP 20 % → `retreat` + event, `hasRetreated` latched | Pass |
| Return-to-patrol refills only out of combat | Brain test: HP 20 → >20 after 0.5 s of walking home; refill only in `returnToPatrol` | Pass |
| No attack started >2 m outside melee reach | Windup may start at `attackRange` (2.6 m) vs `reach` (2.2 m) = 0.4 m, and the windup lunges in. Attack never resolves unless `canReach` passes at the strike frame | Pass (logic) |

## §7.5 NPC checklist — evidence

| Behaviour | Implementation | Evidence |
|---|---|---|
| Idle | Breathing loop + slow look-around sway | `NpcBrain` test asserts facing varies within ±0.5 rad |
| Walk | Waypoint loop with 0.8 s arrival pause | Unit test; 3 walkers placed (Ketan, Naina, Ketan's mother) |
| Observe | Turns to face the player inside 5 m | Unit test + integration prompt test |
| Talk | Interaction pill → dialogue root | Integration test opens Bhuvan's tree through the real director |
| React | Barks on combat nearby (20 s cooldown) and "stop it" when a blade is swung next to them (8 s cooldown) | Unit tests for both keys |

NPCs are non-combatants: they have kinematic capsules so the player cannot walk through them, take no damage, and a swing next to them only produces the "stop it" bark.

## Dialogue evidence (§8.7 / §8.13)

- **Runtime**: pure `DialogueSession` — pages at 110 chars on sentence boundaries, options gated by `requiresFlag`, `setsFlag` on nodes and options, "no options until the last page".
- **Content**: all 8 shipped trees are walked to a close in a test with a flag-rich fixture, so no tree can dead-end.
- **Flags**: `useFlagStore` is in-memory and honest about it (persistence is Phase 8). Choosing "I will go" in Bhuvan's tree writes `prologue_done`, proven through the NPC director.
- **UI**: typewriter 40 chars/s, click/tap to complete, options at 48 px, locked options greyed with a "locked" tag, "Step away" always present, `1–4` shortcuts, `Esc` exits. Dialogue freezes the world like a pause; that is a scope decision recorded below.

## Measurements (headless, real Rapier, real zones)

| Check | Expected | Measured |
|---|---|---|
| NPC count per zone | data-driven | gate 4, market 2, river 2, arena 0, range 0 |
| Prompt validity | facing + radius | appears at 2 m facing, absent when turned around |
| Dialogue hand-off | opens real tree | speaker "Elder Bhuvan", page contains "boats" |
| Flag write | `prologue_done` | set exactly when the option is chosen |
| Second dialogue | refused while open | `interact()` returns false |
| NPC frozen in dialogue | no drift | position unchanged over 30 ticks |
| Group alert | ally wakes | shout count > 0, ally in suspicious/investigate/chase |
| Block cadence | deterministic 25 % | 4th defensive read engages guard |

Totals: **136 tests across 14 files, all passing** — 39 new in Phase 6 (13 enemy AI, 8 perception, 7 NPC brain, 9 dialogue runtime, 2 extra director integration). Type-check, ESLint and production build clean.

## Android first boot (task 6.4) — gap, not a pass

No Android hardware or emulator exists in this environment, so the §17 6.4 smoke test was **not** run. This is a documented gap, not a green tick.

A 10-minute manual script, in the order that surfaces the riskiest things first:

1. `npm run build && npm run preview`, open the preview URL on the phone over LAN.
2. Menu → **River gate**. Record F3 overlay numbers on the first playable frame (fps, draw calls, triangles, JS heap).
3. Walk for 2 minutes: through the gate, past Bhuvan, into the market and back.
4. Talk to Bhuvan with the on-screen prompt; choose both branches.
5. Enter the combat arena, take one Scavenger fight including a dodge and a block.
6. Record: steady-state fps (target ≥30 at render scale 0.8), thermal state after 5 minutes, touch-target accuracy for Attack/Dodge/Interact.

If steady-state fps is under 25, the mitigation is §15.1 render-scale-first (R2 in the risk register), not a rewrite.

## Known limitations (carried into Phase 7)

1. **Android smoke not run** — see the script above. R2 (web-stack perf on Android) remains unvalidated.
2. **No recorded 30 fps capture** for windup readability or i-frame windows; the gate's capture requirement is still open from Phase 5.
3. **No navmesh.** Enemies path straight-line with a character controller; the arena is walled, the town has no hostile spawns yet. Phase 7 missions must not place hunters in the market without a navmesh pass.
4. **Patrol waypoints exist only in the arena.** Enemies outside `Z_COMBAT_ARENA` have no patrol data, because no hostile zone ships yet.
5. **Block reaction is a deterministic cadence** (every 4th defensive read) instead of a 25 % roll, so automated runs stay reproducible. Feel-wise it should be indistinguishable in a 10-second fight; revisit when the capture harness exists.
6. **Barks are text only** — no voice, no audio, no portraits (GDD allows a static illustration *if* logged as PLACEHOLDER; none exists yet, so the panel is text-only).
7. **Dialogue freezes the world.** The GDD only says gameplay pauses in menus; freezing during dialogue keeps the typewriter and input model simple and prevents being attacked mid-sentence. Flagged as a decision, not a hidden behaviour.
8. **Schedules and day-time behaviour are absent** (§7.5 explicitly slices them out).
9. **Flags do not persist.** Reload loses them; the save system is Phase 8 and the UI does not pretend otherwise.

## Feel sheet (human)

**Not signed.** Nothing about the *feel* of AI, barks or dialogue timing was judged by a person. Judge these first:

1. Does the 20-frame Scavenger windup stay readable when a second Scavenger circles you at 3 m?
2. Does the "?" marker + 1.2 s freeze read as "it noticed me" without feeling sluggish?
3. Is the interaction pill anchored well enough to find the right NPC in a crowd?
4. Does dialogue text at 40 chars/s feel brisk or slow, and is 110 chars the right page size at 1080p?
5. Do barks land at the right moment (combat nearby) or arrive too late to feel reactive?

## What Phase 7 must not break

- `EnemyBrain.step` contract: perception in, movement intent out. Missions must not push Rapier into the brain.
- `DialogueSession` stays pure; missions will reuse it for objective gating.
- `useFlagStore` is the single flag surface; mission evaluation must read/write through it, not parallel state.
- Dialogue tests walk every shipped tree; adding M-mission dialogue means adding trees that survive the same walk.
