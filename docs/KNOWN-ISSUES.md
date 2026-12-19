# Known issues — `0.12.9-rc10`

Written for players and testers, not for the repository. Every item here is real and was
deliberately left in the slice; none of them is a surprise the build hides.

## Before you start

- **No autosave.** Save from the pause menu (or the Save screen). The game warns before you close
  the tab if you have unsaved progress — a checkpoint you just reached, or a run whose save slot you
  deleted, counts too — but it cannot save for you. If the warning appears, save before you leave.
- **One save slot.** New game overwrites slot 1 after a confirmation.
- **PC-first.** The shipping target for this slice is the desktop browser, the platform the automated
  gates run on. Android is a **flagged beta**: installable, low tier by default, touch controls wired
  and tested headlessly — but no phone has ever run it, so treat every touch and performance claim as
  unverified (see below and `docs/DEVICE-MATRIX.md`).
- **No installers.** It is a web build: open it in a browser, or install it from Chrome's address bar.

## Things that are missing on purpose

| Missing                        | Why                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| Character art                  | Zones and the player are procedural blockout geometry. The rigged mesh is a later phase. |
| Voices                         | Dialogue is text with subtitles; all sound is synthesised at runtime.                    |
| Equipment, selling, item drops | The inventory screens say so instead of offering dead buttons.                           |
| Key rebinding                  | One binding table exists; the remap screen does not.                                     |
| Lock-on camera                 | Declared in the input map, hidden from players until it exists.                          |
| Localisation                   | English only. Devanagari/Gujarati need licensed fonts before they can ship.              |
| Exit button                    | A web page cannot reliably close itself; the menu says so.                               |

## Behaviour worth knowing

- **Combat is frame-data driven.** A light attack only damages in its active window. Spamming the
  button queues one swing at a time.
- **Save is blocked** while a dialogue is open or a hostile is within 20 m. The save screen prints
  the reason rather than greying out a button with no explanation.
- **Contrast is measured, not eyeballed.** Every text colour in the interface is checked against the
  surface it sits on, and the HUD labels each carry a dark backing so a bright sky cannot wash them out.
  `0.12.8-rc9` fixed the primary button (it measured 3.55:1 before) and the three HUD labels that sat
  straight on the scene. What it cannot check is whether anything *overlaps* at 120 % — that needs a
  screen, so see below.
- **Subtitles** come in S/M/L. Large is 20.8 px at 1080p (25 px at the 120 % UI scale), on a light panel
  that measures 9.9:1 for dialogue and 4.8:1 for the speaker label. The sizes are enforced by a test;
  whether they *read* well over a moving scene is still a person's call.
- **UI scale** goes to 120 % in Settings → Display. Every font size follows it; the HUD bar stops
  growing at 42 % of the window width.
- **The keyboard stays inside panels.** Opening pause, inventory, map, missions, save or settings moves
  focus into that panel; Tab and Shift+Tab cycle within it, Esc closes one level, and focus goes back to
  where you were. Before `0.12.7-rc8` it did not, and a keyboard-only player could not reach the buttons.
- **Panels pause the world.** Opening the pause menu stops the simulation; nothing decays while you
  read missions.
- **Sprint and block** can be hold or toggle (Settings → Controls).
- **Quality presets** change real knobs (render scale, shadows, fog, lights, FX). _Auto_ runs a 5 s
  measurement and asks before applying anything.
- **Handhelds** start on _Low_, cap DPR at 1.5 and render scale at 0.7.
- **Mirrored touch layout** is in Settings → Controls for left-handed play.

## Not yet verified (testers: this is where bugs probably are)

| Area          | What has not been checked                                             |
| ------------- | --------------------------------------------------------------------- |
| Performance   | No fps, memory or draw-call reading has been taken on real hardware   |
| Long sessions | The 30-minute soak has a harness (`?soak=1&minutes=30`) but has not been run |
| Touch         | No mission has been completed with thumbs only; safe areas unverified |
| Audio         | Nobody has listened to the mix                                        |
| Installation  | The installed (PWA) app has not been opened on a real phone           |
| Accessibility | Checked in code and CSS — measured contrast, a 120 % scale audit and subtitle pixel sizes — but not with assistive technology, users, or a screenshot at 120 % |

If you hit something broken, use `docs/FEEDBACK-FORM.md` — there is no telemetry, so your notes are
the only signal the project gets.
