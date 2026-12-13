import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from 'three';

import { useUiStore } from '../store/useUiStore';
import { resolveQuality, resolvedShadows, useSettingsStore } from '../store/useSettingsStore';
import { GameScene } from './GameScene';

interface Props {
  zoneId: string;
}

export function GameCanvas({ zoneId }: Props) {
  const paused = useUiStore((state) => state.paused);
  const renderScale = useSettingsStore((state) => state.renderScale);
  const quality = useSettingsStore((state) => resolveQuality(state));
  const shadows = useSettingsStore((state) => resolvedShadows(state) !== 'off');
  const antialias = useSettingsStore((state) => state.antialias);

  const deviceDpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const dpr = Math.max(0.5, Math.min(deviceDpr, 2) * renderScale);

  return (
    <Canvas
      // Pause = no logic, and R3F drops to on-demand frames (§8.4 / §15.3).
      frameloop={paused ? 'demand' : 'always'}
      dpr={dpr}
      shadows={shadows}
      gl={{
        antialias: antialias && quality !== 'low',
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
