// GDD §13.5 — third-person orbit follow with spring damping and a wall probe.
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';

import { useSettingsStore } from '../../store/useSettingsStore';
import { useUiStore } from '../../store/useUiStore';
import { getContent } from '../../utils/contentSchema';
import { consumeLook, consumeZoom } from '../input/inputState';
import type { PlayerController } from '../player/playerController';
import type { PhysicsWorld } from '../physics/world';
import { cameraRuntime, playerRuntime } from '../runtime';
import {
  cameraOffset,
  clampPitch,
  dampFactor,
  resolveCameraDistance,
  sprintFov,
  zoomClamp,
} from './cameraMath';

const DEG2RAD = Math.PI / 180;
const ASSIST_DELAY = { low: 2.5, medium: 1.8, high: 1.1 } as const;

interface Props {
  world: PhysicsWorld;
  player: PlayerController;
}

export function CameraRig({ world, player }: Props): null {
  const camera = useThree((state) => state.camera);
  const tuning = getContent().tuning.camera;

  const pivot = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const offset = useRef(new Vector3());
  const smoothedLook = useRef(new Vector3());
  const initialised = useRef(false);
  const currentFov = useRef(tuning.fovBase);
  const idleSeconds = useRef(0);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    if (useUiStore.getState().paused) return;

    const look = consumeLook();

    // §8.9 Gameplay: camera assist gently re-centres behind the player after the
    // camera has been left alone, never fighting an active drag.
    const assist = useSettingsStore.getState().cameraAssist;
    if (assist === 'off') idleSeconds.current = 0;
    else if (Math.abs(look.x) + Math.abs(look.y) > 0.01) idleSeconds.current = 0;
    else idleSeconds.current += dt;
    if (assist !== 'off' && idleSeconds.current > ASSIST_DELAY[assist] && playerRuntime.speed > 0.6) {
      const target = playerRuntime.yaw;
      let delta = (target - cameraRuntime.yaw) % (Math.PI * 2);
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      cameraRuntime.yaw += delta * Math.min(1, dt * 1.8);
    }

    cameraRuntime.yaw -= look.x * DEG2RAD;
    cameraRuntime.pitch = clampPitch(
      cameraRuntime.pitch + look.y * DEG2RAD,
      tuning.pitchMinDeg,
      tuning.pitchMaxDeg,
    );

    const zoom = consumeZoom();
    cameraRuntime.distance = zoomClamp(
      cameraRuntime.distance - zoom * 8,
      tuning.distanceMin,
      tuning.distanceMax,
    );

    pivot.current.copy(playerRuntime.position);
    pivot.current.y += tuning.heightOffset;

    const offsetVector = cameraOffset(cameraRuntime.yaw, cameraRuntime.pitch, 1);
    offset.current.set(offsetVector.x, offsetVector.y, offsetVector.z).normalize();

    const hit = world.castRay(pivot.current, offset.current, cameraRuntime.distance, player.collider);
    const resolvedDistance = resolveCameraDistance(
      cameraRuntime.distance,
      hit ? hit.toi : null,
      tuning.collisionRadius,
      tuning.distanceMin * 0.35,
    );

    desired.current
      .copy(pivot.current)
      .addScaledVector(offset.current, resolvedDistance);
    desired.current.y = Math.max(
      desired.current.y,
      playerRuntime.position.y + tuning.minFloorClearance,
    );

    const lookTarget = smoothedLook.current.set(
      playerRuntime.position.x,
      playerRuntime.position.y + tuning.lookHeight,
      playerRuntime.position.z,
    );

    if (!initialised.current) {
      camera.position.copy(desired.current);
      smoothedLook.current.copy(lookTarget);
      initialised.current = true;
    } else {
      camera.position.lerp(desired.current, dampFactor(tuning.posStiffness, dt));
      camera.position.y = Math.max(
        camera.position.y,
        playerRuntime.position.y + tuning.minFloorClearance,
      );
    }

    camera.lookAt(smoothedLook.current);

    // Hit shake (§7.3): decays fast, fully disabled by the reduced-motion and
    // screen-shake settings.
    cameraRuntime.shake = Math.max(0, cameraRuntime.shake - dt * 1.8);
    const settings = useSettingsStore.getState();
    if (settings.screenShake && !settings.reducedMotion && cameraRuntime.shake > 0.001) {
      const amplitude = cameraRuntime.shake * 0.4;
      camera.position.x += (Math.random() - 0.5) * amplitude;
      camera.position.y += (Math.random() - 0.5) * amplitude;
      camera.rotation.z += (Math.random() - 0.5) * cameraRuntime.shake * 0.03;
    }

    const targetFov = sprintFov(
      tuning.fovBase,
      tuning.fovSprintBonus,
      playerRuntime.sprintSeconds,
      tuning.fovSprintDelay,
    );
    currentFov.current += (targetFov - currentFov.current) * dampFactor(4, dt);
    const perspective = camera as typeof camera & { fov: number; updateProjectionMatrix: () => void };
    if (Math.abs(perspective.fov - currentFov.current) > 0.02) {
      perspective.fov = currentFov.current;
      perspective.updateProjectionMatrix();
    }
  });

  return null;
}
