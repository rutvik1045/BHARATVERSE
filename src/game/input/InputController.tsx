// GDD §9 — one place that owns every DOM listener. Input is written into the
// mutable state module, never into React state.
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

import { useSettingsStore } from '../../store/useSettingsStore';
import { useUiStore } from '../../store/useUiStore';
import { actionForCode } from './inputMap';
import { getContent } from '../../utils/contentSchema';
import {
  addLook,
  addZoom,
  clearInput,
  dropTransient,
  inputConfig,
  inputState,
  queueJump,
  setJoystick,
  setKey,
  setKeyboardAxes,
  setSprint,
  isKeyDown,
} from './inputState';

const MOVE_KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};

function refreshAxes(): void {
  setKeyboardAxes(
    MOVE_KEYS.forward.some(isKeyDown),
    MOVE_KEYS.back.some(isKeyDown),
    MOVE_KEYS.left.some(isKeyDown),
    MOVE_KEYS.right.some(isKeyDown),
  );
}

const LOOK_DEGREES_PER_PIXEL = 0.16;

export function InputController(): null {
  const gl = useThree((state) => state.gl);
  const sprintToggle = useSettingsStore((s) => s.sprintToggle);
  const sensitivity = useSettingsStore((s) => s.sensitivity);
  const invertY = useSettingsStore((s) => s.invertY);

  useEffect(() => {
    inputConfig.sprintToggle = sprintToggle;
    inputConfig.sensitivity = sensitivity;
    inputConfig.invertY = invertY;
    inputConfig.deadzone = getContent().tuning.input.deadzone;
  }, [sprintToggle, sensitivity, invertY]);

  // A pause must not queue a jump or a camera whip for the moment it resumes.
  useEffect(
    () =>
      useUiStore.subscribe((state) => {
        if (state.paused) dropTransient();
      }),
    [],
  );

  useEffect(() => {
    const canvas = gl.domElement;
    let lastX = 0;
    let lastY = 0;
    let activePointer: number | null = null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        if (event.code === 'Space') event.preventDefault();
        return;
      }
      const action = actionForCode(event.code);
      if (!action) return;

      if (action === 'pause') {
        event.preventDefault();
        const ui = useUiStore.getState();
        if (ui.screen === 'game') ui.setPaused(!ui.paused);
        return;
      }
      if (action === 'devOverlay') {
        event.preventDefault();
        useUiStore.getState().setDevOverlay(!useUiStore.getState().devOverlay);
        return;
      }
      if (action === 'jump') {
        event.preventDefault();
        queueJump();
        return;
      }
      if (action === 'sprint') {
        if (inputConfig.sprintToggle) setSprint(!inputState.sprint);
        else setSprint(true);
        return;
      }
      if (
        action === 'moveForward' ||
        action === 'moveBack' ||
        action === 'moveLeft' ||
        action === 'moveRight'
      ) {
        event.preventDefault();
        setKey(event.code, true);
        refreshAxes();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const action = actionForCode(event.code);
      if (!action) return;
      if (action === 'sprint') {
        if (!inputConfig.sprintToggle) setSprint(false);
        return;
      }
      setKey(event.code, false);
      refreshAxes();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' && event.clientX < window.innerWidth * 0.4) {
        return; // left zone belongs to the joystick stub
      }
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      activePointer = event.pointerId;
      inputState.dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture?.(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!inputState.dragging || activePointer !== event.pointerId) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      addLook(dx * LOOK_DEGREES_PER_PIXEL, dy * LOOK_DEGREES_PER_PIXEL);
    };

    const endPointer = (event: PointerEvent) => {
      if (activePointer !== event.pointerId) return;
      activePointer = null;
      inputState.dragging = false;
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
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', endPointer);
      canvas.removeEventListener('pointercancel', endPointer);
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
    const onPause = () => {
      const ui = useUiStore.getState();
      if (ui.screen === 'game') ui.setPaused(!ui.paused);
    };
    window.addEventListener('bv-joystick-move', onJoystick);
    window.addEventListener('bv-jump', onJump);
    window.addEventListener('bv-pause', onPause);
    return () => {
      window.removeEventListener('bv-joystick-move', onJoystick);
      window.removeEventListener('bv-jump', onJump);
      window.removeEventListener('bv-pause', onPause);
    };
  }, []);

  return null;
}
