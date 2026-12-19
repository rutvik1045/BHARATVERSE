// §19.10 / §8.12 — keyboard focus for modal panels.
//
// Every panel in this game is a `role="dialog" aria-modal="true"` div, but until
// now only the confirmation `Dialog` actually moved focus: opening the pause
// menu left the keyboard on the game canvas, so Tab walked the world behind the
// panel and a keyboard-only player could not reach Resume without hunting.
//
// One hook, used by every panel, because §21 forbids six copies of the same
// behaviour. It does three things:
//   1. moves focus into the panel when it opens,
//   2. keeps Tab / Shift+Tab inside it,
//   3. puts focus back where it was when the panel closes.
//
// Nested panels (a confirm dialog over the pause menu) are handled with a stack:
// only the most recently opened panel traps Tab, so the inner dialog wins and
// the outer one resumes when it closes.

import { useEffect, useRef, type RefObject } from 'react';

/** Focusable things that a keyboard user can actually land on. */
export const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** Open panels, innermost last. Module-level because focus is a DOM-wide fact. */
const stack: symbol[] = [];

export function focusablesIn(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true',
  );
}

export function useModalFocus<T extends HTMLElement = HTMLDivElement>(): RefObject<T> {
  const ref = useRef<T>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    const token = Symbol('modal');
    stack.push(token);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // A panel with no controls still has to be focusable, or Tab falls through
    // to the world behind it.
    if (container.tabIndex < 0 && !container.hasAttribute('tabindex')) container.tabIndex = -1;
    const first = focusablesIn(container)[0] ?? container;
    first.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      // Only the innermost panel traps.
      if (stack[stack.length - 1] !== token) return;

      const nodes = focusablesIn(container);
      if (nodes.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const firstNode = nodes[0];
      const lastNode = nodes[nodes.length - 1];
      const active = document.activeElement;

      if (!(active instanceof HTMLElement) || !container.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? lastNode : firstNode).focus();
        return;
      }
      if (event.shiftKey && active === firstNode) {
        event.preventDefault();
        lastNode.focus();
      } else if (!event.shiftKey && active === lastNode) {
        event.preventDefault();
        firstNode.focus();
      }
    };

    // Capture phase: the game's global input handler must not see Tab first.
    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      const index = stack.indexOf(token);
      if (index >= 0) stack.splice(index, 1);
      // Return focus to wherever the player was before the panel opened. A
      // removed trigger falls back to the body rather than throwing focus away.
      if (previous && previous.isConnected) previous.focus();
      else if (typeof document !== 'undefined') document.body?.focus?.();
    };
  }, []);

  return ref;
}
