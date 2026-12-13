# AMD-01 — Jump apex conflicts with the movement spec

- **Status:** **Applied (Option A) in `tuning.json` — owner sign-off pending.** `player.jumpVelocity` is 6.15 m/s; the headless test now derives the expected apex from content, so §19.1's 1.05 m ±5% is the checked number.
- **Date:** 13 Dec 2026
- **Affects:** §13.4, §19.1, tuning.json `player.jumpVelocity`

## Problem

The GDD states two numbers that cannot both be true under the same gravity:

| Source | Value | Implied apex (`v² / 2g`) |
|---|---|---|
| §13.4 jump velocity, gravity | 4.6 m/s, −18 m/s² | **0.588 m** |
| §19.1 acceptance test | jump height ≈ 1.05 m ±5% | requires **v ≈ 6.15 m/s** |

The implementation follows §13.4 (4.6 m/s) because it is the movement-parameter table and it is what the controller is tested against. The headless test asserts an apex inside ±25% of 0.588 m and records the mismatch rather than "fixing" it silently.

Gameplay consequence: at 4.5 m/s run speed the airtime is ~0.51 s, giving ~2.3 m of horizontal travel — enough for the designed ≤1.5 m gaps. So the slice is playable, but the jump reads low for a 1.7 m character.

## Options

**A. Raise `jumpVelocity` to 6.15 m/s (recommended).** Matches §19.1, improves readability of the gap jump. Cost: gravity feel may need a short tuning pass (consider −20 m/s² and 6.4 m/s to keep hang-time under 0.65 s). One JSON line + one test constant.

**B. Amend §19.1 to "jump apex ≈ 0.6 m".** Keeps the committed feel; documents a deliberately grounded jump. Cost: change the acceptance test and accept a less springy character.

**C. Decouple: keep 4.6 m/s for tight combat spacing, add a separate "vault" verb for gaps.** Cost: new verb, new animations, scope creep — not slice material.

## Recommendation

Option A at the Phase 2 gate, followed by a 10-minute feel check with the actual keyboard. Until then the code stays on §13.4's number so no measurement in this repo contradicts the document.
