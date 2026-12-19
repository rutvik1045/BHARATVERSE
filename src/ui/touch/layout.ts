// §8.3 / §11.1 — the touch layout as maths, not CSS guesses.
//
// Every number in the corner cluster comes from one spec table, and the geometry
// is a pure function of the viewport, so the ergonomics rules (48 px minimum,
// 8 px gaps, thumb reach) can be asserted in tests instead of eyeballed on a
// phone nobody has plugged in.
export type TouchAction = 'attack' | 'dodge' | 'jump' | 'block' | 'interact';

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface TouchButton {
  id: TouchAction;
  label: string;
  /** Diameter in CSS px. */
  size: number;
  /** Centre, in viewport CSS px. */
  cx: number;
  cy: number;
}

export interface TouchStick {
  cx: number;
  cy: number;
  size: number;
  /** Deflection clamp for the knob. */
  radius: number;
}

export interface TouchLayout {
  stick: TouchStick;
  buttons: TouchButton[];
  mirrored: boolean;
  insets: Insets;
  width: number;
  height: number;
}

/** §8.3: stick 120, Attack 76, Dodge/Jump/Block 60, Interact 56, gaps ≥ 8. */
export const TOUCH_SPEC = {
  stick: 120,
  knob: 52,
  attack: 76,
  dodge: 60,
  jump: 60,
  block: 60,
  interact: 56,
  gap: 8,
  /** Distance from the safe-area edge to the nearest button edge. */
  edge: 24,
} as const;

/** Minimum ergonomic thumb reach, used by the tests and the report. */
export const TOUCH_LIMITS = {
  minTarget: 48,
  minGap: 8,
  maxReach: 240,
} as const;

const EMPTY: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

function clampPositive(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export interface TouchLayoutInput {
  width: number;
  height: number;
  mirrored?: boolean;
  insets?: Partial<Insets>;
}

export function touchLayout(input: TouchLayoutInput): TouchLayout {
  const width = Math.max(240, Number.isFinite(input.width) ? input.width : 360);
  const height = Math.max(320, Number.isFinite(input.height) ? input.height : 780);
  const insets: Insets = {
    top: clampPositive(input.insets?.top ?? EMPTY.top),
    right: clampPositive(input.insets?.right ?? EMPTY.right),
    bottom: clampPositive(input.insets?.bottom ?? EMPTY.bottom),
    left: clampPositive(input.insets?.left ?? EMPTY.left),
  };
  const mirrored = Boolean(input.mirrored);

  // The pivot is the bottom corner the thumb rests on, inside the safe area.
  const pivotX = width - insets.right - TOUCH_SPEC.edge;
  const pivotY = height - insets.bottom - TOUCH_SPEC.edge;

  const half = (size: number) => size / 2;
  const step = (a: number, b: number) => half(a) + TOUCH_SPEC.gap + half(b);

  const attack: TouchButton = {
    id: 'attack',
    label: 'Attack',
    size: TOUCH_SPEC.attack,
    cx: pivotX - half(TOUCH_SPEC.attack),
    cy: pivotY - half(TOUCH_SPEC.attack),
  };
  const jump: TouchButton = {
    id: 'jump',
    label: 'Jump',
    size: TOUCH_SPEC.jump,
    cx: attack.cx - step(TOUCH_SPEC.attack, TOUCH_SPEC.jump),
    cy: attack.cy,
  };
  const dodge: TouchButton = {
    id: 'dodge',
    label: 'Dodge',
    size: TOUCH_SPEC.dodge,
    cx: attack.cx,
    cy: attack.cy - step(TOUCH_SPEC.attack, TOUCH_SPEC.dodge),
  };
  const block: TouchButton = {
    id: 'block',
    label: 'Block',
    size: TOUCH_SPEC.block,
    cx: jump.cx,
    cy: jump.cy - step(TOUCH_SPEC.jump, TOUCH_SPEC.block),
  };
  // Interact is contextual: it sits above Dodge so a prompt never lands under
  // the thumb that is already attacking.
  const interact: TouchButton = {
    id: 'interact',
    label: 'Talk',
    size: TOUCH_SPEC.interact,
    cx: dodge.cx,
    cy: dodge.cy - step(TOUCH_SPEC.dodge, TOUCH_SPEC.interact),
  };

  const buttons = [attack, jump, dodge, block, interact];
  const viewport = { width, height };
  const stick: TouchStick = {
    cx: insets.left + TOUCH_SPEC.edge + half(TOUCH_SPEC.stick),
    cy: pivotY - half(TOUCH_SPEC.stick),
    size: TOUCH_SPEC.stick,
    radius: TOUCH_SPEC.knob / 2,
  };

  if (!mirrored) {
    return { stick, buttons, mirrored, insets, ...viewport };
  }

  const flip = (cx: number) => width - cx;
  return {
    stick: { ...stick, cx: flip(stick.cx) },
    buttons: buttons.map((button) => ({ ...button, cx: flip(button.cx) })),
    mirrored,
    insets,
    ...viewport,
  };
}

/** The bottom corner the thumb pivots on — the origin for the reach metric. */
export function pivotOf(layout: TouchLayout): { x: number; y: number } {
  const x = layout.mirrored
    ? layout.insets.left + TOUCH_SPEC.edge
    : layout.width - layout.insets.right - TOUCH_SPEC.edge;
  return { x, y: layout.height - layout.insets.bottom - TOUCH_SPEC.edge };
}

/** How far the thumb has to travel from its resting corner to a button centre. */
export function reachOf(layout: TouchLayout, button: TouchButton): number {
  const pivot = pivotOf(layout);
  return Math.hypot(button.cx - pivot.x, button.cy - pivot.y);
}

/** Centre-to-centre distance minus both radii, i.e. the empty space between two targets. */
export function gapBetween(a: TouchButton, b: TouchButton): number {
  return Math.hypot(a.cx - b.cx, a.cy - b.cy) - (a.size + b.size) / 2;
}

/** True when every button is fully inside the viewport's safe area. */
export function withinBounds(
  layout: TouchLayout,
  width: number,
  height: number,
  tolerance = 0.5,
): boolean {
  return layout.buttons.every((button) => {
    const r = button.size / 2;
    return (
      button.cx - r >= -tolerance &&
      button.cx + r <= width + tolerance &&
      button.cy - r >= -tolerance &&
      button.cy + r <= height + tolerance
    );
  });
}
