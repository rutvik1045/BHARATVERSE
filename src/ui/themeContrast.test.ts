// §19.10 — contrast, measured instead of eyeballed.
//
// The criterion reads "contrast check of HUD over brightest scene (screenshot
// overlay)". A screenshot still needs a GPU, but the legibility underneath it is
// arithmetic: do the palette's text colours clear WCAG AA on the surfaces this
// CSS actually paints them on, and do the HUD labels survive a blown-out scene?
// This checks the pairs theme.css really uses, so a token or gradient edit cannot
// quietly drop below AA.
//
// What this does NOT prove: that the HUD *looks* right over the sky, and that
// nothing overlaps at 120 % scale. Those are still in docs/HARDWARE-SESSION.md.
//
// Exempt by WCAG: inactive controls (`:disabled` at 45 % opacity) and decorative
// borders.
import { describe, expect, it } from 'vitest';

import {
  colour,
  composite,
  declaration,
  lookup,
  parseColor,
  ratio,
  rule,
  stops,
  token,
  worst,
} from './themeCss';

/** AA for normal text. Large text (≥24 px, or ≥18.66 px bold) may use 3. */
const AA_NORMAL = 4.5;

describe('palette contrast, measured (§19.10)', () => {
  const bg = token('--bg');
  const panel = composite(token('--bg-panel'), bg);

  it('body text clears AA on the page background and on panels', () => {
    const pairs: [string, ReturnType<typeof token>][] = [
      ['--ink', token('--ink')],
      ['--ink-dim', token('--ink-dim')],
      ['--brass', token('--brass')],
      ['--sandstone-light', token('--sandstone-light')],
    ];
    for (const [name, colourValue] of pairs) {
      expect(ratio(colourValue, bg), `${name} on --bg`).toBeGreaterThanOrEqual(AA_NORMAL);
      expect(ratio(colourValue, panel), `${name} on --bg-panel`).toBeGreaterThanOrEqual(AA_NORMAL);
    }
    // The dark ink is for light surfaces, and the palette's light surface is sandstone.
    expect(ratio(token('--ink-dark'), token('--sandstone-light'))).toBeGreaterThanOrEqual(
      AA_NORMAL,
    );
  });

  it('plain and hovered buttons keep their labels readable', () => {
    const restBody = rule('.btn');
    const restBg = composite(parseColor(declaration(restBody, 'background')), bg);
    const restText = colour(declaration(restBody, 'color'));
    expect(ratio(restText, restBg)).toBeGreaterThanOrEqual(AA_NORMAL);

    const hoverBg = composite(
      parseColor(declaration(rule('.btn:hover:not(:disabled)'), 'background')),
      bg,
    );
    expect(ratio(restText, hoverBg)).toBeGreaterThanOrEqual(AA_NORMAL);

    // The sub-label is smaller and dimmer, which is exactly where contrast slips.
    const sub = colour(declaration(rule('.btn__sub'), 'color'));
    expect(ratio(sub, restBg)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('the primary button label clears AA over every stop of its gradient', () => {
    const primary = rule('.btn--primary');
    const label = colour(declaration(primary, 'color'));
    const restStops = stops(declaration(primary, 'background'));
    expect(restStops).toHaveLength(2);
    expect(worst(label, restStops), 'primary label').toBeGreaterThanOrEqual(AA_NORMAL);

    const hoverStops = stops(declaration(rule('.btn--primary:hover:not(:disabled)'), 'background'));
    expect(worst(label, hoverStops), 'primary label on hover').toBeGreaterThanOrEqual(AA_NORMAL);

    // The sub-label is the tighter case: it is drawn at partial alpha.
    const sub = colour(declaration(rule('.btn--primary .btn__sub'), 'color'));
    expect(worst(sub, restStops), 'primary sub-label').toBeGreaterThanOrEqual(AA_NORMAL);
    expect(worst(sub, hoverStops), 'primary sub-label on hover').toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('HUD labels stay readable over a blown-out scene', () => {
    // Each label sits on its own scrim, so compositing that scrim over pure white
    // is the worst a scene can do. If it holds there, it holds everywhere — which
    // is what turns this criterion from "someone looks at a screenshot" into a
    // check that runs on every commit.
    const white = parseColor('#ffffff');
    for (const selector of ['.hud__zone', '.hud__hint', '.hud__build', '.level-chip']) {
      const scrimOnWhite = composite(lookup(selector, 'background'), white);
      const text = lookup(selector, 'color');
      const measured = ratio(text, scrimOnWhite);
      expect(measured, `${selector} over a white scene`).toBeGreaterThanOrEqual(AA_NORMAL);
    }

    // The XP counter is transparent itself and borrows the chip it sits in.
    const chip = composite(lookup('.level-chip', 'background'), white);
    expect(
      ratio(lookup('.level-chip__xp', 'color'), chip),
      '.level-chip__xp over a white scene',
    ).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('the high-contrast toggle only ever improves contrast', () => {
    // `.app.is-contrast` re-declares a few tokens. A toggle that is supposed to
    // help must not be able to *lower* a ratio, so the override is measured the
    // same way the defaults were, and compared against them.
    const body = rule('.app.is-contrast');
    const overrides = new Map<string, string>();
    for (const match of body.matchAll(/(--[a-z-]+)\s*:\s*([^;]+);/g)) {
      overrides.set(match[1], match[2].trim());
    }
    expect(overrides.has('--ink-dim')).toBe(true);
    expect(overrides.has('--bg-panel')).toBe(true);

    const dimInk = parseColor(overrides.get('--ink-dim')!);
    const darkPanel = composite(parseColor(overrides.get('--bg-panel')!), bg);
    const highContrast = ratio(dimInk, darkPanel);
    expect(highContrast, 'ink-dim on the high-contrast panel').toBeGreaterThanOrEqual(AA_NORMAL);
    expect(highContrast).toBeGreaterThan(ratio(token('--ink-dim'), panel));
  });

  it('disabled controls are exempt, and that is the only exemption', () => {
    // WCAG 1.4.3 excludes inactive components; the CSS dims them to 45 % on
    // purpose. Naming it here means a later reader does not "fix" the opacity and
    // accidentally darken the whole button set. Every other pair is asserted above.
    expect(declaration(rule('.btn:disabled'), 'opacity')).toBe('0.45');
  });
});
