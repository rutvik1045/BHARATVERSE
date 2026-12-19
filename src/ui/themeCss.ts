// Reads `src/styles/theme.css` so §19.10's CSS criteria can be *measured* in a
// test rather than eyeballed. Imported only by *.test.ts files; it is not part of
// the app bundle.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** theme.css with comments stripped, so parsers never trip over prose. */
export const CSS = readFileSync(join(process.cwd(), 'src/styles/theme.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function parseColor(input: string): Rgba {
  const value = input.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const digits = hex[1];
    const full =
      digits.length === 3
        ? digits
            .split('')
            .map((c) => c + c)
            .join('')
        : digits;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgba = /^rgba?\(([^)]+)\)$/i.exec(value);
  if (rgba) {
    const parts = rgba[1].split(',').map((part) => Number(part.trim()));
    return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
  }
  throw new Error(`cannot parse colour "${input}"`);
}

/** Flatten a translucent colour onto an opaque one. */
export function composite(fg: Rgba, bg: Rgba): Rgba {
  return {
    r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
    g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
    b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)),
    a: 1,
  };
}

export function luminance({ r, g, b }: Rgba): number {
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.1 contrast ratio, 1–21. */
export function ratio(fg: Rgba, bg: Rgba): number {
  const flatFg = fg.a < 1 ? composite(fg, bg) : fg;
  const a = luminance(flatFg);
  const b = luminance(bg);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

export function token(name: string): Rgba {
  const root = /:root\s*{([\s\S]*?)}/.exec(CSS);
  if (!root) throw new Error('theme.css has no :root block');
  const match = new RegExp(`(?:^|[\\s;])${name}\\s*:\\s*([^;]+);`).exec(root[1]);
  if (!match) throw new Error(`token ${name} not found`);
  return parseColor(match[1]);
}

/** Raw text of a token, for non-colour tokens such as `--ui-scale`. */
export function tokenText(name: string): string {
  const root = /:root\s*{([\s\S]*?)}/.exec(CSS);
  if (!root) throw new Error('theme.css has no :root block');
  const match = new RegExp(`(?:^|[\\s;])${name}\\s*:\\s*([^;]+);`).exec(root[1]);
  if (!match) throw new Error(`token ${name} not found`);
  return match[1].trim();
}

/** Body of one CSS rule written on a single selector. */
export function rule(selector: string): string {
  const needle = `${selector} {`;
  const start = CSS.indexOf(needle);
  if (start === -1) throw new Error(`rule "${selector}" not found in theme.css`);
  let depth = 0;
  for (let i = start + needle.length - 1; i < CSS.length; i++) {
    if (CSS[i] === '{') depth += 1;
    else if (CSS[i] === '}') {
      depth -= 1;
      if (depth === 0) return CSS.slice(start + needle.length, i);
    }
  }
  throw new Error(`rule "${selector}" is not closed`);
}

export interface CssRule {
  selector: string;
  body: string;
}

/** Every rule in the file, whatever its selector list looks like. */
export function allRules(): CssRule[] {
  const out: CssRule[] = [];
  const header = /([^{}]+)\{/g;
  let match: RegExpExecArray | null;
  while ((match = header.exec(CSS))) {
    const from = match.index + match[0].length;
    let depth = 0;
    for (let i = from - 1; i < CSS.length; i++) {
      if (CSS[i] === '{') depth += 1;
      else if (CSS[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          out.push({ selector: match[1].trim(), body: CSS.slice(from, i) });
          header.lastIndex = i;
          break;
        }
      }
    }
  }
  return out;
}

/** Bodies of every rule whose selector list contains `selector` verbatim. */
export function bodies(selector: string): string[] {
  return allRules()
    .filter((entry) =>
      entry.selector
        .split(',')
        .map((part) => part.trim())
        .includes(selector),
    )
    .map((entry) => entry.body);
}

export function declaration(body: string, property: string): string {
  const match = new RegExp(`(?:^|[\\s;])${property}\\s*:\\s*([^;]+);`).exec(body);
  if (!match) throw new Error(`no ${property} in rule`);
  return match[1].trim();
}

/** A declaration value that may be a bare `var(--token)`. */
export function colour(value: string): Rgba {
  const reference = /^var\((--[a-z-]+)\)$/.exec(value.trim());
  return reference ? token(reference[1]) : parseColor(value);
}

/** The declaration that applies to `selector`, looking through shared rules. */
export function lookup(selector: string, property: string): Rgba {
  for (const body of bodies(selector)) {
    try {
      return colour(declaration(body, property));
    } catch {
      continue;
    }
  }
  throw new Error(`${selector} has no ${property} anywhere in theme.css`);
}

/** The opaque colour stops of a `linear-gradient(...)` declaration. */
export function stops(value: string): Rgba[] {
  const start = value.indexOf('linear-gradient(');
  if (start === -1) throw new Error(`no gradient in "${value}"`);
  // Count parentheses: `var(--terracotta)` closes its own pair.
  let depth = 0;
  let end = -1;
  for (let i = start + 'linear-gradient'.length; i < value.length; i++) {
    if (value[i] === '(') depth += 1;
    else if (value[i] === ')') {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) throw new Error(`unclosed gradient in "${value}"`);
  // Split on top-level commas only: `rgba(237, 227, 207, 0.98)` has three of its own.
  const inner = value.slice(start + 'linear-gradient('.length, end);
  const parts: string[] = [];
  let nesting = 0;
  let current = '';
  for (const char of inner) {
    if (char === '(') nesting += 1;
    if (char === ')') nesting -= 1;
    if (char === ',' && nesting === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts
    .map((part) => part.trim())
    .filter((part) => !/deg$|^to /.test(part))
    .map((part) => {
      const reference = /^var\((--[a-z-]+)\)$/.exec(part);
      return reference ? token(reference[1]) : parseColor(part);
    });
}

export function worst(fg: Rgba, backgrounds: Rgba[]): number {
  return Math.min(...backgrounds.map((bg) => ratio(fg, bg)));
}
