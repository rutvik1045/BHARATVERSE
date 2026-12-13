// Phase 2.4 touch stub: floating left stick + jump button. Writes into the game
// input layer through window events so the UI never imports game internals.
import { useCallback, useEffect, useRef, useState } from 'react';

import { useNpcStore } from '../store/useNpcStore';

const RADIUS = 52;

function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(pointer: coarse)');
    const listener = (event: MediaQueryListEvent) => setCoarse(event.matches);
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
  }, []);
  return coarse;
}

export function VirtualJoystick() {
  const coarse = useCoarsePointer();
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pointerId = useRef<number | null>(null);
  const prompt = useNpcStore((state) => state.prompt);

  const emit = useCallback((x: number, z: number) => {
    window.dispatchEvent(new CustomEvent('bv-joystick-move', { detail: { x, z } }));
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    pointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    update(event);
  };

  const update = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId || !baseRef.current) return;
    const rect = baseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = event.clientX - cx;
    let dy = event.clientY - cy;
    const distance = Math.hypot(dx, dy);
    if (distance > RADIUS) {
      dx = (dx / distance) * RADIUS;
      dy = (dy / distance) * RADIUS;
    }
    setKnob({ x: dx, y: dy });
    emit(dx / RADIUS, -dy / RADIUS);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return;
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    emit(0, 0);
  };

  if (!coarse) return null;

  return (
    <div className="touch-controls">
      <div
        id="bv-joystick"
        ref={baseRef}
        className="joystick"
        onPointerDown={onPointerDown}
        onPointerMove={update}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="application"
        aria-label="Movement joystick"
      >
        <div
          className="joystick__knob"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>
      <div className="touch-controls__buttons">
        {prompt && (
          <button
            type="button"
            className="touch-btn touch-btn--interact"
            aria-label={`Talk to ${prompt.name}`}
            onPointerDown={() => window.dispatchEvent(new CustomEvent('bv-interact'))}
          >
            Talk
          </button>
        )}
        <button
          type="button"
          className="touch-btn touch-btn--hold"
          aria-label="Block"
          onPointerDown={() => window.dispatchEvent(new CustomEvent('bv-block-start'))}
          onPointerUp={() => window.dispatchEvent(new CustomEvent('bv-block-end'))}
          onPointerCancel={() => window.dispatchEvent(new CustomEvent('bv-block-end'))}
          onPointerLeave={() => window.dispatchEvent(new CustomEvent('bv-block-end'))}
        >
          Block
        </button>
        <button
          type="button"
          className="touch-btn touch-btn--attack"
          aria-label="Attack"
          onPointerDown={() => window.dispatchEvent(new CustomEvent('bv-attack'))}
        >
          Attack
        </button>
        <button
          type="button"
          className="touch-btn touch-btn--ghost"
          aria-label="Dodge"
          onPointerDown={() => window.dispatchEvent(new CustomEvent('bv-dodge'))}
        >
          Dodge
        </button>
        <button
          type="button"
          className="touch-btn"
          aria-label="Jump"
          onPointerDown={() => window.dispatchEvent(new CustomEvent('bv-jump'))}
        >
          Jump
        </button>
        <button
          type="button"
          className="touch-btn touch-btn--ghost"
          aria-label="Pause"
          onPointerDown={() => window.dispatchEvent(new CustomEvent('bv-pause'))}
        >
          II
        </button>
      </div>
    </div>
  );
}
