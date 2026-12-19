// §8.3 — final touch layout: a 120 px stick, a five-target right cluster sized
// from `TOUCH_SPEC`, contextual interact, mirrored option, and pressed /
// disabled / lockout states. Geometry comes from `touch/layout.ts` so the
// ergonomics rules are tested, not eyeballed.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { emitTouch } from '../game/input/touchBridge';
import { useNpcStore } from '../store/useNpcStore';
import { usePlayerStore } from '../store/usePlayerStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { touchLayout, type Insets, type TouchButton } from './touch/layout';
import { useCoarsePointer } from './touch/useCoarsePointer';

/**
 * UI-side debounce so one thumb resting on a button does not queue the same
 * action every frame. These are input lockouts, not the combat FSM's own
 * windows — the FSM still owns timing.
 */
const LOCKOUT_MS = { attack: 220, dodge: 420, jump: 140 } as const;

/** Pointer capture is best-effort: jsdom and old WebViews reject it. */
function capturePointer(element: HTMLElement, pointerId: number): void {
  try {
    element.setPointerCapture?.(pointerId);
  } catch {
    // No active pointer (tests, some WebViews) — the drag still works via bubbling.
  }
}

function px(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Reads the safe-area CSS variables the stylesheet sets from `env()`. */
function readInsets(element: HTMLElement | null): Insets {
  if (!element || typeof window === 'undefined') return { top: 0, right: 0, bottom: 0, left: 0 };
  const style = window.getComputedStyle(element);
  return {
    top: px(style.getPropertyValue('--safe-top')),
    right: px(style.getPropertyValue('--safe-right')),
    bottom: px(style.getPropertyValue('--safe-bottom')),
    left: px(style.getPropertyValue('--safe-left')),
  };
}

function useViewport() {
  const [size, setSize] = useState(() => ({
    width: typeof window === 'undefined' ? 390 : window.innerWidth,
    height: typeof window === 'undefined' ? 844 : window.innerHeight,
  }));
  useEffect(() => {
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  return size;
}

export function TouchControls() {
  const coarse = useCoarsePointer();
  const mirrored = useSettingsStore((state) => state.mirrorTouch);
  const viewport = useViewport();
  const rootRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  // §9.2 — the stick is floating: it appears under the thumb anywhere in the
  // lower quadrant on its side, and returns to its rest corner on release.
  const [floatAt, setFloatAt] = useState<{ x: number; y: number } | null>(null);
  const stickCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pressed, setPressed] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<Record<string, number>>({});
  const cooldownRef = useRef<Record<string, number>>({});

  const prompt = useNpcStore((state) => state.prompt);
  const stamina = usePlayerStore((state) => state.stamina);
  const staminaMax = usePlayerStore((state) => state.staminaMax);

  const layout = useMemo(() => {
    const insets = readInsets(rootRef.current);
    return touchLayout({ width: viewport.width, height: viewport.height, mirrored, insets });
  }, [viewport.width, viewport.height, mirrored]);

  // Ticks the lockout rings without a per-button timer.
  useEffect(() => {
    const now = Date.now();
    if (!Object.values(cooldown).some((until) => until > now)) return;
    const timer = window.setTimeout(() => {
      const stamp = Date.now();
      const next: Record<string, number> = {};
      for (const [key, until] of Object.entries(cooldownRef.current)) {
        if (until > stamp) next[key] = until;
      }
      cooldownRef.current = next;
      setCooldown(next);
    }, 90);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const fire = useCallback((action: 'attack' | 'dodge' | 'jump') => {
    const now = Date.now();
    if ((cooldownRef.current[action] ?? 0) > now) return;
    const until = now + LOCKOUT_MS[action];
    cooldownRef.current = { ...cooldownRef.current, [action]: until };
    setCooldown(cooldownRef.current);
    setPressed(action);
    window.setTimeout(() => setPressed((value) => (value === action ? null : value)), 110);
    emitTouch(action);
  }, []);

  const stickCenter = floatAt ?? { x: layout.stick.cx, y: layout.stick.cy };
  stickCenterRef.current = stickCenter;

  const updateStick = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return;
    const radius = layout.stick.radius;
    let dx = event.clientX - stickCenterRef.current.x;
    let dy = event.clientY - stickCenterRef.current.y;
    const distance = Math.hypot(dx, dy);
    if (distance > radius) {
      dx = (dx / distance) * radius;
      dy = (dy / distance) * radius;
    }
    setKnob({ x: dx, y: dy });
    emitTouch('move', { x: dx / radius, z: -dy / radius });
  };

  const onZoneDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== null) return;
    const target = event.target as HTMLElement;
    // Buttons own their pointers; the stick never steals a tap.
    if (target.closest('button')) return;

    const onBase = Boolean(target.closest('.joystick'));
    const right = mirrored;
    const inZone = right
      ? event.clientX > viewport.width * 0.55
      : event.clientX < viewport.width * 0.45;
    const lower = event.clientY > viewport.height * 0.35;
    if (!onBase && !(inZone && lower)) return;

    pointerId.current = event.pointerId;
    capturePointer(event.currentTarget, event.pointerId);
    const centre = onBase ? stickCenterRef.current : { x: event.clientX, y: event.clientY };
    setFloatAt(centre);
    stickCenterRef.current = centre;
    setKnob({ x: 0, y: 0 });
    emitTouch('move', { x: 0, z: 0 });
  };

  const onStickUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return;
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    setFloatAt(null);
    emitTouch('move', { x: 0, z: 0 });
  };

  if (!coarse) return null;

  const disabledBlock = stamina <= 0 || staminaMax <= 0;
  const winded = staminaMax > 0 && stamina / staminaMax < 0.25;

  const style = (button: TouchButton): React.CSSProperties => ({
    left: `${button.cx - button.size / 2}px`,
    top: `${button.cy - button.size / 2}px`,
    width: `${button.size}px`,
    height: `${button.size}px`,
  });

  return (
    <div
      className="touch-controls"
      ref={rootRef}
      data-mirrored={mirrored ? 'true' : 'false'}
      data-winded={winded ? 'true' : 'false'}
      onPointerDown={onZoneDown}
      onPointerMove={updateStick}
      onPointerUp={onStickUp}
      onPointerCancel={onStickUp}
    >
      <div
        id="bv-joystick"
        ref={baseRef}
        className="joystick"
        style={{
          left: `${stickCenter.x - layout.stick.size / 2}px`,
          top: `${stickCenter.y - layout.stick.size / 2}px`,
          width: `${layout.stick.size}px`,
          height: `${layout.stick.size}px`,
        }}
        role="application"
        aria-label="Movement joystick"
        data-floating={floatAt ? 'true' : 'false'}
      >
        <div
          className="joystick__knob"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {layout.buttons.map((button) => {
        const cooling = (cooldown[button.id] ?? 0) > Date.now();
        const disabled = button.id === 'block' ? disabledBlock : cooling;
        const hidden = button.id === 'interact' && !prompt;

        if (button.id === 'interact') {
          return hidden ? null : (
            <button
              key={button.id}
              type="button"
              className={`touch-btn touch-btn--interact${pressed === button.id ? ' is-pressed' : ''}`}
              style={style(button)}
              aria-label={prompt ? `Talk to ${prompt.name}` : 'Talk'}
              onPointerDown={() => {
                setPressed(button.id);
                window.setTimeout(() => setPressed((v) => (v === button.id ? null : v)), 110);
                emitTouch('interact');
              }}
            >
              Talk
            </button>
          );
        }

        if (button.id === 'block') {
          return (
            <button
              key={button.id}
              type="button"
              className={`touch-btn touch-btn--hold${pressed === button.id ? ' is-pressed' : ''}`}
              style={style(button)}
              aria-label="Block"
              aria-disabled={disabled}
              disabled={disabled}
              onPointerDown={() => {
                setPressed(button.id);
                emitTouch('blockStart');
              }}
              onPointerUp={() => {
                setPressed(null);
                emitTouch('blockEnd');
              }}
              onPointerCancel={() => {
                setPressed(null);
                emitTouch('blockEnd');
              }}
              onPointerLeave={() => {
                setPressed((value) => (value === button.id ? null : value));
                emitTouch('blockEnd');
              }}
            >
              Block
            </button>
          );
        }

        return (
          <button
            key={button.id}
            type="button"
            className={`touch-btn touch-btn--${button.id}${pressed === button.id ? ' is-pressed' : ''}${
              cooling ? ' is-cooling' : ''
            }`}
            style={style(button)}
            aria-label={button.label}
            aria-disabled={disabled}
            onPointerDown={() => fire(button.id as 'attack' | 'dodge' | 'jump')}
          >
            {button.label}
          </button>
        );
      })}

      <button
        type="button"
        className="touch-btn touch-btn--pause"
        aria-label="Pause"
        onPointerDown={() => emitTouch('pause')}
      >
        II
      </button>
    </div>
  );
}
