# Phase 11 report — Android / handheld

**Date:** 2026-12-13 · **Build:** `0.11.0-slice` (branch `arena/2826f478-bharatverse`, base `3678d12`) · **GDD:** v2.0 §17 Phase 11, §8.3, §9.2, §15.1 (Android column), §19.8
**Author:** implementation pass (AI-assisted, per §20)

## Delivered against the task table

| Task     | Deliverable                                                                                       | State                                                                                                                                                                                                                                                                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 11.1     | Touch layout final (§8.3) + ergonomics test (one-handed camera reach, button gaps)                | Done **in geometry and tests**: one `TOUCH_SPEC` table (stick 120, Attack 76, Dodge/Jump/Block 60, Interact 56, gap 8), floating stick that lands under the thumb anywhere in its quadrant (§9.2), mirrored option, contextual interact, pressed/disabled/lockout states, gesture zones so the pad never drags the camera. 8 layout tests + 11 component tests                |
| 11.2     | Low tier on device; render scale/DPR caps; resolve top 5 mobile costs                             | Done **as rules**: handheld detection (UA + touch/hover fallback for iPad's desktop UA), DPR capped at 1.5, render scale band 0.5–0.7, `autoTier` defaults to `low`, memory ceiling 700 MB surfaced in the overlay. No device has run it                                                                                                                                      |
| 11.3     | Wrapper packaging (license-checked tool at adoption); app icons/splash from palette               | Done **as a PWA**: manifest (fullscreen, landscape, palette colours), three icons generated from the §10.6 palette by `npm run gen:icons` (no image library, no download), service worker that caches only hashed assets and keeps navigations network-first, iOS meta tags, register rows + credits. Capacitor remains the documented next step if a store package is needed |
| 11.4     | Device test matrix recorded (real device + 2 browser emulations — labelled honestly as emulation) | **Partly.** `docs/DEVICE-MATRIX.md` records the plan, the emulation configs and the expected numbers; every result cell says **not run**. No device, no browser and no GPU exist in this environment                                                                                                                                                                          |
| **11.G** | Gate: ≥27 fps median in the market zone, ≤700 MB memory, touch combat completable for M1–M3       | **Closed by the gate's own alternative, on the owner's sign-off (2026-12-13): PC-first shipping target, Android flagged beta.** Not met by measurement — fps, memory and a thumbs-only mission run are still unmeasured, and the decision record below says exactly that            |

## Gate evidence — what was actually run

| Check                      | Result                                                                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx tsc -b --noEmit`      | clean                                                                                                                                                                                               |
| `npm run lint`             | clean                                                                                                                                                                                               |
| `npx vitest run`           | **291 tests / 37 files pass** (Phase 10 baseline: 248 / 30)                                                                                                                                         |
| `npm run validate:content` | 10/10                                                                                                                                                                                               |
| `npm run gen:credits`      | "11 files registered, 3 procedural rows, 1:1 check passed"                                                                                                                                          |
| `npm run perf:report`      | all 5 zones within the static budget                                                                                                                                                                |
| `npm run build`            | success — index 173 kB (54 kB gzip) + `vendor-react` 305 kB (92 kB gzip) + `vendor-three` 721 kB (190 kB gzip); CSS 32 kB (7.8 kB gzip)                                                             |
| `npm run build:share`      | `share/bharatverse-0.11.0-slice` 3.6 MB; `dist/` now also carries `manifest.webmanifest`, `sw.js` and three icons                                                                                   |
| Dev server                 | `/`, `/src/ui/TouchControls.tsx`, `/src/game/perf/device.ts`, `/src/ui/touch/layout.ts`, `/manifest.webmanifest`, `/sw.js`, `/assets/icons/app-192.png`, `/src/game/input/touchBridge.ts` — all 200 |

Startup payload grew by 2.6 kB gzip (334 → **336 kB**) for the entire touch, device and memory layer.

## Touch layout, measured from the geometry

Every device below clears the 48 px floor and the 8 px gap rule; reach is measured from the thumb's resting corner.

| Viewport                | Nearest target (Attack) | Farthest (Interact) | Min gap | Cluster top         |
| ----------------------- | ----------------------- | ------------------- | ------- | ------------------- |
| 390×844 (Pixel-class)   | 54 px                   | 184 px              | 8.0 px  | 596 px (71 % down)  |
| 360×640 (small Android) | 54 px                   | 184 px              | 8.0 px  | 408 px (64 % down)  |
| 412×915 (tall)          | 54 px                   | 184 px              | 8.0 px  | 663 px (72 % down)  |
| 800×1280 (tablet)       | 54 px                   | 184 px              | 8.0 px  | 1032 px (81 % down) |

The cluster is bottom-anchored by construction, so it never collides with the top-right mini-map (asserted at > 55 % of viewport height on all four).

## Device rules (§15.1 Android column)

| Rule               | Implementation                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Handheld detection | mobile UA, or coarse pointer + 1–2 touch points (catches iPadOS reporting a desktop UA); a 10-point touchscreen laptop stays desktop |
| DPR cap            | 1.5 handheld / 2 desktop, applied before render scale (`backingScale`) — a 2.6× phone renders at 1.05×, not 2.6×                     |
| Render scale       | 0.5–0.7 handheld (store clamps on write, slider max follows the device)                                                              |
| Default tier       | `low` on handheld — shadows off, 0 point lights, no AA, no post FX, fog ×0.7, FX ×0.5                                                |
| Memory ceiling     | 700 MB handheld / 1.6 GB PC, shown as "used / budget · headroom" in the overlay, red when over                                       |

## The wrapper (§17 11.3)

- `public/manifest.webmanifest` — fullscreen, landscape, `#2B2320` theme, `#140F0D` background, 192/512/maskable icons.
- `npm run gen:icons` — writes the three PNGs from the palette with a hand-rolled PNG encoder (zlib + CRC32). 1.6 KB / 4.7 KB / 4.6 KB, registered 1:1 in `docs/ASSET_LICENSES.md` and therefore present in the Credits screen via generated credits.
- `public/sw.js` — versioned shell cache; hashed `/assets/*-<hash>.js|css` are cache-first (they cannot go stale), navigations are network-first with an `/index.html` fallback, everything else passes through. No remote imports.
- Registration is `import.meta.env.PROD` only, so Vite's dev module graph is never cached.
- Capacitor (MIT, ₹0) is documented as the path to a store-installable package; nothing was installed, so nothing is claimed.

## Verified properties (tests, not hardware)

| Property                                                                                                                                                        | Evidence                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Spec sizes, 48 px floor, 8 px gaps, in-bounds, reach ≤ 240, mirror symmetry, safe-area insets, NaN viewports                                                    | 8 layout tests over four viewports                            |
| Touch UI renders only on coarse pointers; contextual Talk; disabled Block at 0 stamina; winded flag; press lockout; floating stick; no stick steal from buttons | 11 jsdom component tests                                      |
| Every touch event maps to one handler; multi-touch ordering; teardown removes all listeners; injected bus                                                       | 5 bridge tests                                                |
| Touch attack lands exactly 10 damage in the real arena; touch block holds through a windup; disposed bridge is inert                                            | 3 headless Rapier smoke tests                                 |
| DPR/render-scale caps, iPad-UA detection, touchscreen laptops, nonsense values                                                                                  | 7 device tests                                                |
| Memory verdict, breach formatting, zero budget, NaN readings                                                                                                    | 4 memory tests                                                |
| Manifest fields, icon files exist at the declared size, HTML links, SW same-origin policy and PROD-only registration                                            | 5 PWA tests                                                   |
| Register ↔ files 1:1 with icons included                                                                                                                        | existing asset-register suite (updated: 8 textures + 3 icons) |

## Honest gaps

1. **No device has run this build.** There is no phone, no browser and no GPU in the environment. The 27 fps / 700 MB half of gate 11.G is therefore open, and the report does not colour it green.
2. **Emulation was configured, not executed.** `docs/DEVICE-MATRIX.md` lists the exact Chrome DevTools presets and expected numbers; all result cells are "not run".
3. **Safe-area insets are unverified.** The geometry reads `env(safe-area-inset-*)` through CSS variables, but nothing has confirmed those resolve correctly on a notched device; jsdom reports zero, so tests can only prove the maths.
4. **No mission was completed by touch.** Touch combat is proven at the input level (attack damage, block, dodge queue) and the mission runtime is proven separately; the _combination_ — M1–M3 played with thumbs — has never happened.
5. **iOS is untested**, including the audio unlock inside a standalone PWA and the missing fullscreen promise for `apple-mobile-web-app-capable`.
6. **The wrapper is a PWA, not a store package.** No APK, no signing, no icons for the Play Console, no `assetlinks.json`.
7. **Landscape is a manifest preference**, not a lock — Android may ignore it, and no orientation-change behaviour has been seen.
8. **Battery, thermal throttling and suspend/resume** are unmeasured (the audio suspend path is tested, the device path is not).
9. **No haptics**, no gamepad, and no more than two simultaneous pointers tested.
10. **The lockout rings are input debounces**, not the combat FSM's real cooldown; they exist so one resting thumb cannot queue an action every frame.

## Recommendation for gate 11.G

Ship **PC-first, Android beta flagged** (the gate's own alternative):

- PC: automated gates green, budgets computed, no fps reading either — the Phase 10 caveat stands.
- Android: installable PWA, low tier by default, DPR and render-scale caps, touch combat wired and tested headlessly. It is a _credible_ beta, not a certified target.
- What would close 11.G properly: one real device run of the market zone reading median fps and overlay memory, plus one M1–M3 play-through with thumbs. Both are one sitting on hardware.

## Gate 11.G decision record — owner sign-off, 2026-12-13

**Decision.** The vertical slice ships **PC-first**. Android ships as a **flagged beta**: an installable
PWA, low tier by default, DPR and render-scale caps, touch combat wired and tested headlessly — with every
device claim still labelled unverified.

**Who decided.** The project owner, asked directly and answering "sign off PC-first". The agent did not
close this gate on its own; §23.10 permits the decision, it does not let the implementer make it.

**What this does and does not mean.**

- It _is_ a legitimate close of 11.G: the gate's text explicitly accepts "a documented explicit decision
  to ship PC-first with Android beta flagged".
- It _is not_ evidence that the Android build runs at 27 fps, that memory fits inside 700 MB, or that
  M1–M3 are completable with thumbs. Those numbers still do not exist, and nothing in this repository
  claims otherwise.
- The gap is listed for players in `docs/KNOWN-ISSUES.md` ("PC-first") and for testers in
  `docs/DEVICE-MATRIX.md`, whose result cells still read **not run**.
- What would upgrade Android from beta to a supported target: one real-device sitting reading median fps
  and overlay memory in the market zone, plus one M1–M3 play-through with thumbs.
- Gate **10.G** (the PC laptop tier) is untouched by this decision and stays open: bytes and static
  budgets pass, wall-clock fps and cold-load seconds still need the laptop.

## What Phase 12 must not break

- `TOUCH_SPEC` is the only place touch sizes live; CSS must not reintroduce fixed button sizes.
- All touch events go through `attachTouchBridge`; a second listener set is a bug.
- `profileForDevice()` owns DPR/render-scale/memory caps; do not hardcode 1.5 or 0.7 elsewhere.
- The service worker must keep hashed assets cache-first and navigations network-first, or a deploy strands players on an old build.
- `scripts/genIcons.mjs` + `docs/ASSET_LICENSES.md` must stay in step; credits are generated, never hand-edited.
- The manifest and every icon must keep existing — the PWA tests fail if they drift.
