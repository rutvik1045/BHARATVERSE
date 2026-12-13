# ADR-003 — Enforce the slope contract from contact normals

- **Status:** Accepted
- **Date:** 13 Dec 2026
- **Phase:** 2
- **GDD refs:** §13.4, §19.1, §7.3

## Context

§13.4 caps walkable slopes at **45°** and steps at **0.35 m**. Rapier exposes `setMaxSlopeClimbAngle(45°)` on its kinematic character controller, so the obvious implementation was one line.

Measured behaviour on the real test range contradicts the API surface: with a 50° box ramp, the capsule climbed the full face regardless of `setMaxSlopeClimbAngle` (tested at 45°, 30° and 20°), regardless of autostep being enabled or disabled, and regardless of snap-to-ground distance. Contact normals from `computedCollision()` confirm the surface really is 50° (`n.y ≈ 0.64`).

## Decision

Keep the Rapier setting, and additionally enforce the contract in `PlayerController.step()`:

1. Walk the computed collisions each tick.
2. If any contact normal is steeper than `slopeMaxDeg` (with a 0.002 cosine tolerance so 45° still walks), treat the face as a wall.
3. Cancel the velocity component pushing into that face.
4. If the controller's corrected movement would lift the capsule up the face, zero the movement for that tick and clamp vertical velocity to ≤0.

The angle comes from `tuning.json` (`player.slopeMaxDeg`), never a literal in code.

## Consequences

- + The spec'd 45°/46° contract is testable and tested (`physics.smoke.test.ts`): 30° climbs, 50° blocks.
- + One place to change the rule; the test fails loudly if a Rapier upgrade changes behaviour again.
- − One extra contact loop per tick (~4 collisions). Measured well under 0.1 ms in the headless test; will be re-checked in the Phase 5 overlay run.
- − Extremely steep *walls* now also zero horizontal movement for the tick, which reads as "stop" rather than "slide" — acceptable and arguably clearer for a character action game.
