// @vitest-environment jsdom
// §19.6 — "dialogue unreachable-trap test (exit always visible)" and keyboard
// choice. Rendered on the real component; the controller is spied so the test
// asserts intent, not the dialogue graph.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const advanceDialogue = vi.fn();
const chooseDialogue = vi.fn();
const closeDialogue = vi.fn();

vi.mock('../game/dialogue/dialogueController', () => ({
  advanceDialogue: () => advanceDialogue(),
  chooseDialogue: (index: number) => chooseDialogue(index),
  closeDialogue: () => closeDialogue(),
}));

import { DialogueOverlay } from './DialogueOverlay';
import { useDialogueStore } from '../game/dialogue/dialogueStore';
import { useSettingsStore } from '../store/useSettingsStore';

const PAGE = 'The stone remembers what the living will not.';

beforeEach(() => {
  advanceDialogue.mockReset();
  chooseDialogue.mockReset();
  closeDialogue.mockReset();
  useSettingsStore.setState({ typewriterSpeed: 'instant', subtitleSize: 'M' });
  useDialogueStore.setState({
    open: true,
    npcId: 'NPC_NAINA',
    speakerName: 'Naina',
    page: PAGE,
    pageIndex: 0,
    pageCount: 2,
    nodeId: 'n1',
    options: [
      { text: 'Ask about the letter', locked: false, next: 'n2' },
      { text: 'Ask about the vault', locked: true, next: 'n3' },
    ],
  });
});

afterEach(cleanup);

describe('dialogue overlay (§19.6)', () => {
  it('always exposes a way out', () => {
    render(<DialogueOverlay />);
    const away = screen.getByRole('button', { name: /step away/i });
    expect(away).toBeTruthy();
    fireEvent.click(away);
    expect(closeDialogue).toHaveBeenCalledTimes(1);
    // Leaving must not also count as advancing the page.
    expect(advanceDialogue).not.toHaveBeenCalled();
  });

  it('renders options as real, focusable buttons and disables locked ones', () => {
    render(<DialogueOverlay />);
    const open = screen.getByRole('button', { name: /ask about the letter/i });
    const locked = screen.getByRole('button', { name: /ask about the vault/i });
    expect(open.hasAttribute('disabled')).toBe(false);
    expect(locked.hasAttribute('disabled')).toBe(true);
  });

  it('selects by keyboard digit only when the option is available', () => {
    render(<DialogueOverlay />);
    fireEvent.keyDown(window, { code: 'Digit2' }); // locked
    expect(chooseDialogue).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { code: 'Digit1' });
    expect(chooseDialogue).toHaveBeenCalledWith(0);
  });

  it('advances on a click but not when a choice swallows it', () => {
    const { container } = render(<DialogueOverlay />);
    fireEvent.click(screen.getByRole('button', { name: /ask about the letter/i }));
    expect(chooseDialogue).toHaveBeenCalledWith(0);
    expect(advanceDialogue).not.toHaveBeenCalled();

    fireEvent.click(container.querySelector('.dialogue') as HTMLElement);
    expect(advanceDialogue).toHaveBeenCalledTimes(1);
  });

  it('shows the whole page immediately in instant-text mode, with page count', () => {
    render(<DialogueOverlay />);
    expect(screen.getByText(PAGE)).toBeTruthy();
    expect(screen.getByText('1/2')).toBeTruthy();
  });

  it('renders nothing while closed', () => {
    useDialogueStore.setState({ open: false });
    const { container } = render(<DialogueOverlay />);
    expect(container.innerHTML).toBe('');
  });
});
