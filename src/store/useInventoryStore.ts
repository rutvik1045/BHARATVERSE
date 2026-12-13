// Inventory + coin purse. Phase 7 needs somewhere for mission rewards to land;
// the browsable inventory screen is Phase 8 (§8.7), so this store deliberately
// stays a plain count map plus coins.
import { create } from 'zustand';

interface InventoryState {
  items: Record<string, number>;
  coins: number;
  addItem: (itemId: string, qty?: number) => void;
  addCoins: (amount: number) => void;
  count: (itemId: string) => number;
  has: (itemId: string, min?: number) => boolean;
  snapshot: () => { items: Record<string, number>; coins: number };
  restore: (snapshot: { items: Record<string, number>; coins: number }) => void;
  reset: () => void;
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  items: {},
  coins: 0,
  addItem: (itemId, qty = 1) =>
    set((state) => ({
      items: { ...state.items, [itemId]: (state.items[itemId] ?? 0) + Math.max(1, qty) },
    })),
  addCoins: (amount) =>
    set((state) => ({ coins: Math.max(0, state.coins + Math.round(amount)) })),
  count: (itemId) => get().items[itemId] ?? 0,
  has: (itemId, min = 1) => (get().items[itemId] ?? 0) >= min,
  snapshot: () => ({ items: { ...get().items }, coins: get().coins }),
  restore: (snapshot) => set({ items: { ...snapshot.items }, coins: snapshot.coins }),
  reset: () => set({ items: {}, coins: 0 }),
}));
