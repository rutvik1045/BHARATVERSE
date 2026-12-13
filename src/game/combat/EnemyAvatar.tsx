// PLACEHOLDER enemy presence (Phase 3/6 replace with rigged meshes + animation).
// Readability contract (§7.3): readable silhouette, ash smear, telegraph marker
// that appears for the entire windup.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, MathUtils, type MeshStandardMaterial } from 'three';

import type { EnemyActor } from './combatDirector';

interface Props {
  enemy: EnemyActor;
}

const TELEGRAPH_COLOR = '#E8A24C';

export function EnemyAvatar({ enemy }: Props) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const telegraph = useRef<Group>(null);
  const flashMaterial = useRef<MeshStandardMaterial>(null);
  const archetype = enemy.brain.archetype;

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const alive = enemy.brain.alive;
    if (root.current) {
      root.current.visible = alive;
      root.current.position.copy(enemy.position);
    }
    if (body.current && alive) {
      const state = enemy.brain.state;
      const bobSpeed = state === 'chase' ? 9 : 2;
      body.current.position.y = Math.sin(performance.now() * 0.001 * bobSpeed) * 0.02;
      const lean = state === 'chase' ? 0.12 : state === 'retreat' ? -0.1 : 0;
      body.current.rotation.x = MathUtils.lerp(body.current.rotation.x, lean, dt * 8);
      root.current!.rotation.y = enemy.facing;
    }
    if (telegraph.current) {
      const winding = alive && enemy.brain.state === 'windup';
      telegraph.current.visible = winding;
      if (winding) {
        const scale = 0.6 + Math.min(1, enemy.brain.frame / archetype.windup) * 0.7;
        telegraph.current.scale.setScalar(scale);
      }
    }
    if (flashMaterial.current) {
      flashMaterial.current.emissiveIntensity = enemy.flash > 0 ? 0.85 : 0;
    }
  });

  return (
    <group ref={root}>
      <group ref={body}>
        {/* legs */}
        <mesh position={[0.13, 0.35, 0]} castShadow>
          <boxGeometry args={[0.16, 0.7, 0.2]} />
          <meshStandardMaterial color="#2B2320" roughness={0.95} />
        </mesh>
        <mesh position={[-0.13, 0.35, 0]} castShadow>
          <boxGeometry args={[0.16, 0.7, 0.2]} />
          <meshStandardMaterial color="#2B2320" roughness={0.95} />
        </mesh>

        {/* ragged torso — the flash surface */}
        <mesh position={[0, 1.1, 0]} castShadow>
          <capsuleGeometry args={[0.24, 0.42, 6, 12]} />
          <meshStandardMaterial
            ref={flashMaterial}
            color={archetype.bodyColor}
            emissive="#C4553B"
            emissiveIntensity={0}
            roughness={0.9}
          />
        </mesh>

        {/* hood */}
        <mesh position={[0, 1.52, 0]} castShadow>
          <coneGeometry args={[0.24, 0.36, 10]} />
          <meshStandardMaterial color={archetype.hoodColor} roughness={1} />
        </mesh>

        {/* ash smear across the face (front = -Z) */}
        <mesh position={[0, 1.5, -0.17]}>
          <boxGeometry args={[0.26, 0.05, 0.03]} />
          <meshStandardMaterial color="#C9C1B4" roughness={1} />
        </mesh>

        {/* hooked blade */}
        <mesh position={[0.3, 0.95, 0]} rotation={[0.15, 0, -0.35]} castShadow>
          <boxGeometry args={[0.05, 0.6, 0.1]} />
          <meshStandardMaterial color="#6E6558" roughness={0.6} metalness={0.4} />
        </mesh>

        {/* telegraph marker */}
        <group ref={telegraph} position={[0, 2.05, 0]} visible={false}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.22, 0.03, 6, 16]} />
            <meshBasicMaterial color={TELEGRAPH_COLOR} transparent opacity={0.95} depthWrite={false} />
          </mesh>
          <mesh position={[0, -0.28, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.1, 0.2, 8]} />
            <meshBasicMaterial color={TELEGRAPH_COLOR} depthWrite={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
