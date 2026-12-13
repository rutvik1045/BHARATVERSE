// §8.2 — slow 3D backdrop for the main menu: Aarav's silhouette at the river gate
// at dusk, fixed camera with a 0.6 m drift on a 40 s loop. Reuses the shipped zone
// geometry so the menu cannot drift from the world.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { Vector3 } from 'three';

import { zoneById } from '../utils/contentSchema';
import { loadBundle } from '../game/assets/assetLoader';
import { useSettingsStore } from '../store/useSettingsStore';
import { ZoneView } from '../game/world/ZoneView';

function DuskCamera() {
  const camera = useThree((state) => state.camera);
  const target = useMemo(() => new Vector3(0, 3.1, 22.5), []);

  useFrame((state) => {
    const t = (state.clock.elapsedTime / 40) * Math.PI * 2;
    camera.position.set(10.5 + Math.sin(t) * 0.6, 4.4, 5.2 + Math.cos(t) * 0.6);
    camera.lookAt(target);
  });

  return null;
}

function Figure() {
  return (
    <group position={[1.4, 0, 16.5]} rotation={[0, Math.PI * 0.92, 0]}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <capsuleGeometry args={[0.26, 0.62, 6, 12]} />
        <meshStandardMaterial color="#1b4e57" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.12, 0]} castShadow>
        <capsuleGeometry args={[0.3, 0.5, 6, 12]} />
        <meshStandardMaterial color="#ede3cf" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.48, -0.02]} castShadow>
        <sphereGeometry args={[0.17, 14, 12]} />
        <meshStandardMaterial color="#b98a62" roughness={0.9} />
      </mesh>
      <mesh position={[0.34, 1.1, 0.06]} rotation={[0, 0, -0.25]} castShadow>
        <boxGeometry args={[0.1, 0.9, 0.16]} />
        <meshStandardMaterial color="#c9a24b" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[-0.2, 0.95, -0.18]} rotation={[0.3, 0.4, 0.2]} castShadow>
        <boxGeometry args={[0.5, 0.9, 0.06]} />
        <meshStandardMaterial color="#c4553b" roughness={0.9} />
      </mesh>
    </group>
  );
}

export function MenuBackdrop() {
  const shadows = useSettingsStore((state) => state.shadows);
  const renderScale = useSettingsStore((state) => state.renderScale);
  const zone = useMemo(() => zoneById('Z1_GATE'), []);
  const mobile = typeof window !== 'undefined' && window.innerWidth < 900;
  // The menu is the first screen, so it warms the core palette itself; the zone
  // materials remount once the maps exist instead of loading a flat-colour gate.
  const [assetsReady, setAssetsReady] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void loadBundle('bundle_core', undefined, 8)
      .then(() => {
        if (!cancelled) setAssetsReady((value) => value + 1);
      })
      .catch(() => {
        // Flat palette materials are a valid fallback; never block the menu.
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const dpr = Math.max(0.5, Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio, 2) * (mobile ? 0.8 : 0.9) * renderScale);

  return (
    <div className="menu__backdrop" aria-hidden="true">
      <Canvas
        dpr={dpr}
        shadows={shadows !== 'off'}
        gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
        camera={{ fov: 54, near: 0.2, far: 120, position: [10.5, 4.4, 5.2] }}
      >
        <color attach="background" args={['#1b1720']} />
        <fog attach="fog" args={['#3b2c33', 16, 78]} />
        <hemisphereLight args={['#9b7a72', '#241c17', 0.6]} />
        <ambientLight intensity={0.28} />
        <directionalLight
          color="#e8a273"
          intensity={1.15}
          position={[-16, 11, 20]}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-40}
          shadow-camera-right={40}
          shadow-camera-top={40}
          shadow-camera-bottom={-40}
        />
        <pointLight color="#7b6bd6" intensity={2.2} distance={12} position={[0, 3.4, 26]} />
        <ZoneView key={assetsReady} zone={zone} />
        <Figure />
        <DuskCamera />
      </Canvas>
    </div>
  );
}
