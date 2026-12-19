# Demo script — 20 minutes, unguided

For an external tester with the build open. Read this once, then play. The point is to find out
where the game misleads you — not to be polite about it.

**Setup:** `share/bharatverse-0.12.2-rc3/` served locally, desktop browser, headphones, one window
at 1920×1080 (or your laptop's default). No developer sitting beside you.

| Time | Step                                                                                                                 | What we are testing                                                   |
| ---- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 0:00 | Cold-load the page. Time it: first click to the menu.                                                                | Load time, first impression, whether the dusk shot reads as a place   |
| 0:02 | **New game**. Do not read the controls first — feel your way for 60 s.                                               | Discoverability. Note the first moment you were unsure what to press. |
| 0:05 | Walk from the gate into the market. Talk to two villagers.                                                           | Movement feel, camera comfort, whether NPCs feel alive or decorative  |
| 0:08 | Take on _The Sealed Letter_ (M1) and complete it.                                                                    | Objective clarity, tracker readability, whether the reward lands      |
| 0:12 | Start one fight on purpose. Block one hit, dodge one, die once if you can.                                           | Combat readability: windups, feedback, death and restart              |
| 0:15 | Pause → **Save**, reload the browser, **Continue**.                                                                  | Save integrity and whether "Continue" is where you expect             |
| 0:17 | Open Settings: switch the quality preset, change subtitle size, try mirrored touch layout if you have a touchscreen. | Whether settings apply live and whether anything breaks               |
| 0:19 | Close the tab mid-game without saving.                                                                               | Whether the browser warns you                                         |
| 0:20 | Fill in `docs/FEEDBACK-FORM.md`.                                                                                     | The actual signal                                                     |

## Do not do these

- Do not skip the gate→market walk to "save time"; that walk is the slice.
- Do not play on a device with a 5-minute battery timer.
- Do not read the phase reports first. Your ignorance is the test.

## Timing to record

| Event                           | Your time |
| ------------------------------- | --------- |
| Cold load → menu                |           |
| Menu → gameplay input           |           |
| Gate → market on foot           |           |
| M1 start → completion           |           |
| Any moment you were stuck >30 s |           |

## What counts as a failure (report even if you finish anyway)

- A mission objective that never updates, or completes twice.
- Being unable to leave a dialogue.
- A save that does not restore you where you saved.
- Combat where a hit lands with no readable windup, or you cannot act for >1 s without explanation.
- Any crash, freeze, or black screen.
