// Owns the single active DialogueSession. DOM UI and the input controller call
// these functions; the pure session stays in dialogueRuntime.
import { getContent } from '../../utils/contentSchema';
import { flagPort } from '../../store/useFlagStore';
import { useDialogueStore } from './dialogueStore';
import { DialogueSession } from './dialogueRuntime';

let session: DialogueSession | null = null;
let activeNpcId: string | null = null;

function publish(): void {
  if (!session) return;
  const store = useDialogueStore.getState();
  const payload = {
    page: session.page,
    pageIndex: session.pageIndex,
    pageCount: session.pages.length,
    options: session.options,
    nodeId: session.nodeId,
  };
  if (!store.open) {
    store.begin({ npcId: activeNpcId ?? '', speakerName: session.speakerName, ...payload });
  } else {
    store.update(payload);
  }
}

/**
 * §7.5 reaction trees: an NPC can carry `variants`, and the first one whose flag
 * is set replaces the base tree. Mission givers use this to change what they say
 * once a mission is handed out, delivered or finished.
 */
export function dialogueIdFor(npcId: string): string | null {
  const content = getContent();
  const npc = content.npcs.find((candidate) => candidate.id === npcId);
  if (!npc) return null;
  for (const variant of npc.variants ?? []) {
    if (flagPort.has(variant.requiresFlag)) return variant.dialogue;
  }
  return npc.dialogue;
}

export function startDialogue(npcId: string): boolean {
  if (session) return false;
  const content = getContent();
  const npc = content.npcs.find((candidate) => candidate.id === npcId);
  if (!npc) return false;
  const dialogueId = dialogueIdFor(npcId) ?? npc.dialogue;
  const dialogue = content.dialogues.find((candidate) => candidate.id === dialogueId);
  if (!dialogue) return false;

  session = new DialogueSession(dialogue, npc.name, flagPort);
  activeNpcId = npcId;
  publish();
  return true;
}

export function advanceDialogue(): void {
  if (!session) return;
  const result = session.advance();
  if (result === 'closed' || session.done) {
    endDialogue();
    return;
  }
  publish();
}

export function chooseDialogue(index: number): void {
  if (!session) return;
  if (!session.choose(index)) return;
  if (session.done) {
    endDialogue();
    return;
  }
  publish();
}

export function closeDialogue(): void {
  if (!session) return;
  session.close();
  endDialogue();
}

export function isDialogueOpen(): boolean {
  return session !== null;
}

export function currentDialogue(): DialogueSession | null {
  return session;
}

function endDialogue(): void {
  session = null;
  activeNpcId = null;
  useDialogueStore.getState().end();
}
