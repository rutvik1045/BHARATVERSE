# Bug triage — release candidate

**Build:** `0.12.7-rc8` · **Date:** 2026-12-13 · **Rule (§17 12.2):** zero critical, zero high. Mediums documented here and in `docs/KNOWN-ISSUES.md`.

This is a triage of everything the phase reports recorded as incomplete, plus two defects found during the RC pass. It is **not** a claim that the game is bug-free — nobody has played it on hardware yet, and the verification gaps are listed separately at the bottom so they cannot be mistaken for "no bugs".

## Summary

| Severity | Open | Mitigated | Fixed |
| -------- | ---- | --------- | ----- |
| Critical | 0    | 0         | 0           |
| High     | 0    | 0         | 0           |
| Medium   | 2    | 1         | 4           |
| Low      | 4    | 1         | 3           |

**Triage decision:** no critical or high defects are known. The gate condition for 12.2 is met _for known defects only_, and the report says which classes of defect could still be hiding (hardware, long-session, audio, touch).

## Mediums

| ID      | Area    | Symptom                                                                                                                                                                                 | Status        | Closing action                                                                                                                                                             |
| ------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BUG-001 | Save    | No autosave: a tab close loses everything since the last manual save — and the tab-close guard was silent in the two cases that cost the most (a reached checkpoint, a slot deleted mid-run) | **Fixed** | Autosave stays post-slice (§12.4 is manual-only by design); the guard itself now counts checkpoints and treats a run whose slot was deleted as unsaved. 5 end-to-end tests drive the real stores, a real slot write and a real deletion (`unloadGuard.test.ts`, 12 tests); reverting the fix fails 3 of them |
| BUG-002 | UI      | A failed Continue (damaged save) only reported inside the Load panel, so the menu looked broken                                                                                         | **Fixed**     | `MenuError` renders the store's failure reason as `role="alert"` on the menu; 3 tests                                                                                      |
| BUG-003 | UI      | The menu eyebrow said "Phase 8 build" two phases later                                                                                                                                  | **Fixed**     | Copy updated to "release candidate"                                                                                                                                        |
| BUG-004 | Perf    | Zone transition time and first-entry chunk fetch were unmeasured since the Phase-10 split — the number needed DevTools throttling and a person watching | **Mitigated** | The app now times every transition itself (loading screen → first rendered frame, split into bundles/scene) and ships the numbers in the diagnostics JSON (§23.9). Still needs one run on the laptop for real values; the instrument no longer needs DevTools |
| BUG-005 | Audio   | No listening test has ever been done; mix balance is unverified                                                                                                                         | Open          | One 20-minute listen with the demo script, notes into the feedback form                                                                                                    |
| BUG-006 | Touch   | No mission has been completed with thumbs only                                                                                                                                          | Open          | One M1 run on a real device; `docs/DEVICE-MATRIX.md` row 1                                                                                                                 |
| BUG-012 | Content | The market had **no walking NPCs** — both market NPCs shipped with zero waypoints, so §19.4's "patrol holds 20 min" had nothing to test there and the "living town" read as two statues | **Fixed**     | Kuldeep walks a ten-point loop around the market square (clear of stalls, houses, bench and channel); Dhanraj stays behind his stall. The patrol soak now covers `Z2_TOWN` |

## Lows

| ID      | Area     | Symptom                                                                                                      | Status                            | Closing action |
| ------- | -------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------- | -------------- |
| BUG-007 | Art      | Item icons referenced by id but no artwork — inventory uses type glyphs                                      | Open (documented in the register) | Art pass; the register already marks the row PLACEHOLDER |
| BUG-008 | Art      | Zone props are primitive blockouts; the "kit" is data, not modelled meshes                                   | Open (by plan, Phase 3 deferred)  | Deferred phase, not a defect to chase in this slice |
| BUG-009 | Audio    | No voices; dialogue is text with subtitles                                                                   | Open (by plan)                    | Post-slice; faking a murmur track would be worse than text |
| BUG-010 | UI       | Footstep surface sampling at 4 Hz can use the previous surface for ≤250 ms after a Stone→Dirt boundary       | Open (documented)                 | Sample per footstep instead of on a timer, if it ever reads wrong |
| BUG-011 | Settings | `resolveQuality()` still returns `'medium'` for `auto` for back-compat; new code must use `tierFromSettings` | **Mitigated**                     | JSDoc says so; the helper is only used by the save-round-trip path now |
| BUG-013 | UI       | The menu footer printed a hard-coded `v0.8.0-slice` — five releases stale | **Fixed** | Version comes from `package.json` through a `__APP_VERSION__` define, so the footer and the soak report cannot drift again |
| BUG-014 | UI       | The menu footer read injected build globals directly; **Vite 5 skips `define` for dev-served modules**, so `npm run dev` would throw a ReferenceError the moment the menu rendered (production was fine) | **Fixed** | `src/utils/buildInfo.ts` is the only module allowed to touch the injected names and resolves them with `typeof`; a test reads the whole `src/` tree and fails if anything else names them |
| BUG-015 | UI       | Modal panels declared `aria-modal` but never took keyboard focus or trapped Tab — opening the pause menu left the keyboard on the game canvas, and the settings panel (rendered inside a permanently mounted switch) could never take focus at all | **Fixed** | One `useModalFocus` hook for all seven panels; focus enters on open, Tab/Shift+Tab wrap inside, innermost panel wins when dialogs nest, focus returns to the opener on close. 7 hook tests + 7 wiring tests |

## Verification gaps (not bugs, but they hide bugs)

| Gap                                                | Why it exists                                        | What would expose defects                              |
| -------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| No fps / draw-call / heap reading on real hardware | No GPU or browser in the build environment           | One sitting with the overlay on the dev laptop + phone; the diagnostics JSON carries transitions, resources and the benchmark |
| 30-minute soak never run                           | No browser here; the harness exists but a person must sit through it | `?soak=1&minutes=30`, one run per zone, send the JSON back |
| Benchmark tier stability unknown                   | Same                                                 | Run the 5 s benchmark twice per device                 |
| No touch-only mission run                          | No device                                            | `docs/DEVICE-MATRIX.md` row 1 procedure                |
| No external tester has seen the game               | Nobody else has the build yet                        | 3–5 testers with `docs/DEMO-SCRIPT.md`                 |
| Key-art screenshots missing                        | `scripts/captureKeyArt.mjs` needs Playwright + a GPU | Run the script on a GPU machine                        |
| Android/iOS thermal behaviour unknown              | No device                                            | 10-minute play, record honestly                        |

## How to file a new bug

1. Reproduce on the shared build (`share/bharatverse-0.12.7-rc8/`).
2. Number it `BUG-012` onward — never reuse an ID.
3. Severity: **Critical** = crash, data loss, or an unplayable state; **High** = a mission cannot be completed or input is lost; **Medium** = the game works but misleads or annoys; **Low** = cosmetic.
4. Record: build, zone, settings, steps, expected, actual, screenshot or overlay reading.
5. Add the row here and, if it changes what a player can do, to `docs/KNOWN-ISSUES.md`.
