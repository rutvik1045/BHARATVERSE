// @vitest-environment jsdom
// §19.10 / §8.4 — the wiring, not just the hook: every modal the player can open
// must move keyboard focus into itself. Before this, opening the pause menu left
// focus on the game canvas and Tab walked the world behind the panel.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GameOverOverlay } from './GameOverOverlay';
import { GamePanels } from './GamePanels';
import { useCombatStore } from '../game/combat/combatStore';
import { useSaveStore } from '../store/useSaveStore';
import { useUiStore } from '../store/useUiStore';
import type { Panel } from '../store/useUiStore';

afterEach(cleanup);

beforeEach(() => {
  useUiStore.setState({ screen: 'game', paused: true, panel: 'pause' as Panel, overlay: 'none' });
  useSaveStore.setState({ exists: false, dirty: false, savedAt: null, playtimeSec: 0 });
  useCombatStore.setState({ gameOver: false, killCount: 0 });
});

function openPanel(panel: Panel): void {
  useUiStore.setState({ screen: 'game', paused: true, panel });
}

describe('panels take the keyboard (§19.10)', () => {
  it('puts focus on Resume when the pause menu opens', () => {
    render(<GamePanels />);
    const dialog = screen.getByRole('dialog', { name: 'Paused' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Resume' }));
  });

  it('keeps Tab inside the pause menu instead of walking the world behind it', () => {
    render(<GamePanels />);
    const dialog = screen.getByRole('dialog', { name: 'Paused' });
    const buttons = Array.from(dialog.querySelectorAll('button'));
    const last = buttons[buttons.length - 1];

    last.focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement).toBe(buttons[0]);

    buttons[0].focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it('does the same for inventory, missions, map, save and settings', () => {
    for (const [panel, label] of [
      ['inventory', 'Inventory'],
      ['missions', 'Missions'],
      ['map', 'Map'],
      ['save', 'Save game'],
      ['settings', 'Settings'],
    ] as const) {
      openPanel(panel);
      const { unmount } = render(<GamePanels />);
      const dialog = screen.getByRole('dialog', { name: label });
      expect(dialog.contains(document.activeElement), `${label} focus`).toBe(true);
      // A panel whose only focusable is the close button still traps inside it.
      fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
      expect(dialog.contains(document.activeElement), `${label} trap`).toBe(true);
      unmount();
    }
  });

  it('gives the game-over screen focus on its first choice', () => {
    render(<GameOverOverlay />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Restart from checkpoint/ }),
    );
  });

  it('takes focus when a panel opens mid-game, not only on first render', () => {
    // The regression this guards: GamePanels is mounted for the whole session, so
    // a focus effect keyed only to mount would never fire for the first pause.
    useUiStore.setState({ panel: 'none' as Panel, paused: false });
    render(<GamePanels />);
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => openPanel('pause'));
    const dialog = screen.getByRole('dialog', { name: 'Paused' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Resume' }));
  });

  it('moves focus into the settings panel when pause hands over to it', () => {
    render(<GamePanels />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Resume' }));

    act(() => openPanel('settings'));
    const dialog = globalThis.document.querySelector('[aria-label="Settings"][role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.contains(document.activeElement)).toBe(true);
  });

  it('returns focus to the previous element when a panel closes', () => {
    const opener = document.createElement('button');
    opener.textContent = 'Opener';
    document.body.append(opener);
    opener.focus();

    const { unmount } = render(<GamePanels />);
    expect(document.activeElement).not.toBe(opener);

    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
});
