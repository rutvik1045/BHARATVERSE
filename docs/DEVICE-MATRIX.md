# Device matrix — Phase 11

**Status: NOT RUN.** This file records what must be measured and what the code predicts. Every
result cell is empty on purpose — a filled cell without a device behind it would be a lie, and the
project's honesty rule (§18) does not allow one.

Run these on hardware, write the numbers in, and copy the summary into `docs/test-reports/PHASE-11.md`.

**Scope note (2026-12-13).** The owner signed off a **PC-first** shipping target with Android flagged as a
beta — gate 11.G's own alternative, recorded in `docs/test-reports/PHASE-11.md`. The decision fills in no
cell below and lowers no bar: these rows are still what a real device run has to produce before Android
stops being a beta.

## How to run a row

1. `npm run build:share` (or open the dev server for a quick check) and load the build on the device.
2. Open the game, `F3` for the overlay (long-press on touch: Settings → Advanced → Dev overlay).
3. Load **market** (`Z2_TOWN`) from the dev-zone row on the main menu.
4. Play for 3 minutes: walk, talk to one NPC, start one fight, open pause once.
5. Record: median fps, worst fps, draw calls, triangles, texture MB, JS heap, memory line, and
   whether the overlay ever shows red.
6. Complete M1 (_The Sealed Letter_) with thumbs only; note anything that forced a keyboard.
7. Screenshot the overlay and the touch layout; attach to the report.

## Rows

| #   | Device / environment                            | Kind      | Expected tier | DPR × scale   | Result  |
| --- | ----------------------------------------------- | --------- | ------------- | ------------- | ------- |
| 1   | _owner's Android device — fill model, SoC, RAM_ | real      | low           | ≤ 1.5 × 0.7   | not run |
| 2   | Chrome DevTools — Pixel 7, 412×915, DPR 2.625   | emulation | low           | ≤ 1.5 × 0.7   | not run |
| 3   | Chrome DevTools — Moto G4, 360×640, DPR 3       | emulation | low           | ≤ 1.5 × 0.7   | not run |
| 4   | Chrome DevTools — iPad Air, 820×1180, DPR 2     | emulation | low           | ≤ 1.5 × 0.7   | not run |
| 5   | iOS Safari (iPhone, current)                    | real      | low           | ≤ 1.5 × 0.7   | not run |
| 6   | Windows laptop, integrated graphics, 1920×1080  | real      | medium/high   | ≤ 2 × 0.9–1.0 | not run |

Emulation rows are labelled **emulation** everywhere they are cited — desktop CPU performance in
DevTools device mode says nothing about a phone's thermal budget.

## What the code predicts (not measurements)

| Metric                        | Expected                              | Why                                      |
| ----------------------------- | ------------------------------------- | ---------------------------------------- |
| Startup JS                    | ~336 kB gzip                          | Phase 10 measurement of the build output |
| Game chunk                    | ~782 kB gzip (fetched on scene entry) | Phase 10 measurement                     |
| Draw calls per zone           | 5–7                                   | `npm run perf:report` from content data  |
| Triangles per zone            | 168–324                               | same                                     |
| Point lights                  | 0 on low                              | `QUALITY_PROFILES.low`                   |
| Backing store on a 2.6× phone | 1.05×                                 | `backingScale(2.6, 0.7, 1.5)`            |
| Memory budget shown           | 700 MB handheld / 1.6 GB PC           | `profileForDevice()`                     |
| Touch reach                   | 54–184 px from the thumb corner       | `touch/layout.ts` on four viewports      |

## Checks that need eyes, not just numbers

- **Safe areas:** does the stick clear the gesture bar on a notched phone? The layout reads
  `env(safe-area-inset-*)`; this is the one path that cannot be exercised off-device.
- **Mirrored layout:** with _Settings → Controls → Mirrored touch controls_, does the camera drag
  zone switch sides too (it should — both read `mirrorTouch`)?
- **Floating stick:** touch anywhere in the lower quadrant on the pad's side; the base should jump
  under the thumb and return to rest on release.
- **Interact:** the Talk button must appear only with a prompt and must never sit under the thumb
  mid-swing.
- **Lockout:** tapping Attack twice quickly must queue one swing, not two.
- **Install:** does the PWA install prompt appear (Chrome, HTTPS or localhost)? Does the installed
  app open fullscreen and landscape? Does audio start on the first tap in standalone mode?
- **Offline:** with the installed app open and the network dropped, does a reload still reach the
  menu (navigation fallback)?
- **Suspend:** background the app mid-fight for 30 s and return — no stuck inputs, no audio burst.

## Follow-ups if a row fails

| Symptom                        | First thing to try                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| < 27 fps median                | Confirm the overlay says `low`; if not, force it and re-measure before changing code        |
| Memory line red                | Check texture MB first (`textureStats`), then heap after a zone change (dispose test)       |
| Stick fights the camera        | Verify `mirrorTouch` matches the side being used; both the UI and `InputController` read it |
| Audio silent in standalone PWA | Check `audioStore.status`; iOS may need the gesture on a real element, not the canvas       |
| Install prompt missing         | Serve over HTTPS, confirm `manifest.webmanifest` + SW 200 and the icons resolve             |
