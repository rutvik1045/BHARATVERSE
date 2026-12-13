import { create } from 'zustand';

interface CombatUiState {
  gameOver: boolean;
  killCount: number;
  /** Group-alert shouts this encounter — drives the bark/toast line. */
  shoutCount: number;
  lastEvent: string;
  setGameOver: (value: boolean) => void;
  noteKill: () => void;
  noteShout: () => void;
  setLastEvent: (value: string) => void;
  reset: () => void;
}

export const useCombatStore = create<CombatUiState>((set) => ({
  gameOver: false,
  killCount: 0,
  shoutCount: 0,
  lastEvent: '',
  setGameOver: (gameOver) => set({ gameOver }),
  noteKill: () => set((state) => ({ killCount: state.killCount + 1 })),
  noteShout: () => set((state) => ({ shoutCount: state.shoutCount + 1, lastEvent: 'shout' })),
  setLastEvent: (lastEvent) => set({ lastEvent }),
  reset: () => set({ gameOver: false, killCount: 0, shoutCount: 0, lastEvent: '' }),
}));
