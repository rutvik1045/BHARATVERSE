// §19.10 — the 120 % UI scale, audited in code.
//
// The settings slider offers 100 % and 120 % (SETTINGS_LIMITS.uiScale). At 120 %
// the root font-size is 19.2 px, so anything still pinned to a raw pixel size
// stays put while its neighbours grow — that is the mechanism behind "text
// overflows its container at 120 %". It is a code fact, and code facts can be
// tested. What this cannot check is whether anything *overlaps* on a real screen:
// that needs a browser at 120 %, and it stays in docs/HARDWARE-SESSION.md.
import { describe, expect, it } from 'vitest';

import { SETTINGS_LIMITS } from '../store/useSettingsStore';
import { allRules, declaration, rule, tokenText } from './themeCss';

/** Bars and graphics clip their own fill on purpose; they carry no text. */
const CLIPPING_GRAPHICS = new Set([
  '.bar',
  '.busy__bar',
  '.loading__bar',
  '.benchmark-pill__track',
  '.inventory__silhouette',
  '.map-screen__canvas',
]);

/** Sizes that may stay fixed because they are not text. */
function isScaleAware(value: string): boolean {
  const v = value.trim();
  if (/var\(--ui-scale/.test(v)) return true; // calc(... * var(--ui-scale))
  if (/(rem|em|%|ch|ex)\b/.test(v)) return true; // relative to the scaled root
  if (/inherit|unset|revert/.test(v)) return true;
  if (/clamp\(|min\(|max\(/.test(v)) return isScaleAware(v.replace(/clamp\(|min\(|max\(/g, ''));
  return false;
}

describe('120 % UI scale (§19.10)', () => {
  it('the settings slider and the CSS default agree', () => {
    expect(SETTINGS_LIMITS.uiScale).toEqual([1.0, 1.2]);
    expect(tokenText('--ui-scale')).toBe('1');
  });

  it('the root font-size is the thing being scaled', () => {
    // Everything in rem hangs off this line; if it stops reading --ui-scale, the
    // whole 120 % option becomes a no-op that still looks like it works.
    expect(declaration(rule('body'), 'font-size')).toBe('calc(16px * var(--ui-scale, 1))');
  });

  it('every font-size in theme.css grows with the scale', () => {
    const offenders: string[] = [];
    for (const { selector, body } of allRules()) {
      for (const match of body.matchAll(/(?:^|[\s;])font-size\s*:\s*([^;]+);/g)) {
        const value = match[1].trim();
        if (!isScaleAware(value)) offenders.push(`${selector} { font-size: ${value} }`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('nothing fixed-height clips text', () => {
    // A raw px height plus overflow:hidden is how a panel silently eats a line at
    // 120 %. The allowlist is bars and graphics, which clip a fill and carry no
    // text; anything else appearing here needs a human look, not a quiet pass.
    const offenders: string[] = [];
    for (const { selector, body } of allRules()) {
      const height = /(?:^|[\s;])height\s*:\s*([^;]+);/.exec(body);
      const overflow = /(?:^|[\s;])overflow(?:-y)?\s*:\s*([^;]+);/.exec(body);
      if (!height || !overflow) continue;
      if (!/\dpx/.test(height[1])) continue;
      if (!/hidden|clip/.test(overflow[1])) continue;
      const named = selector.split(',').map((part) => part.trim());
      if (named.every((part) => CLIPPING_GRAPHICS.has(part))) continue;
      offenders.push(
        `${selector} { height: ${height[1].trim()}; overflow: ${overflow[1].trim()} }`,
      );
    }
    expect(offenders).toEqual([]);
  });

  it('the HUD bar widens with the scale and still yields to the viewport', () => {
    const bar = rule('.bar');
    expect(declaration(bar, 'width')).toContain('var(--ui-scale');
    // At 120 % a 288 px bar must not push the HUD past a narrow window.
    expect(declaration(bar, 'max-width')).toBe('42vw');
  });
});
