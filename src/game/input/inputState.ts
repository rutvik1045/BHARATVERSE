// Mutable input snapshot. Written by DOM/pointer events, read by the fixed-tick
// game loop. No React state, no per-frame allocation (§15.3).

export interface CombatInputState {
  light: boolean;
  heavy: boolean;
  dodge: boolean;
  blockHeld: boolean;
}

export const combatInput: CombatInputState = {
  light: false,
  heavy: false,
  dodge: false,
  blockHeld: false,
};

export function queueCombatAction(action: 'light' | 'heavy' | 'dodge'): void {
  combatInput[action] = true;
}

export function setBlockHeld(held: boolean): void {
  combatInput.blockHeld = held;
}

/** One-shot flags are cleared by the game loop each tick. */
export function consumeCombatInput(): CombatInputState {
  const snapshot = { ...combatInput };
  combatInput.light = false;
  combatInput.heavy = false;
  combatInput.dodge = false;
  return snapshot;
}

export interface InputState {
  /** Keyboard axes, -1..1. */
  keyboardX: number;
  keyboardZ: number;
  /** Virtual joystick axes, -1..1. */
  joystickX: number;
  joystickZ: number;
  /** Resolved axes (keyboard + joystick, clamped to unit circle). */
  moveX: number;
  moveZ: number;
  sprint: boolean;
  jumpQueued: boolean;
  lookX: number;
  lookY: number;
  zoom: number;
  dragging: boolean;
}

export const inputState: InputState = {
  keyboardX: 0,
  keyboardZ: 0,
  joystickX: 0,
  joystickZ: 0,
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jumpQueued: false,
  lookX: 0,
  lookY: 0,
  zoom: 0,
  dragging: false,
};

export interface InputRuntimeConfig {
  sprintToggle: boolean;
  sensitivity: number;
  sensitivityY: number;
  invertY: boolean;
  blockToggle: boolean;
  deadzone: number;
}

export const inputConfig: InputRuntimeConfig = {
  sprintToggle: true,
  sensitivity: 1,
  sensitivityY: 1,
  invertY: false,
  blockToggle: false,
  deadzone: 0.18,
};

const keysDown = new Set<string>();

export function setKey(code: string, down: boolean): void {
  if (down) keysDown.add(code);
  else keysDown.delete(code);
}

export function clearInput(): void {
  keysDown.clear();
  inputState.keyboardX = 0;
  inputState.keyboardZ = 0;
  inputState.joystickX = 0;
  inputState.joystickZ = 0;
  inputState.moveX = 0;
  inputState.moveZ = 0;
  inputState.sprint = false;
  inputState.jumpQueued = false;
  inputState.lookX = 0;
  inputState.lookY = 0;
  inputState.zoom = 0;
  inputState.dragging = false;
  combatInput.light = false;
  combatInput.heavy = false;
  combatInput.dodge = false;
  combatInput.blockHeld = false;
}

/** Recomputes resolved axes after any keyboard/joystick change. */
export function recomputeAxes(): void {
  let x = inputState.keyboardX + inputState.joystickX;
  let z = inputState.keyboardZ + inputState.joystickZ;
  const magnitude = Math.hypot(x, z);
  if (magnitude > 1) {
    x /= magnitude;
    z /= magnitude;
  }
  if (Math.hypot(x, z) < inputConfig.deadzone) {
    x = 0;
    z = 0;
  }
  inputState.moveX = x;
  inputState.moveZ = z;
}

export function setKeyboardAxes(forward: boolean, back: boolean, left: boolean, right: boolean): void {
  inputState.keyboardZ = (forward ? 1 : 0) - (back ? 1 : 0);
  inputState.keyboardX = (right ? 1 : 0) - (left ? 1 : 0);
  recomputeAxes();
}

export function setJoystick(x: number, z: number): void {
  inputState.joystickX = x;
  inputState.joystickZ = z;
  recomputeAxes();
}

export function setSprint(active: boolean): void {
  inputState.sprint = active;
}

export function queueJump(): void {
  inputState.jumpQueued = true;
}

export function consumeJump(): boolean {
  if (!inputState.jumpQueued) return false;
  inputState.jumpQueued = false;
  return true;
}

export function addLook(dx: number, dy: number): void {
  inputState.lookX += dx * inputConfig.sensitivity;
  inputState.lookY += dy * inputConfig.sensitivityY * (inputConfig.invertY ? -1 : 1);
}

export function consumeLook(): { x: number; y: number } {
  const x = inputState.lookX;
  const y = inputState.lookY;
  inputState.lookX = 0;
  inputState.lookY = 0;
  return { x, y };
}

/** Clears one-shot state (look deltas, queued jump) without touching held keys. */
export function dropTransient(): void {
  inputState.lookX = 0;
  inputState.lookY = 0;
  inputState.zoom = 0;
  inputState.jumpQueued = false;
}

export function addZoom(delta: number): void {
  inputState.zoom += delta;
}

export function consumeZoom(): number {
  const value = inputState.zoom;
  inputState.zoom = 0;
  return value;
}

export function isKeyDown(code: string): boolean {
  return keysDown.has(code);
}
