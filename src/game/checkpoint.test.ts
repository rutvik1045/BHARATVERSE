// §8.11 — checkpoint identity is per zone and never leaks across zones.
import { beforeEach, describe, expect, it } from 'vitest';

import { checkpointFor, currentCheckpoint, resetCheckpoint, setCheckpoint } from './checkpoint';

beforeEach(() => resetCheckpoint());

describe('checkpoint store', () => {
  it('returns the fallback until a checkpoint exists for the zone', () => {
    expect(checkpointFor('Z1_GATE', [0, 1, 20])).toEqual([0, 1, 20]);
    setCheckpoint('Z1_GATE', [3, 0.5, 4]);
    expect(checkpointFor('Z1_GATE', [0, 1, 20])).toEqual([3, 0.5, 4]);
    // Another zone must not inherit it.
    expect(checkpointFor('Z2_TOWN', [0, 1, 16])).toEqual([0, 1, 16]);
    expect(currentCheckpoint()?.zoneId).toBe('Z1_GATE');
  });

  it('copies positions so callers cannot mutate the checkpoint by reference', () => {
    const pos: [number, number, number] = [1, 2, 3];
    setCheckpoint('Z1_GATE', pos);
    pos[0] = 99;
    const read = checkpointFor('Z1_GATE', [0, 0, 0]);
    expect(read[0]).toBe(1);
    read[2] = 42;
    expect(checkpointFor('Z1_GATE', [0, 0, 0])[2]).toBe(3);
  });

  it('clears on reset', () => {
    setCheckpoint('Z2_TOWN', [5, 0, 5]);
    resetCheckpoint();
    expect(currentCheckpoint()).toBeNull();
    expect(checkpointFor('Z2_TOWN', [0, 0, 0])).toEqual([0, 0, 0]);
  });
});
