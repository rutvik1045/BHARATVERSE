import { useFrame } from '@react-three/fiber';

import { recordFrame } from './debug/stats';

export function StatsProbe(): null {
  useFrame((state, dt) => {
    const info = state.gl.info;
    recordFrame(dt, {
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
    });
  });

  return null;
}
