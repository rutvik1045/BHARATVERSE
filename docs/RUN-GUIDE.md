# Run guide — `0.12.9-rc10`

For testers. Ten minutes to a playable build; no account, no installer, no network calls after load.

## 1. Play the shared build

```bash
cd share/bharatverse-0.12.7-rc8
python3 -m http.server 8080      # or: npx serve .
```

Open `http://localhost:8080` in Chrome, Edge or Firefox. A local server is required — opening
`index.html` from disk will not load the modules.

## 2. Or build it yourself

```bash
npm install
npm run dev            # http://localhost:5173 (hot reload)
npm run build:share    # production build + share folder
```

## 3. Controls

| Action                     | Desktop                                  | Touch                                  |
| -------------------------- | ---------------------------------------- | -------------------------------------- |
| Move                       | `W A S D` / arrows                       | floating stick, lower-left quadrant    |
| Camera                     | drag / wheel to zoom                     | drag anywhere on the right             |
| Sprint                     | `Shift` (toggle by default)              | —                                      |
| Jump                       | `Space`                                  | Jump                                   |
| Light attack               | left click / `F`                         | Attack                                 |
| Heavy attack               | hold click ≥0.35 s / `H`                 | —                                      |
| Block                      | hold right mouse / `C`                   | Block                                  |
| Dodge                      | `Q`                                      | Dodge                                  |
| Talk / interact            | `E`                                      | Talk (only when something is in reach) |
| Dialogue                   | `E` / `Space`, `1–4` choose, `Esc` leave | tap                                    |
| Pause                      | `Esc`                                    | II above the stick                     |
| Missions / Inventory / Map | `J` / `Tab` / `M`                        | via pause                              |
| Performance overlay        | `F3`                                     | Settings → Advanced                    |
| Mirror the touch layout    | Settings → Controls                      | same                                   |

## 4. What to try first

1. **New game** → walk to the gate, talk to the first villager.
2. Pause → **Missions** → track _The Sealed Letter_ (M1).
3. Fight one Scavenger: block one hit, dodge one, then kill it.
4. Pause → **Save**. Reload the page → **Continue** — you should be where you saved.
5. Settings → Display → switch _Low_ → _High_; Settings → Audio → pull every slider to zero, then back.

## 5. Troubleshooting

| Symptom                       | Fix                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Black screen, console 404s    | You opened `index.html` directly. Serve the folder over HTTP.                                                                   |
| No sound                      | Browsers start audio on the first click or key press. Click once, then check Settings → Audio.                                  |
| "Preparing scene" for a while | The engine chunk (~780 kB gzip) is fetched on first entry. On a slow link this takes a few seconds.                             |
| Very low fps                  | Settings → Display → _Low_. The overlay (`F3`) shows what the game thinks is happening.                                         |
| Touch controls missing        | They only appear on touch-capable devices (coarse pointer). A desktop browser with a touchscreen may need DevTools device mode. |
| Save refused                  | Dialogue open or hostile within 20 m — the reason is printed on the save screen.                                                |
| Continue does nothing         | The menu now prints why (damaged save, wrong version). The Load panel has the detail.                                           |
| Progress lost on reload       | No autosave. Save before you close the tab; the browser warns if you have unsaved progress (a new checkpoint counts).           |

## 6. The 30-minute soak (optional — needs 30 quiet minutes)

If you can leave the game running, this is the single most useful test you can do for performance.

1. Open the build with `?soak=1&minutes=30` on the end of the URL (e.g. `…/index.html?soak=1&minutes=30`).
2. Press `F3`. The overlay gains a **soak** line: elapsed/target minutes while it runs, then a verdict.
3. Play normally for a while — walk the market, start one fight, open the pause menu — then let it sit.
4. At the target the session stops by itself. The overlay shows **PASS**, **FAIL** or **INCOMPLETE**, and a
   **Download soak report (JSON)** button appears. Send that file back with the feedback form.
5. If you stop early, the report says `incomplete` — that is still useful, just say so.

Even without a soak, `F3` has **Download diagnostics (JSON)**: zone-load times, the chunks the page
fetched (size and duration), the last benchmark tier, the quality tier and the device. If something
feels slow, that file plus one sentence is worth more than a screenshot. Send it back unchanged — the
maintainer runs `npm run evidence:ingest` on it and it becomes a row in
`docs/test-reports/DEVICE-EVIDENCE.md`.

`PASS` means: it ran the full target, JS heap grew ≤15%, the heap went **down** at least once (so the
browser really collected memory), and median fps stayed ≥27. Heap readings need Chrome or Edge — Firefox
and Safari hide the API, and the report says `skipped` rather than inventing a number.

## 7. Reporting

Use `docs/FEEDBACK-FORM.md` (5 questions). If you hit a bug, note: build (`0.12.9-rc10`), zone,
settings, steps, expected, actual, and the `F3` overlay numbers if it is a performance issue.
There is no telemetry — nothing is sent anywhere.
