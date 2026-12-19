import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from 'three';

import { useUiStore } from '../store/useUiStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { profileFor, tierFromSettings } from './perf/quality';
import { backingScale, currentDeviceProfile } from './perf/device';
import { ensurePhysicsReady } from './physics/ready';
import { GameScene } from './GameScene';

interface Props {
  zoneId: string;
}

type PhysicsState = 'pending' | 'ready' | 'failed';

export function GameCanvas({ zoneId }: Props) {
  // §15.1 — wait for the wasm before building the world; GameScene constructs
  // colliders synchronously on its first render.
  const [physics, setPhysics] = useState<PhysicsState>('pending');
  useEffect(() => {
    let alive = true;
    ensurePhysicsReady().then(
      () => {
        if (alive) setPhysics('ready');
      },
      (error: unknown) => {
        console.error('Physics engine failed to initialise', error);
        if (alive) setPhysics('failed');
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  if (physics === 'failed') {
    return (
      <div className="scene-loading" role="alert">
        <p className="eyebrow">Physics engine</p>
        <p>Could not start the simulator. Reload to try again.</p>
      </div>
    );
  }
  if (physics === 'pending') {
    return (
      <div className="scene-loading" role="status">
        <p className="eyebrow">Preparing scene</p>
        <p>Starting the physics engine…</p>
      </div>
    );
  }

  const paused = useUiStore((state) => state.paused);
  const renderScale = useSettingsStore((state) => state.renderScale);
  const tier = useSettingsStore(tierFromSettings);
  const profile = profileFor(tier);
  // Presets own shadows and AA (§15.1); the individual settings still win when
  // the player overrides them on the Display tab.
  const shadows =
    useSettingsStore((state) => state.shadows) !== 'off' && profile.shadows !== 'off';
  const antialias = useSettingsStore((state) => state.antialias) && profile.antialias;

  // §15.1 — DPR is capped per device (1.5 handheld / 2 desktop) before the
  // player's render scale is applied, so a 3× phone does not render at 3×.
  const deviceDpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const dpr = backingScale(deviceDpr, renderScale, currentDeviceProfile().dprCap);

  return (
    <Canvas
      // Pause = no logic, and R3F drops to on-demand frames (§8.4 / §15.3).
      frameloop={paused ? 'demand' : 'always'}
      dpr={dpr}
      shadows={shadows}
      gl={{
        antialias,
        powerPreference: 'high-performance',
        alpha: false,
        stencil: false,
      }}
      camera={{ fov: 62, near: 0.12, far: 260, position: [0, 3.2, 10] }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = SRGBColorSpace;
        gl.toneMapping = ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.shadowMap.type = PCFSoftShadowMap;
      }}
    >
      <GameScene zoneId={zoneId} />
    </Canvas>
  );
}
