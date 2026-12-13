// GDD §9.1 — every binding lives here, even the ones whose systems land in a
// later phase, so the retrofit cost stays zero. `implemented: false` rows are
// intentionally not shown in the controls UI (§18 honesty clause).

export type Action =
  | 'moveForward'
  | 'moveBack'
  | 'moveLeft'
  | 'moveRight'
  | 'sprint'
  | 'jump'
  | 'interact'
  | 'attack'
  | 'heavy'
  | 'block'
  | 'dodge'
  | 'lockOn'
  | 'inventory'
  | 'map'
  | 'missions'
  | 'pause'
  | 'devOverlay';

export interface Binding {
  action: Action;
  code: string;
  label: string;
  implemented: boolean;
}

export const BINDINGS: Binding[] = [
  { action: 'moveForward', code: 'KeyW', label: 'W', implemented: true },
  { action: 'moveForward', code: 'ArrowUp', label: '↑', implemented: true },
  { action: 'moveBack', code: 'KeyS', label: 'S', implemented: true },
  { action: 'moveBack', code: 'ArrowDown', label: '↓', implemented: true },
  { action: 'moveLeft', code: 'KeyA', label: 'A', implemented: true },
  { action: 'moveLeft', code: 'ArrowLeft', label: '←', implemented: true },
  { action: 'moveRight', code: 'KeyD', label: 'D', implemented: true },
  { action: 'moveRight', code: 'ArrowRight', label: '→', implemented: true },
  { action: 'sprint', code: 'ShiftLeft', label: 'Shift', implemented: true },
  { action: 'sprint', code: 'ShiftRight', label: 'Shift', implemented: true },
  { action: 'jump', code: 'Space', label: 'Space', implemented: true },
  { action: 'pause', code: 'Escape', label: 'Esc', implemented: true },
  { action: 'devOverlay', code: 'F3', label: 'F3', implemented: true },
  { action: 'interact', code: 'KeyE', label: 'E', implemented: false },
  { action: 'attack', code: 'Mouse0', label: 'LMB', implemented: true },
  { action: 'attack', code: 'KeyF', label: 'F', implemented: true },
  { action: 'heavy', code: 'Mouse0Hold', label: 'Hold LMB', implemented: true },
  { action: 'heavy', code: 'KeyH', label: 'H', implemented: true },
  { action: 'block', code: 'Mouse2', label: 'RMB', implemented: true },
  { action: 'block', code: 'KeyC', label: 'C', implemented: true },
  { action: 'dodge', code: 'KeyQ', label: 'Q', implemented: true },
  { action: 'lockOn', code: 'KeyT', label: 'T', implemented: false },
  { action: 'inventory', code: 'Tab', label: 'Tab', implemented: false },
  { action: 'map', code: 'KeyM', label: 'M', implemented: false },
  { action: 'missions', code: 'KeyJ', label: 'J', implemented: false },
];

export const DISPLAY_BINDINGS = BINDINGS.filter((b) => b.implemented);

export function actionForCode(code: string): Action | null {
  const binding = BINDINGS.find((b) => b.code === code);
  return binding ? binding.action : null;
}
