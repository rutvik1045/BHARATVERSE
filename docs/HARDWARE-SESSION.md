# Hardware session — the one sitting that closes the gaps

Everything this project still owes needs the same three things: a machine with a GPU, half an hour of
quiet, and someone willing to write down what happened. This page is that session in order. It exists
because "run it on hardware" was doing too much work as an instruction, and because eight phase gates
and seven of the ten §23 criteria are waiting on steps below.

**Nothing on this page has been done yet.** The table at the bottom is empty, and it stays empty until
the JSON comes back — that is the whole design.

## Before you sit down

| Check | Why |
| ----- | --- |
| `npm run build:share` on the dev machine | Produces `share/bharatverse-<version>/`, the build under test |
| Chrome or Edge on the machine under test | Only these expose `performance.memory`; on Firefox/Safari the soak reports `skipped` heap checks |
| A stopwatch or phone timer | For the cold-load number; the app cannot time the first paint before it boots |
| `docs/DEMO-SCRIPT.md` open | The 20-minute route the testers follow; the same route makes runs comparable |
| The build served over HTTP | `npx serve share/bharatverse-<version>` or any static server — `file://` breaks module loading |

Record the hardware first: CPU/GPU model, RAM, OS build, screen resolution, browser version. A number
without a machine beside it is an anecdote.

## 1. Cold load (10.G, §23 #1) — 10 minutes

1. Close every other tab. Empty the browser cache for the origin.
2. Start the timer, open the build, stop it **when the main menu is interactive** — that is the
   criterion's "gameplay input", not the loading screen.
3. Press Start/Continue, and time again until the zone is walkable. The second number is the zone
   transition and the app also records it.
4. Write both into `docs/test-reports/PHASE-12.md` criterion 1.

Target: cold launch → gameplay input ≤ 12 s (§23 #1).

## 2. The benchmark, twice (10.G) — 2 minutes

Settings → Display → **Run 5 s benchmark**. Run it twice, note both tier suggestions. If they disagree,
that disagreement is the finding — write it down rather than picking the kinder one.

## 3. Zone transitions (BUG-004) — 5 minutes

Walk the five zones once each: gate → market → riverfront → range → arena. Press `F3` and read the
**zone load** line after the last one, then use **Download diagnostics (JSON)**. The file carries every
transition with its bundle/scene split and the resource timings the browser measured.

If any transition is over 3 s, note which zone and whether the cache was warm.

## 4. The market soak (10.G, §19.8) — 35 minutes

1. Open the build with `?soak=1&minutes=30`, load the **market**, press `F3`, and play normally for a few
   minutes — one fight, one conversation — then leave it running, in the foreground tab.
2. Do not interact at the end. At the target the session stops itself and the overlay shows
   **PASS / FAIL / INCOMPLETE** with a **Download soak report (JSON)** button.
3. Save both JSON files somewhere they will not be lost.

If you only have 10 minutes, `?minutes=10` still produces an honest `INCOMPLETE` with real heap numbers —
useful, but it does not close anything.

## 5. Three missions by hand (7.G, §23 #6) — 45 minutes

Play M1, M2 and M3 start to finish with `docs/DEMO-SCRIPT.md` beside you. Save between them, and once
mid-mission. Note anything that made you stop reading the screen: that is the feel sheet (§23 #3, 2.G).

Set **Subtitles → Large** for one of the three and read a full node at midday in the market, then again
after dusk. The size is verified (20.8 px at 1080p, 25 px at 120 %); whether it reads comfortably over a
moving bright scene is §19.10's remaining half.

## 6. Screens and loading (8.G) — 30 minutes

At 1920×1080, 1366×768 and — in DevTools device mode — 915×412: open every screen, confirm no overlapping
buttons, 48 px targets on touch, safe-area insets where the notch would be. Then throttle the network to
Fast 3G and reload once: the loading screen must show real progress, not a spinner.

While each screen is open, set **Settings → Display → UI scale 120 %** and look again. Contrast and
scale-awareness are measured by tests (`themeContrast.test.ts`, `themeScale.test.ts`), so do **not**
hunt for illegible text; look for the thing arithmetic cannot see — a label that now overlaps the
element beside it, a panel whose last row falls off the bottom, a HUD chip that collides with the
zone name. Same check for the HUD in each zone at midday: the labels carry their own scrim, so the
question is placement, not legibility.

## 7. Save round trip (7.G) — 5 minutes

Save, close the tab (the warning should ask you to confirm), reopen, Continue. Position, flags, mission
stage, coins and playtime must all come back. Then damage the slot in DevTools (`localStorage`) and
confirm the menu says why Continue failed instead of doing nothing.

## 8. Ears (9.G, BUG-005) — 20 minutes

Headphones, `docs/DEMO-SCRIPT.md`, and one pass through a conversation and a fight. The two things written
down as automated that need a human: does dialogue duck the music, and can you hear a hit land?

## 9. Thumbs, if a phone is in reach (6.G, BUG-006, §23 #8) — 40 minutes

`docs/DEVICE-MATRIX.md` row 1. Low tier by default, DPR capped, render scale 0.7. Play M1 with thumbs only
and note every moment you reached for a keyboard — those are the real touch defects.

## 10. File the evidence — 5 minutes

```bash
npm run evidence:ingest -- ~/Downloads/bharatverse-diagnostics-*.json          # dry run
npm run evidence:ingest -- ~/Downloads/bharatverse-diagnostics-*.json --write  # records rows
npm run evidence:ingest -- ~/Downloads/bharatverse-soak-*.json --write
```

Rows land in `docs/test-reports/DEVICE-EVIDENCE.md`, newest first. A file that fails validation is
rejected with a reason and leaves no row — if that happens, send the original anyway; the rejection is
information too.

Then update the claims that the numbers now support, and **only those**:

| Evidence | What it lets you change |
| -------- | ----------------------- |
| Cold load seconds | §23 #1, criterion row 1 in `PHASE-12.md` |
| Benchmark twice | 10.G tier stability, `docs/DEVICE-MATRIX.md` |
| Transition JSON | BUG-004 → Fixed, `PHASE-12.md` |
| Soak PASS | §19.8 and 10.G's "soak report attached" |
| Three missions by hand | 7.G, §23 #3 and #6 |
| Screens at 3 sizes | 8.G (now including the 120 % overlap pass) |
| Save round trip | §23 #7 |
| Ears | 9.G, BUG-005 → Fixed |
| Thumbs | 6.G device half, BUG-006 → Fixed |

## What this session does not close

- **§23 #9 (external tester)** — still needs people who did not build this. Kit: `docs/RUN-GUIDE.md`,
  `docs/DEMO-SCRIPT.md`, `docs/FEEDBACK-FORM.md`.
- **Key art** — `npm run art:keyart` needs Playwright and a GPU; on this machine it is still the case that
  no key-art screenshot exists, and none will be composited.
- **12.G** — the release gate closes only after the rows above exist and the decision to ship is made.

## Session log

Fill this in as you go. One row per sitting; paste the numbered steps you actually completed.

| Date | Machine | Steps done | Blocks closed | Notes |
| ---- | ------- | ---------- | ------------- | ----- |
| —    | —       | —          | *nothing yet* | —     |
