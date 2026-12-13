// GDD §9 — one place that owns every DOM listener. Input is written into the
// mutable state module, never into React state.
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

import { getContent } from '../../utils/contentSchema';
import {
  advanceDialogue,
  chooseDialogue,
  closeDialogue,
} from '../dialogue/dialogueController';
import { useDialogueStore } from '../dialogue/dialogueStore';
import { requestWorldInteract } from '../interaction/interactionSession';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useUiStore } from '../../store/useUiStore';
import { actionForCode } from './inputMap';
import {
  addLook,
  addZoom,
  clearInput,
  combatInput,
  dropTransient,
  inputConfig,
  inputState,
  isKeyDown,
  queueCombatAction,
  queueJump,
  setBlockHeld,
  setJoystick,
  setKey,
  setKeyboardAxes,
  setSprint,
} from './inputState';

const MOVE_KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};

const LOOK_DEGREES_PER_PIXEL = 0.16;
const CLICK_MAX_MOVE_PX = 6;
const HEAVY_HOLD_MS = 350;

function refreshAxes(): void {
  setKeyboardAxes(
    MOVE_KEYS.forward.some(isKeyDown),
    MOVE_KEYS.back.some(isKeyDown),
    MOVE_KEYS.left.some(isKeyDown),
    MOVE_KEYS.right.some(isKeyDown),
  );
}

export function InputController(): null {
  const gl = useThree((state) => state.gl);
  const sprintToggle = useSettingsStore((s) => s.sprintToggle);
  const sensitivity = useSettingsStore((s) => s.sensitivity);
  const sensitivityY = useSettingsStore((s) => s.sensitivityY);
  const invertY = useSettingsStore((s) => s.invertY);
  const blockToggle = useSettingsStore((s) => s.blockToggle);

  useEffect(() => {
    inputConfig.sprintToggle = sprintToggle;
    inputConfig.sensitivity = sensitivity;
    inputConfig.sensitivityY = sensitivityY;
    inputConfig.invertY = invertY;
    inputConfig.blockToggle = blockToggle;
    inputConfig.deadzone = getContent().tuning.input.deadzone;
  }, [sprintToggle, sensitivity, sensitivityY, invertY, blockToggle]);

  // A pause must not queue a jump, an attack or a camera whip for resume.
  useEffect(
    () =>
      useUiStore.subscribe((state) => {
        if (state.paused) {
          dropTransient();
          clearInput();
        }
      }),
    [],
  );

  useEffect(() => {
    const canvas = gl.domElement;
    let lastX = 0;
    let lastY = 0;
    let movedPixels = 0;
    let downAt = 0;
    let activePointer: number | null = null;
    let activeButton = 0;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        if (event.code === 'Space') event.preventDefault();
        return;
      }

      // Dialogue owns the keyboard while it is open (§8.7).
      if (useDialogueStore.getState().open) {
        if (event.code === 'Escape') {
          event.preventDefault();
          closeDialogue();
          return;
        }
        if (event.code === 'Space' || event.code === 'Enter' || event.code === 'KeyE') {
          event.preventDefault();
          advanceDialogue();
          return;
        }
        if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
          event.preventDefault();
          chooseDialogue(Number(event.code.slice(5)) - 1);
          return;
        }
        return;
      }
      const uiStateNow = useUiStore.getState();
      if (uiStateNow.panel !== 'none' && event.code !== 'Escape' && event.code !== 'F3') {
        return; // pause screens own the keyboard
      }

      const action = actionForCode(event.code);
      if (!action) return;

      switch (action) {
        case 'pause': {
          event.preventDefault();
          const ui = useUiStore.getState();
          if (ui.screen !== 'game') return;
          if (ui.panel !== 'none') ui.closePanel();
          else ui.openPanel('pause');
          return;
        }
        case 'inventory':
        case 'map':
        case 'missions': {
          event.preventDefault(); // Tab must never move focus out of the canvas
          const ui = useUiStore.getState();
          if (ui.screen !== 'game') return;
          if (ui.panel !== 'none') return;
          ui.openPanel(action === 'inventory' ? 'inventory' : action === 'map' ? 'map' : 'missions');
          return;
        }
        case 'devOverlay': {
          event.preventDefault();
          useUiStore.getState().setDevOverlay(!useUiStore.getState().devOverlay);
          return;
        }
        case 'jump': {
          event.preventDefault();
          queueJump();
          return;
        }
        case 'sprint': {
          if (inputConfig.sprintToggle) setSprint(!inputState.sprint);
          else setSprint(true);
          return;
        }
        case 'interact': {
          event.preventDefault();
          requestWorldInteract();
          return;
        }
        case 'attack': {
          event.preventDefault();
          queueCombatAction('light');
          return;
        }
        case 'heavy': {
          event.preventDefault();
          queueCombatAction('heavy');
          return;
        }
        case 'dodge': {
          event.preventDefault();
          queueCombatAction('dodge');
          return;
        }
        case 'block': {
          event.preventDefault();
          setBlockHeld(inputConfig.blockToggle ? !combatInput.blockHeld : true);
          return;
        }
        case 'moveForward':
        case 'moveBack':
        case 'moveLeft':
        case 'moveRight': {
          event.preventDefault();
          setKey(event.code, true);
          refreshAxes();
          return;
        }
        default:
          return;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const action = actionForCode(event.code);
      if (!action) return;
      if (action === 'sprint') {
        if (!inputConfig.sprintToggle) setSprint(false);
        return;
      }
      if (action === 'block') {
        if (!inputConfig.blockToggle) setBlockHeld(false);
        return;
      }
      setKey(event.code, false);
      refreshAxes();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (useDialogueStore.getState().open) return;
      if (useUiStore.getState().panel !== 'none') return;
      if (event.pointerType === 'touch' && event.clientX < window.innerWidth * 0.4) {
        return; // left zone belongs to the joystick stub
      }
      if (event.pointerType === 'mouse') {
        if (event.button === 2) {
          // RMB hold = block, or toggle when the controls setting says so (§9.1).
          setBlockHeld(inputConfig.blockToggle ? !combatInput.blockHeld : true);
          return;
        }
        if (event.button !== 0) return;
      }
      activePointer = event.pointerId;
      activeButton = event.button;
      inputState.dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      movedPixels = 0;
      downAt = performance.now();
      canvas.setPointerCapture?.(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!inputState.dragging || activePointer !== event.pointerId) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      movedPixels += Math.abs(dx) + Math.abs(dy);
      addLook(dx * LOOK_DEGREES_PER_PIXEL, dy * LOOK_DEGREES_PER_PIXEL);
    };

    const endPointer = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button === 2) {
        if (!inputConfig.blockToggle) setBlockHeld(false);
        return;
      }
      if (activePointer !== event.pointerId) return;
      const held = performance.now() - downAt;
      activePointer = null;
      inputState.dragging = false;

      // Click = light attack, hold = heavy (§9.1). A drag is only a camera move.
      if (movedPixels <= CLICK_MAX_MOVE_PX) {
        if (held >= HEAVY_HOLD_MS) queueCombatAction('heavy');
        else queueCombatAction('light');
      }
      void activeButton;
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      addZoom(event.deltaY * 0.0012);
    };

    const onBlur = () => {
      clearInput();
      const ui = useUiStore.getState();
      if (ui.screen === 'game' && !ui.paused) ui.setPaused(true);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onBlur();
    };

    const onContextMenu = (event: Event) => event.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endPointer);
      window.removeEventListener('pointercancel', endPointer);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInput();
    };
  }, [gl]);

  // Touch controls write through window events so the UI never imports game input.
  useEffect(() => {
    const onJoystick = (event: Event) => {
      const detail = (event as CustomEvent<{ x: number; z: number }>).detail;
      setJoystick(detail.x, detail.z);
    };
    const onJump = () => queueJump();
    const onAttack = () => queueCombatAction('light');
    const onDodge = () => queueCombatAction('dodge');
    const onPause = () => {
      const ui = useUiStore.getState();
      if (ui.screen !== 'game') return;
      if (ui.panel !== 'none') ui.closePanel();
      else ui.openPanel('pause');
    };
    const onInteract = () => {
      requestWorldInteract();
    };
    const onBlockStart = () => setBlockHeld(true);
    const onBlockEnd = () => setBlockHeld(false);
    window.addEventListener('bv-joystick-move', onJoystick);
    window.addEventListener('bv-jump', onJump);
    window.addEventListener('bv-attack', onAttack);
    window.addEventListener('bv-dodge', onDodge);
    window.addEventListener('bv-pause', onPause);
    window.addEventListener('bv-interact', onInteract);
    window.addEventListener('bv-block-start', onBlockStart);
    window.addEventListener('bv-block-end', onBlockEnd);
    return () => {
      window.removeEventListener('bv-joystick-move', onJoystick);
      window.removeEventListener('bv-jump', onJump);
      window.removeEventListener('bv-attack', onAttack);
      window.removeEventListener('bv-dodge', onDodge);
      window.removeEventListener('bv-pause', onPause);
      window.removeEventListener('bv-interact', onInteract);
      window.removeEventListener('bv-block-start', onBlockStart);
      window.removeEventListener('bv-block-end', onBlockEnd);
    };
  }, []);

  return null;
}
