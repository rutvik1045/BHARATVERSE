import { create } from 'zustand';

interface CombatUiState {
  gameOver: boolean;
  killCount: number;
  lastEvent: string;
  setGameOver: (value: boolean) => void;
  noteKill: () => void;
  setLastEvent: (value: string) => void;
  reset: () => void;
}

export const useCombatStore = create<CombatUiState>((set) => ({
  gameOver: false,
  killCount: 0,
  lastEvent: '',
  setGameOver: (gameOver) => set({ gameOver }),
  noteKill: () => set((state) => ({ killCount: state.killCount + 1 })),
  setLastEvent: (lastEvent) => set({ lastEvent }),
  reset: () => set({ gameOver: false, killCount: 0, lastEvent: '' }),
}));
