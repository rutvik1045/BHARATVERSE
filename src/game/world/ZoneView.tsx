// Renders a zone blockout from data. Colliders are registered by GameScene from
// the same prop list, so render geometry and physics can never drift.
import { useEffect, useMemo } from 'react';
import { BoxGeometry } from 'three';

import type { Zone } from '../../utils/contentSchema';
import { createMaterials, disposeMaterials } from '../assets/materials';
import { useSettingsStore, resolvedShadows } from '../../store/useSettingsStore';

interface Props {
  zone: Zone;
}

export function ZoneView({ zone }: Props) {
  const shadows = useSettingsStore((state) => resolvedShadows(state));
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
      {zone.props.map((prop) => (
        <mesh
          key={prop.id}
          geometry={box}
          material={materials[prop.material]}
          position={prop.pos}
          scale={prop.size}
          rotation={[
            (prop.rotX * Math.PI) / 180,
            (prop.rotY * Math.PI) / 180,
            0,
          ]}
          rotation-order="YXZ"
          castShadow={shadows !== 'off' && prop.material !== 'water'}
          receiveShadow={shadows !== 'off'}
        />
      ))}
      {zone.props
        .filter((prop) => prop.material === 'aether')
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
