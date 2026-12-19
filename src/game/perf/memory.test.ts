// §15.1 / §15.2 — the overlay's memory verdict.
import { describe, expect, it } from 'vitest';

import { formatMemory, memoryReading } from './memory';

describe('memory budget (§15.1)', () => {
  it('sums heap and texture memory and reports headroom', () => {
    const reading = memoryReading({ heapMb: 210, textureMb: 90, budgetMb: 700 });
    expect(reading.totalMb).toBe(300);
    expect(reading.headroomMb).toBe(400);
    expect(reading.overBudget).toBe(false);
  });

  it('flags a breach instead of rounding it away', () => {
    const reading = memoryReading({ heapMb: 650, textureMb: 80, budgetMb: 700 });
    expect(reading.overBudget).toBe(true);
    expect(reading.headroomMb).toBe(-30);
    expect(formatMemory(reading)).toContain('over by 30 MB');
  });

  it('treats a budget of zero as 1 MB rather than dividing by nothing', () => {
    const reading = memoryReading({ heapMb: 5, textureMb: 0, budgetMb: 0 });
    expect(reading.budgetMb).toBe(1);
    expect(reading.overBudget).toBe(true);
  });

  it('ignores negative or NaN readings', () => {
    const reading = memoryReading({ heapMb: Number.NaN, textureMb: -4, budgetMb: 700 });
    expect(reading.totalMb).toBe(0);
    expect(reading.overBudget).toBe(false);
  });
});
