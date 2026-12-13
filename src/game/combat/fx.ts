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

/** §15.3 — hard caps so a boss pile-up can never spawn unbounded FX. */
export const FX_CAPS = { sparks: 12, numbers: 10 } as const;

let capScale = 1;

/** §15.1 — the quality tier scales the pooled FX budget (0.5 on low). */
export function setFxCapScale(scale: number): void {
  capScale = Math.min(1, Math.max(0.25, Number.isFinite(scale) ? scale : 1));
}

export function fxCaps(): { sparks: number; numbers: number } {
  return {
    sparks: Math.max(2, Math.round(FX_CAPS.sparks * capScale)),
    numbers: Math.max(2, Math.round(FX_CAPS.numbers * capScale)),
  };
}

export const fxRuntime = {
  pendingSparks: [] as Spark[],
  pendingNumbers: [] as FloatingNumber[],
  /** In-flight counts, written by the renderer for the dev overlay. */
  activeSparks: 0,
  activeNumbers: 0,
};

export function vfxStats(): { sparks: number; numbers: number; caps: { sparks: number; numbers: number } } {
  return {
    sparks: fxRuntime.activeSparks + fxRuntime.pendingSparks.length,
    numbers: fxRuntime.activeNumbers + fxRuntime.pendingNumbers.length,
    caps: fxCaps(),
  };
}

export function spawnSpark(
  x: number,
  y: number,
  z: number,
  color = '#FFD9A0',
  size = 0.55,
): void {
  if (fxRuntime.activeSparks + fxRuntime.pendingSparks.length >= fxCaps().sparks) return;
  fxRuntime.pendingSparks.push({ x, y, z, life: 0.2, maxLife: 0.2, color, size });
}

export function spawnNumber(
  x: number,
  y: number,
  z: number,
  text: string,
  color = '#F6ECDA',
): void {
  if (fxRuntime.activeNumbers + fxRuntime.pendingNumbers.length >= fxCaps().numbers) return;
  fxRuntime.pendingNumbers.push({ x, y, z, life: 0.85, maxLife: 0.85, text, color });
}
