// §8.3 / §19.8 — the touch layer talks to the game through one bridge.
//
// The bridge lives here rather than inline in `InputController` so a test can
// drive the exact events the buttons dispatch and prove the mapping, the
// multi-touch ordering (block then attack) and the teardown are all correct
// without an R3F canvas or a phone.
export interface TouchHandlers {
  move: (x: number, z: number) => void;
  jump: () => void;
  attack: () => void;
  dodge: () => void;
  block: (held: boolean) => void;
  interact: () => void;
  pause: () => void;
}

export const TOUCH_EVENTS = {
  move: 'bv-joystick-move',
  jump: 'bv-jump',
  attack: 'bv-attack',
  dodge: 'bv-dodge',
  pause: 'bv-pause',
  interact: 'bv-interact',
  blockStart: 'bv-block-start',
  blockEnd: 'bv-block-end',
} as const;

type Target = Pick<Window, 'addEventListener' | 'removeEventListener'>;

/** Attaches every touch event and returns a single disposer (§19.8). */
export function attachTouchBridge(handlers: TouchHandlers, target?: Target): () => void {
  const bus: Target | null =
    target ?? (typeof window === 'undefined' ? null : (window as unknown as Target));
  if (!bus) return () => undefined;

  const onMove = (event: Event) => {
    const detail = (event as CustomEvent<{ x?: number; z?: number }>).detail;
    const x = Number(detail?.x);
    const z = Number(detail?.z);
    handlers.move(Number.isFinite(x) ? x : 0, Number.isFinite(z) ? z : 0);
  };
  const onJump = () => handlers.jump();
  const onAttack = () => handlers.attack();
  const onDodge = () => handlers.dodge();
  const onPause = () => handlers.pause();
  const onInteract = () => handlers.interact();
  const onBlockStart = () => handlers.block(true);
  const onBlockEnd = () => handlers.block(false);

  bus.addEventListener(TOUCH_EVENTS.move, onMove);
  bus.addEventListener(TOUCH_EVENTS.jump, onJump);
  bus.addEventListener(TOUCH_EVENTS.attack, onAttack);
  bus.addEventListener(TOUCH_EVENTS.dodge, onDodge);
  bus.addEventListener(TOUCH_EVENTS.pause, onPause);
  bus.addEventListener(TOUCH_EVENTS.interact, onInteract);
  bus.addEventListener(TOUCH_EVENTS.blockStart, onBlockStart);
  bus.addEventListener(TOUCH_EVENTS.blockEnd, onBlockEnd);

  return () => {
    bus.removeEventListener(TOUCH_EVENTS.move, onMove);
    bus.removeEventListener(TOUCH_EVENTS.jump, onJump);
    bus.removeEventListener(TOUCH_EVENTS.attack, onAttack);
    bus.removeEventListener(TOUCH_EVENTS.dodge, onDodge);
    bus.removeEventListener(TOUCH_EVENTS.pause, onPause);
    bus.removeEventListener(TOUCH_EVENTS.interact, onInteract);
    bus.removeEventListener(TOUCH_EVENTS.blockStart, onBlockStart);
    bus.removeEventListener(TOUCH_EVENTS.blockEnd, onBlockEnd);
  };
}

/** Emits a touch event; the UI is the only producer, the game is the only consumer. */
export function emitTouch(
  event: keyof typeof TOUCH_EVENTS,
  detail?: Record<string, number>,
  target?: Pick<Window, 'dispatchEvent'>,
): void {
  const bus =
    target ??
    (typeof window === 'undefined' ? null : (window as unknown as Pick<Window, 'dispatchEvent'>));
  if (!bus) return;
  bus.dispatchEvent(new CustomEvent(TOUCH_EVENTS[event], { detail }));
}
