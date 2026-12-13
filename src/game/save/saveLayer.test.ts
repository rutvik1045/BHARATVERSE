// §12.1 save layer: slot storage, capture/apply round-trip, mission rebuild and
// the §8.4 save gate. No browser: storage is injected with a fake store.
import { beforeEach, describe, expect, it } from 'vitest';

import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTimeStore } from '../../store/useTimeStore';
import { useUiStore } from '../../store/useUiStore';
import { createSave, loadSave, type SaveV1 } from '../../utils/saveSchema';
import { resetCheckpoint, setCheckpoint } from '../checkpoint';
import { setCombatDirector } from '../combat/combatSession';
import { closeDialogue, startDialogue } from '../dialogue/dialogueController';
import { useDialogueStore } from '../dialogue/dialogueStore';
import { resetMissionSession, missionRuntime } from '../missions/missionSession';
import type { CombatDirector } from '../combat/combatDirector';
import {
  deleteSlot,
  hasSave,
  loadSlot,
  readSlot,
  SAVE_KEY,
  setSaveStorage,
  writeSlot,
  type KeyValueStore,
} from './saveSlots';
import { applySave, captureSave } from './saveCapture';
import { playClock } from './playClock';
import { consumePendingRestore, peekPendingRestore } from './pendingRestore';
import { saveBlockReason, SAVE_HOSTILE_RADIUS } from './saveRules';
import { missionSnapshotFromSave } from './missionSnapshotFromSave';

function fakeStorage(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

const baseSave = (overrides: Partial<Parameters<typeof createSave>[0]> = {}): SaveV1 =>
  createSave({
    playtimeSec: 0,
    chapter: 'slice-1',
    zone: 'Z1_GATE',
    timeOfDay: 'day',
    player: {
      pos: [0, 0, 0],
      rotY: 0,
      hp: 100,
      hpMax: 100,
      stamina: 100,
      level: 1,
      xp: 0,
      xpToNext: 100,
      coins: 0,
    },
    inventory: [],
    missions: { completed: [], active: [], objectives: {} },
    locationsDiscovered: [],
    flags: {},
    settings: {},
    checkpoint: { id: 'Z1_GATE', respawnPos: [0, 0, 0] },
    ...overrides,
  });

function resetStores(): void {
  useFlagStore.getState().clear();
  useInventoryStore.getState().reset();
  usePlayerStore.setState({
    hp: 100,
    hpMax: 100,
    stamina: 100,
    level: 1,
    xp: 0,
    xpToNext: 100,
    pos: [0, 0, 0],
  });
  useTimeStore.getState().setTimeOfDay('day');
  useSettingsStore.getState().reset();
  closeDialogue();
  useDialogueStore.getState().end();
  resetCheckpoint();
  resetMissionSession();
  playClock.reset(0);
  setCombatDirector(null);
  consumePendingRestore();
}

describe('slot storage (§12.1)', () => {
  it('round-trips a document through the injected store', () => {
    const store = fakeStorage();
    setSaveStorage(store);
    const save = baseSave({ playtimeSec: 75 });
    expect(writeSlot(save).ok).toBe(true);
    expect(store.data.has(SAVE_KEY)).toBe(true);
    expect(hasSave()).toBe(true);
    const loaded = loadSlot();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.save.playtimeSec).toBe(75);
      expect(loaded.save.checksum).toBe(save.checksum);
      expect(loaded.warnings).toEqual([]);
    }
    deleteSlot();
    expect(readSlot()).toBeNull();
    expect(hasSave()).toBe(false);
  });

  it('refuses a tampered document instead of loading half a world', () => {
    const store = fakeStorage();
    setSaveStorage(store);
    const save = baseSave();
    store.setItem(SAVE_KEY, JSON.stringify({ ...save, playtimeSec: 9999 }));
    const loaded = loadSlot();
    expect(loaded.ok).toBe(false);
    if (!loaded.ok) {
      expect(loaded.reason).toBe('damaged');
      expect(loaded.detail.toLowerCase()).toContain('checksum');
    }
  });

  it('reports malformed JSON and missing slots distinctly', () => {
    const store = fakeStorage();
    setSaveStorage(store);
    expect(loadSlot().ok).toBe(false);
    store.setItem(SAVE_KEY, '{ not json');
    const malformed = loadSlot();
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) expect(malformed.reason).toBe('invalid-json');
  });

  it('reports a storage write failure rather than throwing', () => {
    const failing: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {},
    };
    setSaveStorage(failing);
    const result = writeSlot(baseSave());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('QuotaExceeded');
  });
});

describe('capture and apply (§12.1)', () => {
  beforeEach(() => {
    resetStores();
    setSaveStorage(fakeStorage());
  });

  it('captures flags, items, coins, time, checkpoint and playtime', () => {
    useFlagStore.getState().setFlag('m01_started');
    useFlagStore.getState().setFlag('location:POI_GATE');
    useInventoryStore.getState().addItem('ITM_LETTER_01', 1);
    useInventoryStore.getState().addItem('ITM_SPICE_01', 3);
    useInventoryStore.getState().addCoins(42);
    useTimeStore.getState().setTimeOfDay('dusk');
    setCheckpoint('Z2_TOWN', [4, 0, 8]);
    playClock.reset(123.4);
    usePlayerStore.setState({ hp: 61, level: 3, xp: 40 });

    const save = captureSave();
    expect(save.zone).toBe('Z1_GATE');
    expect(save.timeOfDay).toBe('dusk');
    expect(save.playtimeSec).toBe(123);
    expect(save.flags.m01_started).toBe(true);
    expect(save.locationsDiscovered).toEqual(['POI_GATE']);
    expect(save.inventory).toEqual(
      expect.arrayContaining([
        { id: 'ITM_LETTER_01', qty: 1 },
        { id: 'ITM_SPICE_01', qty: 3 },
      ]),
    );
    expect(save.player.coins).toBe(42);
    expect(save.player.hp).toBe(61);
    expect(save.checkpoint.id).toBe('Z2_TOWN');
    expect(save.checkpoint.respawnPos).toEqual([4, 0, 8]);
    expect(save.checksum).toMatch(/^fnv1a:[0-9a-f]{8}$/);
  });

  it('applies a save back into the stores and stages the restore', () => {
    const save = baseSave({
      playtimeSec: 240,
      zone: 'Z2_TOWN',
      timeOfDay: 'dusk',
      player: {
        pos: [2.5, 0, -7],
        rotY: 1.2,
        hp: 44,
        hpMax: 100,
        stamina: 70,
        level: 2,
        xp: 30,
        xpToNext: 180,
        coins: 17,
      },
      inventory: [{ id: 'ITM_CHARM_01', qty: 1 }],
      flags: { m02_started: true, 'location:POI_MARKET': true },
      checkpoint: { id: 'Z2_TOWN', respawnPos: [1, 0, 2] },
      settings: { sensitivity: 2.2, showHud: false },
    });

    applySave(save);

    expect(useFlagStore.getState().flags.m02_started).toBe(true);
    expect(useInventoryStore.getState().items.ITM_CHARM_01).toBe(1);
    expect(useInventoryStore.getState().coins).toBe(17);
    expect(useTimeStore.getState().timeOfDay).toBe('dusk');
    expect(useSettingsStore.getState().sensitivity).toBeCloseTo(2.2, 5);
    expect(useSettingsStore.getState().showHud).toBe(false);
    expect(playClock.seconds()).toBe(240);

    const restore = peekPendingRestore();
    expect(restore).not.toBeNull();
    expect(restore?.zone).toBe('Z2_TOWN');
    expect(restore?.pos).toEqual([2.5, 0, -7]);
    expect(restore?.rotY).toBeCloseTo(1.2, 5);
    expect(restore?.hp).toBe(44);
    expect(restore?.level).toBe(2);
    expect(restore?.playtimeSec).toBe(240);

    // beginLoad was called: the shell is moved to the loading screen for that zone.
    expect(useUiStore.getState().pendingZone).toBe('Z2_TOWN');
    expect(consumePendingRestore()?.zone).toBe('Z2_TOWN');
    expect(peekPendingRestore()).toBeNull();
  });

  it('clamps hostile settings from a hand-edited save', () => {
    applySave(baseSave({ settings: { sensitivity: 99, renderScale: 0.01 } }));
    expect(useSettingsStore.getState().sensitivity).toBeLessThanOrEqual(3);
    expect(useSettingsStore.getState().renderScale).toBeGreaterThanOrEqual(0.5);
  });
});

describe('mission snapshot rebuild (§12.1)', () => {
  it('restores completed missions, objectives and exactly-once payouts', () => {
    const runtime = missionRuntime();
    const snapshot = missionSnapshotFromSave(
      runtime.missions,
      {
        completed: ['M1'],
        active: ['M2'],
        objectives: { M2: ['O1'] },
      },
      { dhanraj_pressed: true, 'location:POI_GATE': true },
    );

    expect(snapshot.states.M1).toBe('complete');
    expect(snapshot.states.M2).toBe('active');
    expect(snapshot.states.M3).toBe('locked');
    expect(snapshot.rewardsGranted).toContain('M1');
    expect(snapshot.optionalGranted).toContain('M2:S1');
    // A completed mission's remaining objectives are complete, not locked.
    const m01Objectives = snapshot.objectiveStates.M1;
    expect(Object.values(m01Objectives).every((state) => state === 'complete')).toBe(true);
  });

  it('keeps a repeating optional objective unclaimed when its flag is absent', () => {
    const runtime = missionRuntime();
    const withoutFlag = missionSnapshotFromSave(runtime.missions, { completed: [], active: [], objectives: {} }, {});
    expect(withoutFlag.optionalGranted).toEqual([]);
    expect(withoutFlag.rewardsGranted).toEqual([]);
  });
});

describe('save gate (§8.4)', () => {
  beforeEach(() => {
    resetStores();
  });

  it('allows saving in free play', () => {
    expect(saveBlockReason()).toBeNull();
  });

  it('blocks while a dialogue is open', () => {
    expect(startDialogue('NPC_ELDER_BHUVAN')).toBe(true);
    expect(saveBlockReason()).toContain('conversation');
    closeDialogue();
    expect(saveBlockReason()).toBeNull();
  });

  it('blocks a hostile in combat inside 20 m and allows one further away', () => {
    const enemy = (x: number, alive: boolean, inCombat: boolean) => ({
      position: { x, y: 0, z: 0 },
      brain: { alive, inCombat },
    });
    const director = (enemies: unknown[]) => ({ enemies }) as unknown as CombatDirector;

    setCombatDirector(director([enemy(SAVE_HOSTILE_RADIUS - 1, true, true)]));
    expect(saveBlockReason()).toContain('20 m');

    setCombatDirector(director([enemy(SAVE_HOSTILE_RADIUS + 1, true, true)]));
    expect(saveBlockReason()).toBeNull();

    // A corpse is not a threat, and a calm enemy does not lock the save button.
    setCombatDirector(director([enemy(1, false, true)]));
    expect(saveBlockReason()).toBeNull();
    setCombatDirector(director([enemy(1, true, false)]));
    expect(saveBlockReason()).toBeNull();
  });
});

describe('schema parity', () => {
  it('rejects a document without zone/timeOfDay (Phase 8 fields)', () => {
    const save = baseSave();
    const withoutZone = { ...save } as Record<string, unknown>;
    delete withoutZone.zone;
    const result = loadSave(JSON.stringify(withoutZone));
    expect(result.ok).toBe(false);
  });
});
