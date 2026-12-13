import { describe, expect, it } from 'vitest';

import { checksumFor, createSave, fnv1a, loadSave, SAVE_MAX_BYTES, type SaveV1 } from './saveSchema';

function baseSave(overrides: Partial<Omit<SaveV1, 'saveVersion' | 'checksum' | 'createdAt'>> = {}) {
  return createSave({
    playtimeSec: 4321,
    chapter: 'CH1',
    zone: 'Z2_TOWN',
    timeOfDay: 'dusk',
    player: {
      pos: [12.4, 0.02, -88.1],
      rotY: 1.57,
      hp: 86,
      hpMax: 110,
      stamina: 58,
      level: 2,
      xp: 134,
      xpToNext: 150,
      coins: 60,
    },
    inventory: [
      { id: 'ITM_SWORD_01', qty: 1, equipped: true },
      { id: 'ITM_SHARD_01', qty: 3 },
    ],
    missions: { completed: ['M1'], active: ['M2'], objectives: { M2: ['O1'] } },
    locationsDiscovered: ['POI_KERASI', 'POI_GATE', 'POI_MARKET'],
    flags: { prologue_done: true, m1_complete: true },
    settings: { quality: 'auto', reducedMotion: false },
    checkpoint: { id: 'CP_M2_START', respawnPos: [2, 0, -120.5] },
    ...overrides,
  });
}

describe('save checksum (§12.1)', () => {
  it('is deterministic FNV-1a', () => {
    expect(fnv1a('')) .toBe('fnv1a:811c9dc5');
    expect(fnv1a('bharatverse')).toBe(fnv1a('bharatverse'));
    expect(fnv1a('bharatverse')).not.toBe(fnv1a('Bharatverse'));
  });

  it('round-trips a created save', () => {
    const save = baseSave();
    const result = loadSave(JSON.stringify(save));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.save.player.hp).toBe(86);
      expect(result.save.missions.active).toEqual(['M2']);
      expect(result.save.zone).toBe('Z2_TOWN');
      expect(result.save.timeOfDay).toBe('dusk');
    }
  });
});

describe('save integrity paths (§12.2 / §19.7)', () => {
  it('reports invalid JSON instead of throwing', () => {
    const result = loadSave('{"saveVersion":1,');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('invalid-json');
  });

  it('refuses a future save version rather than guessing', () => {
    const save = { ...baseSave(), saveVersion: 99 };
    const result = loadSave(JSON.stringify(save));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('future-version');
  });

  it('quarantines a save whose payload was edited after checksum', () => {
    const save = baseSave();
    save.player.hp = 1;
    const result = loadSave(JSON.stringify(save));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('damaged');
  });

  it('rejects an oversized document', () => {
    const result = loadSave('x'.repeat(SAVE_MAX_BYTES + 1));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('too-large');
  });

  it('drops unknown mission ids instead of crashing', () => {
    const save = baseSave({
      missions: { completed: ['M1'], active: ['M2', 'M99'], objectives: {} },
    });
    // Re-checksum after deliberately adding an unknown mission id.
    const { checksum: _checksum, ...rest } = save;
    const resigned = { ...rest, checksum: checksumFor({ ...rest, saveVersion: 1 } as SaveV1) };
    void _checksum;
    const result = loadSave(JSON.stringify(resigned));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.save.missions.active).toEqual(['M2']);
      expect(result.warnings.length).toBe(1);
    }
  });

  it('rejects a schema-invalid document', () => {
    const save = baseSave();
    // @ts-expect-error deliberately breaking the schema in a test
    save.player.hpMax = 'lots';
    const result = loadSave(JSON.stringify(save));
    expect(result.ok).toBe(false);
  });
});
