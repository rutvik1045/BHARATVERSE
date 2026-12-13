// Renders a zone blockout from data. Colliders are registered by GameScene from
// the same prop list, so render geometry and physics can never drift. Props are
// instanced per material (§15.1: draw calls scale with materials, not props).
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, InstancedMesh } from 'three';

import type { Zone } from '../../utils/contentSchema';
import { createMaterials, disposeMaterials, type MaterialLibrary } from '../assets/materials';
import { useSettingsStore } from '../../store/useSettingsStore';
import { profileFor, tierFromSettings } from '../perf/quality';
import { groupPropsByMaterial, matrixFor } from './instancing';

interface Props {
  zone: Zone;
}

/**
 * §10.7 / §9.4 — the Aether glow breath. One material instance is modulated, so
 * the "pass" costs nothing per frame. Reduced motion and Post FX off both stop it.
 */
function AetherPulse({ materials, enabled }: { materials: MaterialLibrary; enabled: boolean }) {
  useFrame((state) => {
    if (!enabled) {
      materials.aether.emissiveIntensity = 1.15;
      return;
    }
    const t = state.clock.elapsedTime;
    materials.aether.emissiveIntensity = 1.05 + Math.sin(t * 0.9) * 0.22;
  });
  return null;
}

interface GroupProps {
  zone: Zone;
  materials: MaterialLibrary;
  box: BoxGeometry;
  castingShadows: boolean;
}

function InstancedProps({ zone, materials, box, castingShadows }: GroupProps) {
  const groups = useMemo(() => groupPropsByMaterial(zone), [zone]);

  const meshes = useMemo(
    () =>
      groups.map((group) => {
        const mesh = new InstancedMesh(box, materials[group.material], group.props.length);
        mesh.name = `instance_${group.material}`;
        mesh.castShadow = castingShadows && group.material !== 'water';
        mesh.receiveShadow = castingShadows;
        mesh.frustumCulled = false; // one draw covers the zone; culling is per-zone
        group.props.forEach((transform, index) => mesh.setMatrixAt(index, matrixFor(transform)));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere?.();
        return mesh;
      }),
    [groups, materials, box, castingShadows],
  );

  useEffect(() => () => meshes.forEach((mesh) => mesh.dispose()), [meshes]);

  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.name} object={mesh} />
      ))}
    </>
  );
}

export function ZoneView({ zone }: Props) {
  const shadowsSetting = useSettingsStore((state) => state.shadows);
  const tier = useSettingsStore(tierFromSettings);
  const profile = profileFor(tier);
  const shadows = shadowsSetting !== 'off' && profile.shadows !== 'off' ? shadowsSetting : 'off';
  const postFx = useSettingsStore((state) => state.postFx);
  const reducedMotion = useSettingsStore((state) => state.reducedMotion);
  const materials = useMemo(() => createMaterials(), []);
  const box = useMemo(() => new BoxGeometry(1, 1, 1), []);

  useEffect(
    () => () => {
      disposeMaterials(materials);
      box.dispose();
    },
    [materials, box],
  );

  return (
    <group name={`zone_${zone.id}`}>
      <AetherPulse materials={materials} enabled={postFx && !reducedMotion} />
      <InstancedProps
        zone={zone}
        materials={materials}
        box={box}
        castingShadows={shadows !== 'off'}
      />
      {zone.props
        .filter((prop) => prop.material === 'aether')
        .slice(0, profile.maxPointLights)
        .map((prop) => (
          <pointLight
            key={`${prop.id}_glow`}
            position={[prop.pos[0], prop.pos[1] + 1.2, prop.pos[2]]}
            color="#7B6BD6"
            intensity={shadows === 'off' ? 0 : 2.2}
            distance={9}
            decay={2}
          />
        ))}
    </group>
  );
}
