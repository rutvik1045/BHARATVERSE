// NPC-facing UI state: the interaction prompt target and the bark line queue.
import { create } from 'zustand';

export interface PromptTarget {
  /** Present for NPC targets; world objects carry `worldId` instead. */
  npcId?: string;
  worldId?: string;
  kind?: 'mission' | 'npc' | 'pickup';
  name: string;
  verb: string;
  x: number;
  y: number;
  z: number;
}

export interface BarkLine {
  key: string;
  npcId: string;
  text: string;
  at: number;
}

interface NpcUiState {
  prompt: PromptTarget | null;
  barks: BarkLine[];
  setPrompt: (prompt: PromptTarget | null) => void;
  pushBark: (line: BarkLine) => void;
  dismissBark: (key: string) => void;
  reset: () => void;
}

export const useNpcStore = create<NpcUiState>((set) => ({
  prompt: null,
  barks: [],
  setPrompt: (prompt) => set({ prompt }),
  pushBark: (line) =>
    set((state) => ({
      // One visible bark at a time (§8.13): newest wins, older ones drop.
      barks: [...state.barks.slice(-2), line],
    })),
  dismissBark: (key) => set((state) => ({ barks: state.barks.filter((b) => b.key !== key) })),
  reset: () => set({ prompt: null, barks: [] }),
}));
