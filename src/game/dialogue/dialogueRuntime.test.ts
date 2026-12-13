import { describe, expect, it } from 'vitest';

import { getContent } from '../../utils/contentSchema';
import { DialogueSession, paginateText, type DialogueDef, type FlagPort } from './dialogueRuntime';

const content = getContent();
const byId = (id: string) => content.dialogues.find((dialogue) => dialogue.id === id)!;

function flagPort(initial: string[] = []) {
  const set = new Set(initial);
  const port: FlagPort & { values: Set<string> } = {
    values: set,
    has: (flag) => set.has(flag),
    set: (flag) => {
      set.add(flag);
    },
  };
  return port;
}

describe('paginateText (§8.7)', () => {
  it('keeps short lines on one page', () => {
    expect(paginateText('Cold water carries strange things.')).toEqual([
      'Cold water carries strange things.',
    ]);
  });

  it('splits on sentence boundaries under the budget', () => {
    const pages = paginateText(
      'First sentence is short. Second sentence is also short. Third one closes the box.',
      45,
    );
    expect(pages).toHaveLength(3);
    for (const page of pages) expect(page.length).toBeLessThanOrEqual(45);
    expect(pages[0]).toBe('First sentence is short.');
  });

  it('breaks a long sentence on words rather than characters', () => {
    const pages = paginateText('word '.repeat(40), 30);
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      expect(page.length).toBeLessThanOrEqual(30);
      expect(page.startsWith(' ')).toBe(false);
      expect(page.endsWith(' ')).toBe(false);
    }
  });
});

describe('DialogueSession on shipped content', () => {
  it('walks Bhuvan\'s tree through options, paging and flags', () => {
    const flags = flagPort();
    const session = new DialogueSession(byId('dlg_bhuvan_root'), 'Elder Bhuvan', flags);

    expect(session.nodeId).toBe('b1');
    expect(session.page).toContain('boats');
    expect(session.options).toHaveLength(0);

    expect(session.advance()).toBe('node');
    expect(session.nodeId).toBe('b2');
    expect(session.advance()).toBe('node');
    expect(session.nodeId).toBe('b3');
    expect(session.options).toHaveLength(2);

    // Choosing "I will go" sets the flag and moves on.
    expect(session.choose(1)).toBe(true);
    expect(session.nodeId).toBe('b5');
    expect(flags.has('prologue_done')).toBe(true);

    expect(session.advance()).toBe('closed');
    expect(session.done).toBe(true);
  });

  it('rewinds to the question branch and sets the flag there too', () => {
    const flags = flagPort();
    const session = new DialogueSession(byId('dlg_bhuvan_root'), 'Elder Bhuvan', flags);
    session.advance();
    session.advance();
    session.choose(0);
    expect(session.nodeId).toBe('b4');
    expect(flags.has('prologue_done')).toBe(true);
    expect(session.advance()).toBe('node');
    expect(session.nodeId).toBe('b5');
  });

  it('locks options whose flag is missing and refuses to choose them', () => {
    const dialogue: DialogueDef = {
      id: 'dlg_probe',
      speaker: 'NPC_KETAN',
      root: 'n1',
      nodes: [
        {
          id: 'n1',
          text: 'Need the charm first.',
          options: [
            { text: 'Thanks.', next: null },
            { text: 'About the charm…', next: 'n2', requiresFlag: 'm3_started' },
          ],
        },
        { id: 'n2', text: 'The river took it.', next: null },
      ],
    };
    const flags = flagPort();
    const locked = new DialogueSession(dialogue, 'Ketan', flags);
    expect(locked.options[1].locked).toBe(true);
    expect(locked.choose(1)).toBe(false);
    expect(locked.nodeId).toBe('n1');

    flags.set('m3_started');
    const unlocked = new DialogueSession(dialogue, 'Ketan', flags);
    expect(unlocked.options[1].locked).toBe(false);
    expect(unlocked.choose(1)).toBe(true);
    expect(unlocked.nodeId).toBe('n2');
  });

  it('closes on an option with a null next', () => {
    const session = new DialogueSession(byId('dlg_dhanraj_root'), 'Dhanraj', flagPort());
    expect(session.choose(1)).toBe(true);
    expect(session.nodeId).toBe('d5');
    expect(session.advance()).toBe('closed');
  });

  it('pages long node text before showing options', () => {
    const dialogue: DialogueDef = {
      id: 'dlg_long',
      speaker: 'NPC_KETAN',
      root: 'n1',
      nodes: [
        {
          id: 'n1',
          text: `${'A long opening line that keeps going. '.repeat(6)}`,
          options: [{ text: 'Go on.', next: null }],
        },
      ],
    };
    const session = new DialogueSession(dialogue, 'Ketan', flagPort());
    expect(session.pages.length).toBeGreaterThan(1);
    expect(session.options).toHaveLength(0);
    while (session.hasMorePages) session.advance();
    expect(session.options).toHaveLength(1);
  });

  it('walks every shipped tree from root to a close without dead ends', () => {
    for (const dialogue of content.dialogues) {
      const flags = flagPort([
        'prologue_done',
        'prologue_started',
        'm1_started',
        'm2_started',
        'm3_started',
        'm3_charm_found',
      ]);
      const session = new DialogueSession(dialogue, dialogue.speaker, flags);
      let guard = 0;
      while (!session.done && guard < 40) {
        guard += 1;
        if (session.options.length > 0) {
          const pick = session.options.findIndex((option) => !option.locked);
          session.choose(pick >= 0 ? pick : 0);
        } else {
          session.advance();
        }
      }
      expect(session.done).toBe(true);
    }
  });
});
