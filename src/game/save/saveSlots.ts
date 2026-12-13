// Slot storage. One slot for the slice (§12.1 keeps the contract multi-slot
// ready). Everything here is synchronous and side-effect free apart from the
// storage calls, so it is fully testable with a fake storage.
import { loadSave, type LoadResult, type SaveV1 } from '../../utils/saveSchema';

export const SAVE_KEY = 'bharatverse.save.slot1';

export interface KeyValueStore {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function defaultStorage(): KeyValueStore | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

let storageOverride: KeyValueStore | null = null;

/** Tests inject an in-memory store; production uses localStorage. */
export function setSaveStorage(store: KeyValueStore | null): void {
  storageOverride = store;
}

function storage(): KeyValueStore | null {
  return storageOverride ?? defaultStorage();
}

export function readSlot(): string | null {
  try {
    return storage()?.getItem(SAVE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function hasSave(): boolean {
  return readSlot() !== null;
}

export function writeSlot(save: SaveV1): { ok: true } | { ok: false; reason: string } {
  const store = storage();
  if (!store) return { ok: false, reason: 'Storage is unavailable in this browser context.' };
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: `Could not write the save: ${String(error)}` };
  }
}

export function deleteSlot(): void {
  try {
    storage()?.removeItem(SAVE_KEY);
  } catch {
    // A blocked storage removal must not throw into the UI.
  }
}

export function loadSlot(): LoadResult {
  const raw = readSlot();
  if (raw === null) {
    return { ok: false, reason: 'invalid-json', detail: 'No save in slot 1.' };
  }
  return loadSave(raw);
}
