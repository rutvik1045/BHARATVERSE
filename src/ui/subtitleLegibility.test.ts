// §19.10 — "subtitle size Large readable at 1080p".
//
// "Readable" was standing in for a measurement. Half of it is arithmetic: the
// dialogue text is sized in rem, the root is `16px * --ui-scale`, so every size
// option has a pixel value at 1080p and at the 120 % scale. The other half — is
// it actually pleasant to read over a moving scene — still needs eyes.
//
// The floors below are the project's own, fixed here so they cannot drift:
//   Small  ≥ 14 px   (the smallest we will call a subtitle)
//   Medium ≥ 16 px   (body size)
//   Large  ≥ 20 px   (a quarter larger than body; the common minimum for
//                     on-screen captions at 1080p)
// At the 120 % UI scale every one of those multiplies by 1.2, so Large must
// reach 24 px.
import { describe, expect, it } from 'vitest';

import { CSS, composite, declaration, parseColor, ratio, rule, stops, token } from './themeCss';

/** Root is `calc(16px * var(--ui-scale, 1))`; the tests below read that 16. */
function rootPx(): number {
  const match = /calc\(\s*([\d.]+)px\s*\*\s*var\(--ui-scale/.exec(
    declaration(rule('body'), 'font-size'),
  );
  if (!match) throw new Error('body font-size is not calc(px * var(--ui-scale))');
  return Number(match[1]);
}

/** `1.3rem` at a given UI scale → CSS pixels. */
function remToPx(value: string, scale = 1): number {
  const match = /^([\d.]+)rem$/.exec(value.trim());
  if (!match) throw new Error(`not a rem length: "${value}"`);
  return Number(match[1]) * rootPx() * scale;
}

function textSize(option: 's' | 'm' | 'l'): number {
  const selector =
    option === 'm' ? '.dialogue__text' : `.dialogue__panel--text-${option} .dialogue__text`;
  return remToPx(declaration(rule(selector), 'font-size'));
}

describe('dialogue subtitles at 1080p (§19.10)', () => {
  it('S, M and L are distinct and increase in that order', () => {
    const small = textSize('s');
    const medium = textSize('m');
    const large = textSize('l');
    expect(small).toBeLessThan(medium);
    expect(medium).toBeLessThan(large);
  });

  it('every size option clears its floor at 1080p', () => {
    expect(textSize('s'), 'Small').toBeGreaterThanOrEqual(14);
    expect(textSize('m'), 'Medium').toBeGreaterThanOrEqual(16);
    // The criterion names Large specifically: this is the number it was asking for.
    expect(textSize('l'), 'Large').toBeGreaterThanOrEqual(20);
  });

  it('Large stays readable for someone who also needs the 120 % UI scale', () => {
    expect(textSize('l') * 1.2, 'Large at 120 %').toBeGreaterThanOrEqual(24);
  });

  it('multi-line text is not cramped and not clipped', () => {
    const body = rule('.dialogue__text');
    const lineHeight = Number(declaration(body, 'line-height'));
    expect(lineHeight, 'line-height').toBeGreaterThanOrEqual(1.4);

    // A fixed height or a hidden overflow on the dialogue text silently eats the
    // third line of a long node at Large; a rem min-height reserves space instead.
    expect(body).not.toMatch(/(?:^|[\s;])height\s*:/);
    expect(body).not.toMatch(/(?:^|[\s;])overflow\s*:/);
    expect(declaration(body, 'min-height')).toMatch(/rem$/);
  });

  it('line length stays in the readable band', () => {
    const maxWidth = declaration(rule('.dialogue__text'), 'max-width');
    const ch = Number(/([\d.]+)ch/.exec(maxWidth)?.[1]);
    expect(ch, `max-width: ${maxWidth}`).toBeGreaterThanOrEqual(45);
    expect(ch, `max-width: ${maxWidth}`).toBeLessThanOrEqual(75);
  });

  it('text and speaker clear AA on both stops of the panel', () => {
    // The panel is a light gradient over the scene, so the *darker* stop is the
    // tighter case for dark ink. Both are checked, on the real alpha values.
    const bg = token('--bg');
    const panelStops = stops(declaration(rule('.dialogue__panel'), 'background')).map((stop) =>
      composite(stop, bg),
    );
    // `.dialogue__text` inherits its colour from the panel; the speaker overrides it.
    const inherited = parseColor(declaration(rule('.dialogue__panel'), 'color'));
    const speaker = parseColor(declaration(rule('.dialogue__speaker'), 'color'));
    for (const [name, ink] of [
      ['.dialogue__text (inherited)', inherited],
      ['.dialogue__speaker', speaker],
    ] as const) {
      for (const stop of panelStops) {
        expect(ratio(ink, stop), `${name} on a panel stop`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('the panel itself fits a 1080p viewport', () => {
    // 860 px plus the overlay's padding has to leave room for the world behind it.
    const width = declaration(rule('.dialogue__panel'), 'width');
    expect(width).toContain('min(860px');
    expect(CSS).toContain('.dialogue__panel');
  });
});
