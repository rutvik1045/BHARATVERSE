// §15.1 / §15.2 — memory is a budget, not a vibe. The overlay reports JS heap
// plus an estimate of GPU-resident textures against the device ceiling.
export interface MemoryReading {
  heapMb: number;
  textureMb: number;
  totalMb: number;
  budgetMb: number;
  headroomMb: number;
  overBudget: boolean;
}

function safe(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function memoryReading(input: {
  heapMb: number;
  textureMb: number;
  budgetMb: number;
}): MemoryReading {
  const heapMb = safe(input.heapMb);
  const textureMb = safe(input.textureMb);
  const budgetMb = safe(input.budgetMb) || 1;
  const totalMb = Math.round((heapMb + textureMb) * 10) / 10;
  return {
    heapMb: Math.round(heapMb * 10) / 10,
    textureMb: Math.round(textureMb * 10) / 10,
    totalMb,
    budgetMb,
    headroomMb: Math.round((budgetMb - totalMb) * 10) / 10,
    overBudget: totalMb > budgetMb,
  };
}

export function formatMemory(reading: MemoryReading): string {
  const sign = reading.overBudget ? 'over by' : 'headroom';
  const value = reading.overBudget ? -reading.headroomMb : reading.headroomMb;
  return `${reading.totalMb} / ${reading.budgetMb} MB · ${sign} ${value} MB`;
}
