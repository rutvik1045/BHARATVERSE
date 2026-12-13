// GDD §8.7 — dialogue data + runtime. The tree is data (`content/dialogue`),
// this file is the pure walker: pages, options, flag gates. No React.

export interface DialogueOptionDef {
  text: string;
  next: string | null;
  requiresFlag?: string;
  setsFlag?: string;
}

export interface DialogueNodeDef {
  id: string;
  text: string;
  next?: string | null;
  options?: DialogueOptionDef[];
  setsFlag?: string;
}

export interface DialogueDef {
  id: string;
  speaker: string;
  root: string;
  nodes: DialogueNodeDef[];
}

export interface FlagPort {
  has: (flag: string) => boolean;
  set: (flag: string) => void;
}

export interface RuntimeOption {
  text: string;
  locked: boolean;
  next: string | null;
}

export type DialogueAdvance = 'page' | 'node' | 'closed';

const DEFAULT_PAGE_CHARS = 110;

/**
 * Auto-paginate a line at sentence boundaries (§8.7: "body ≤ 2 rendered lines
 * per box"). Text that has no sentence break is split on the nearest space.
 */
export function paginateText(text: string, maxChars = DEFAULT_PAGE_CHARS): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return [trimmed];

  const sentences = trimmed.match(/[^.!?]+[.!?]*\s*/g) ?? [trimmed];
  const pages: string[] = [];
  let current = '';

  const push = () => {
    if (current.trim()) pages.push(current.trim());
    current = '';
  };

  for (const sentence of sentences) {
    if ((current + sentence).trim().length <= maxChars) {
      current += sentence;
      continue;
    }
    push();
    if (sentence.trim().length <= maxChars) {
      current = sentence;
      continue;
    }
    // Single long sentence: break on words.
    let line = '';
    for (const word of sentence.trim().split(/\s+/)) {
      if ((line + ' ' + word).trim().length > maxChars) {
        pages.push(line.trim());
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    current = line ? `${line} ` : '';
  }
  push();
  return pages.length > 0 ? pages : [trimmed];
}

export class DialogueSession {
  readonly dialogue: DialogueDef;
  readonly speakerName: string;
  nodeId: string;
  pages: string[];
  pageIndex = 0;
  private readonly flags: FlagPort;
  private closed = false;

  constructor(dialogue: DialogueDef, speakerName: string, flags: FlagPort) {
    this.dialogue = dialogue;
    this.speakerName = speakerName;
    this.flags = flags;
    this.nodeId = dialogue.root;
    this.pages = [];
    this.enterNode(dialogue.root);
  }

  get done(): boolean {
    return this.closed;
  }

  get page(): string {
    return this.pages[this.pageIndex] ?? '';
  }

  get hasMorePages(): boolean {
    return this.pageIndex < this.pages.length - 1;
  }

  get node(): DialogueNodeDef | undefined {
    return this.dialogue.nodes.find((candidate) => candidate.id === this.nodeId);
  }

  /** Options only appear once the last page of the node is showing. */
  get options(): RuntimeOption[] {
    if (this.hasMorePages) return [];
    const node = this.node;
    if (!node?.options?.length) return [];
    return node.options.map((option) => ({
      text: option.text,
      locked: option.requiresFlag ? !this.flags.has(option.requiresFlag) : false,
      next: option.next,
    }));
  }

  /** Completes the page, or moves to the next node, or closes the dialogue. */
  advance(): DialogueAdvance {
    if (this.closed) return 'closed';
    if (this.hasMorePages) {
      this.pageIndex += 1;
      return 'page';
    }
    const node = this.node;
    if (node?.options?.length) {
      // Waiting on a choice; advancing does nothing.
      return 'page';
    }
    if (node?.next) {
      this.enterNode(node.next);
      return 'node';
    }
    this.closed = true;
    return 'closed';
  }

  choose(index: number): boolean {
    if (this.closed) return false;
    if (this.hasMorePages) return false;
    const node = this.node;
    const option = node?.options?.[index];
    if (!option) return false;
    if (option.requiresFlag && !this.flags.has(option.requiresFlag)) return false;
    if (option.setsFlag) this.flags.set(option.setsFlag);
    if (option.next) {
      this.enterNode(option.next);
    } else {
      this.closed = true;
    }
    return true;
  }

  close(): void {
    this.closed = true;
  }

  private enterNode(nodeId: string): void {
    const node = this.dialogue.nodes.find((candidate) => candidate.id === nodeId);
    if (!node) {
      this.closed = true;
      return;
    }
    this.nodeId = nodeId;
    this.pages = paginateText(node.text);
    this.pageIndex = 0;
    if (node.setsFlag) this.flags.set(node.setsFlag);
  }
}
