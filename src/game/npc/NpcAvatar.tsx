// PLACEHOLDER NPC presence (Phase 3 replaces with rigged meshes). Robed
// silhouette + palette so the cast is distinguishable; breathing and a bark
// marker are procedural, not skeletal.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, MathUtils } from 'three';

import { useNpcStore } from '../../store/useNpcStore';
import type { NpcActor } from './npcDirector';

interface Props {
  npc: NpcActor;
}

const BARK_MARKER_MS = 4000;

export function NpcAvatar({ npc }: Props) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const marker = useRef<Group>(null);
  const clock = useRef(Math.random() * 10);
  const palette = npc.def.palette;

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    clock.current += dt;

    if (root.current) {
      root.current.position.copy(npc.position);
      root.current.rotation.y = npc.facing;
    }
    if (body.current) {
      // Breathing + a small walking bob when the brain is moving.
      const bob = npc.brain.move ? Math.abs(Math.sin(clock.current * 6)) * 0.03 : 0;
      body.current.position.y = MathUtils.lerp(
        body.current.position.y,
        bob + Math.sin(clock.current * 1.6) * 0.008,
        dt * 10,
      );
      body.current.rotation.z = Math.sin(clock.current * 1.1) * 0.01;
    }
    if (marker.current) {
      const recent = useNpcStore
        .getState()
        .barks.some((bark) => bark.npcId === npc.def.id && performance.now() - bark.at < BARK_MARKER_MS);
      marker.current.visible = recent;
      if (recent) {
        marker.current.position.y = 2.1 + Math.sin(clock.current * 4) * 0.04;
        marker.current.rotation.y = clock.current * 1.5;
      }
    }
  });

  return (
    <group ref={root} name={`npc_${npc.def.id}`}>
      <group ref={body}>
        {/* robe */}
        <mesh position={[0, 0.72, 0]} castShadow>
          <coneGeometry args={[0.32, 1.44, 10, 1, true]} />
          <meshStandardMaterial color={palette.robe} roughness={0.92} side={2} />
        </mesh>
        {/* shoulders / sash */}
        <mesh position={[0, 1.32, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.26, 0.22, 10]} />
          <meshStandardMaterial color={palette.trim} roughness={0.8} />
        </mesh>
        {/* head */}
        <mesh position={[0, 1.52, 0]} castShadow>
          <sphereGeometry args={[0.145, 16, 12]} />
          <meshStandardMaterial color={palette.skin} roughness={0.9} />
        </mesh>
        {/* hood / hair band */}
        <mesh position={[0, 1.6, 0.02]} castShadow>
          <sphereGeometry args={[0.155, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color={palette.trim} roughness={1} />
        </mesh>
        {/* face marker (front = −Z) */}
        <mesh position={[0, 1.53, -0.135]}>
          <boxGeometry args={[0.13, 0.035, 0.02]} />
          <meshStandardMaterial color="#2B2320" roughness={0.9} />
        </mesh>
      </group>

      {/* bark marker */}
      <group ref={marker} position={[0, 2.1, 0]} visible={false}>
        <mesh>
          <sphereGeometry args={[0.08, 10, 8]} />
          <meshBasicMaterial color="#C9A24B" />
        </mesh>
        <mesh position={[0, -0.16, 0]}>
          <coneGeometry args={[0.05, 0.12, 8]} />
          <meshBasicMaterial color="#C9A24B" />
        </mesh>
      </group>
    </group>
  );
}
