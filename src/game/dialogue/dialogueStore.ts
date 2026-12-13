// Mirrors the active dialogue session into React-readable state. The session
// object itself stays in dialogueController (single owner).
import { create } from 'zustand';

import type { RuntimeOption } from './dialogueRuntime';

interface DialogueUiState {
  open: boolean;
  npcId: string | null;
  speakerName: string;
  page: string;
  pageIndex: number;
  pageCount: number;
  options: RuntimeOption[];
  nodeId: string;
  begin: (data: {
    npcId: string;
    speakerName: string;
    page: string;
    pageIndex: number;
    pageCount: number;
    options: RuntimeOption[];
    nodeId: string;
  }) => void;
  update: (data: {
    page: string;
    pageIndex: number;
    pageCount: number;
    options: RuntimeOption[];
    nodeId: string;
  }) => void;
  end: () => void;
}

export const useDialogueStore = create<DialogueUiState>((set) => ({
  open: false,
  npcId: null,
  speakerName: '',
  page: '',
  pageIndex: 0,
  pageCount: 1,
  options: [],
  nodeId: '',
  begin: (data) => set({ open: true, ...data }),
  update: (data) => set(data),
  end: () =>
    set({
      open: false,
      npcId: null,
      speakerName: '',
      page: '',
      pageIndex: 0,
      pageCount: 1,
      options: [],
      nodeId: '',
    }),
}));
