// @vitest-environment jsdom
// §19.10 — the keyboard contract every modal panel now shares: focus goes in,
// Tab cannot escape, and closing puts focus back where it was.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { focusablesIn, useModalFocus } from './modalFocus';

afterEach(cleanup);

function Panel({ label = 'Panel', onClose }: { label?: string; onClose?: () => void }) {
  const ref = useModalFocus<HTMLDivElement>();
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label}>
      <button type="button">First</button>
      <button type="button">Middle</button>
      <button type="button">Last</button>
      {onClose && (
        <button type="button" onClick={onClose}>
          Close
        </button>
      )}
    </div>
  );
}

function Nested({ inner }: { inner: boolean }) {
  const outer = useModalFocus<HTMLDivElement>();
  return (
    <div ref={outer} role="dialog" aria-modal="true" aria-label="Outer">
      <button type="button">Outer A</button>
      <button type="button">Outer B</button>
      {inner && <Panel label="Inner" />}
    </div>
  );
}

describe('modal focus (§19.10)', () => {
  it('moves focus into the panel when it opens', () => {
    render(<Panel />);
    expect(document.activeElement).toBe(screen.getByText('First'));
  });

  it('wraps Tab at the ends and keeps Shift+Tab inside', () => {
    render(<Panel />);
    const first = screen.getByText('First');
    const last = screen.getByText('Last');

    last.focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement).toBe(first);

    first.focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it('pulls focus back in if something outside steals it', () => {
    render(
      <>
        <button type="button">Outside</button>
        <Panel />
      </>,
    );
    const outside = screen.getByText('Outside');
    outside.focus();
    fireEvent.keyDown(outside, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByText('First'));
  });

  it('makes a panel with no controls focusable, so Tab cannot fall through it', () => {
    function Empty() {
      const ref = useModalFocus<HTMLDivElement>();
      return (
        <div ref={ref} role="dialog" aria-modal="true" aria-label="Nothing to press">
          <p>Only text here.</p>
        </div>
      );
    }
    render(<Empty />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.tabIndex).toBe(-1);
    expect(focusablesIn(dialog)).toEqual([]);
    expect(document.activeElement).toBe(dialog);
  });

  it('gives the trap to a nested panel and takes it back afterwards', () => {
    const { rerender } = render(<Nested inner={false} />);
    expect(document.activeElement).toBe(screen.getByText('Outer A'));

    rerender(<Nested inner />);
    const inner = screen.getByRole('dialog', { name: 'Inner' });
    expect(inner.contains(document.activeElement)).toBe(true);

    // Tab at the inner panel's end must wrap inside it, not jump to the outer one.
    const innerLast = screen.getAllByText('Last')[0];
    innerLast.focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(inner.contains(document.activeElement)).toBe(true);

    rerender(<Nested inner={false} />);
    expect(screen.getByRole('dialog', { name: 'Outer' }).contains(document.activeElement)).toBe(
      true,
    );
  });

  it('returns focus to whatever opened it once the panel closes', () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open pause
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Close externally
          </button>
          {open && <Panel onClose={() => setOpen(false)} />}
        </div>
      );
    }
    render(<Harness />);
    const opener = screen.getByText('Open pause');
    opener.focus();
    fireEvent.click(opener);
    expect(document.activeElement).toBe(screen.getByText('First'));

    fireEvent.click(screen.getByText('Close externally'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('ignores controls a keyboard user cannot reach', () => {
    function Disabled() {
      const ref = useModalFocus<HTMLDivElement>();
      return (
        <div ref={ref} role="dialog" aria-modal="true" aria-label="Disabled test">
          <button type="button" disabled>
            Nope
          </button>
          <button type="button" hidden>
            Hidden
          </button>
          <button type="button">Reachable</button>
        </div>
      );
    }
    render(<Disabled />);
    expect(document.activeElement).toBe(screen.getByText('Reachable'));
    expect(focusablesIn(screen.getByRole('dialog')).map((el) => el.textContent)).toEqual([
      'Reachable',
    ]);
  });
});
