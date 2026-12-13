// Persistent player state (GDD §13.1 state-ownership rule). Transient positions
// live in the game runtime; `PlayerBridge` copies a small snapshot in at 2 Hz.
import { create } from 'zustand';

export interface PlayerSnapshotState {
  hp: number;
  hpMax: number;
  stamina: number;
  staminaMax: number;
  level: number;
  xp: number;
  xpToNext: number;
  pos: [number, number, number];
  speed: number;
  state: string;
  grounded: boolean;
  winded: boolean;
  kills: number;
  update: (patch: Partial<Omit<PlayerSnapshotState, 'update'>>) => void;
}

export const usePlayerStore = create<PlayerSnapshotState>((set) => ({
  hp: 100,
  hpMax: 100,
  stamina: 100,
  staminaMax: 100,
  level: 1,
  xp: 0,
  xpToNext: 100,
  pos: [0, 0, 0],
  speed: 0,
  state: 'idle',
  grounded: true,
  winded: false,
  kills: 0,
  update: (patch) => set(patch),
}));
