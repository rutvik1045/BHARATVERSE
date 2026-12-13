// PLACEHOLDER character presence (Phase 3 replaces this with the rigged Aarav
// mesh + 17-clip set). Silhouette rule from §5.1: sand + teal, one fluttering
// wrap-end, readable at distance. Motion is procedural, not skeletal.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, MathUtils } from 'three';

import { playerRuntime } from '../runtime';

const TEAL = '#1B4E57';
const SAND = '#EDE3CF';
const TERRACOTTA = '#C4553B';
const BRASS = '#C9A24B';
const ASH = '#2B2320';

export function PlayerAvatar() {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const wrap = useRef<Group>(null);
  const phase = useRef(0);

  const materials = useMemo(
    () =>
      ({
        teal: { color: TEAL, roughness: 0.72 },
        sand: { color: SAND, roughness: 0.9 },
        terracotta: { color: TERRACOTTA, roughness: 0.85 },
        brass: { color: BRASS, roughness: 0.4, metalness: 0.6 },
        ash: { color: ASH, roughness: 0.95 },
      }) as const,
    [],
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const state = playerRuntime.state;
    const speedFactor = MathUtils.clamp(playerRuntime.speed / 7.2, 0, 1);
    phase.current += dt * (2.4 + speedFactor * 7.5);

    if (root.current) {
      root.current.position.copy(playerRuntime.position);
      root.current.rotation.y = playerRuntime.yaw;
    }
    if (body.current) {
      const lean = speedFactor * 0.11;
      body.current.rotation.x = MathUtils.lerp(body.current.rotation.x, lean, dt * 8);
      const bob =
        state === 'idle'
          ? Math.sin(phase.current * 0.9) * 0.006
          : Math.abs(Math.sin(phase.current)) * 0.035 * speedFactor;
      body.current.position.y = bob;
    }

    const airborne = state === 'jump' || state === 'fall';
    const swing = airborne ? 0.35 : Math.sin(phase.current) * 0.62 * (0.25 + speedFactor);
    if (legL.current) legL.current.rotation.x = airborne ? -0.5 : swing;
    if (legR.current) legR.current.rotation.x = airborne ? 0.35 : -swing;

    if (wrap.current) {
      const flutter = Math.sin(phase.current * 1.7) * (0.12 + speedFactor * 0.35);
      wrap.current.rotation.z = flutter;
      wrap.current.rotation.x = -speedFactor * 0.25;
    }
  });

  return (
    <group ref={root} name="player_placeholder">
      <group ref={body}>
        {/* legs */}
        <group ref={legL} position={[0.12, 0.66, 0]}>
          <mesh position={[0, -0.33, 0]} castShadow>
            <boxGeometry args={[0.17, 0.66, 0.2]} />
            <meshStandardMaterial {...materials.ash} />
          </mesh>
        </group>
        <group ref={legR} position={[-0.12, 0.66, 0]}>
          <mesh position={[0, -0.33, 0]} castShadow>
            <boxGeometry args={[0.17, 0.66, 0.2]} />
            <meshStandardMaterial {...materials.ash} />
          </mesh>
        </group>

        {/* torso */}
        <mesh position={[0, 1.12, 0]} castShadow>
          <capsuleGeometry args={[0.21, 0.44, 6, 14]} />
          <meshStandardMaterial {...materials.teal} />
        </mesh>
        {/* sand wrap layers */}
        <mesh position={[0, 0.98, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.27, 0.3, 14]} />
          <meshStandardMaterial {...materials.sand} />
        </mesh>
        <mesh position={[0, 1.29, 0]} castShadow>
          <boxGeometry args={[0.46, 0.12, 0.34]} />
          <meshStandardMaterial {...materials.terracotta} />
        </mesh>
        {/* head + face marker (front = -Z) */}
        <mesh position={[0, 1.52, 0]} castShadow>
          <sphereGeometry args={[0.155, 18, 14]} />
          <meshStandardMaterial {...materials.sand} />
        </mesh>
        <mesh position={[0, 1.53, -0.145]}>
          <boxGeometry args={[0.16, 0.05, 0.03]} />
          <meshStandardMaterial color="#2B2320" roughness={0.9} />
        </mesh>
        {/* shoulder wrap + hanging wrap-end */}
        <mesh position={[0, 1.34, 0.02]} castShadow>
          <boxGeometry args={[0.5, 0.09, 0.26]} />
          <meshStandardMaterial {...materials.teal} />
        </mesh>
        <group ref={wrap} position={[0.26, 1.28, 0.06]}>
          <mesh position={[0, -0.32, 0]} castShadow>
            <boxGeometry args={[0.1, 0.66, 0.05]} />
            <meshStandardMaterial {...materials.teal} />
          </mesh>
        </group>
        {/* belt + sword */}
        <mesh position={[0, 0.86, 0]} castShadow>
          <cylinderGeometry args={[0.235, 0.235, 0.09, 14]} />
          <meshStandardMaterial {...materials.brass} />
        </mesh>
        <mesh position={[0.29, 0.98, 0.04]} rotation={[0.1, 0, -0.22]} castShadow>
          <boxGeometry args={[0.055, 0.86, 0.09]} />
          <meshStandardMaterial {...materials.brass} />
        </mesh>
        <mesh position={[0.27, 1.4, 0.04]} rotation={[0.1, 0, -0.22]} castShadow>
          <boxGeometry args={[0.07, 0.22, 0.11]} />
          <meshStandardMaterial {...materials.ash} />
        </mesh>
      </group>
    </group>
  );
}
