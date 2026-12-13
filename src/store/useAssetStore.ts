import { create } from 'zustand';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface AssetState {
  status: LoadStatus;
  progress: number;
  loaded: number;
  total: number;
  label: string;
  error: string | null;
  textureCount: number;
  textureMegabytes: number;
  begin: (label: string) => void;
  update: (loaded: number, total: number, label: string) => void;
  complete: (textureCount: number, textureMegabytes: number) => void;
  fail: (message: string) => void;
  reset: () => void;
}

export const useAssetStore = create<AssetState>((set) => ({
  status: 'idle',
  progress: 0,
  loaded: 0,
  total: 0,
  label: '',
  error: null,
  textureCount: 0,
  textureMegabytes: 0,
  begin: (label) => set({ status: 'loading', label, progress: 0, loaded: 0, total: 0, error: null }),
  update: (loaded, total, label) =>
    set({
      loaded,
      total,
      label,
      progress: total > 0 ? Math.min(1, loaded / total) : 0,
    }),
  complete: (textureCount, textureMegabytes) =>
    set({ status: 'ready', progress: 1, textureCount, textureMegabytes }),
  fail: (message) => set({ status: 'error', error: message, progress: 0 }),
  reset: () => set({ status: 'idle', progress: 0, loaded: 0, total: 0, label: '', error: null }),
}));
