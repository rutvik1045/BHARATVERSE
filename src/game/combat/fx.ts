// Pooled combat feedback (§7.3 feedback checklist). Filled by CombatDirector,
// consumed by the CombatFx renderer — no allocation in the render loop.
export interface Spark {
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingNumber {
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

export const fxRuntime = {
  pendingSparks: [] as Spark[],
  pendingNumbers: [] as FloatingNumber[],
};

export function spawnSpark(
  x: number,
  y: number,
  z: number,
  color = '#FFD9A0',
  size = 0.55,
): void {
  if (fxRuntime.pendingSparks.length >= 12) return;
  fxRuntime.pendingSparks.push({ x, y, z, life: 0.2, maxLife: 0.2, color, size });
}

export function spawnNumber(
  x: number,
  y: number,
  z: number,
  text: string,
  color = '#F6ECDA',
): void {
  if (fxRuntime.pendingNumbers.length >= 10) return;
  fxRuntime.pendingNumbers.push({ x, y, z, life: 0.85, maxLife: 0.85, text, color });
}
