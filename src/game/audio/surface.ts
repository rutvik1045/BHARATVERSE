// Footstep surface lookup (§11.2: stone, dirt, sand, wood). The slice has no sand
// material, so the four variants collapse honestly to stone / dirt / wood / water.
import type { Zone } from '../../utils/contentSchema';
import type { SurfaceTag } from './audioPlan';

const MATERIAL_SURFACE: Record<string, SurfaceTag> = {
  sandstoneLight: 'stone',
  sandstoneMid: 'stone',
  ashBrown: 'stone',
  terracotta: 'stone',
  brass: 'stone',
  teal: 'wood',
  olive: 'dirt',
  aether: 'stone',
  water: 'water',
};

/**
 * Topmost prop under the feet, or stone when nothing is beneath (the blockout
 * floors are sandstone). Rotated props are treated as their axis-aligned box,
 * which is within a few centimetres for the kit's 0/90° rotations.
 */
export function surfaceAt(zone: Zone, x: number, z: number, feetY: number): SurfaceTag {
  let bestY = -Infinity;
  let surface: SurfaceTag = 'stone';
  for (const prop of zone.props) {
    const halfX = prop.size[0] / 2;
    const halfZ = prop.size[2] / 2;
    if (Math.abs(x - prop.pos[0]) > halfX || Math.abs(z - prop.pos[2]) > halfZ) continue;
    const top = prop.pos[1] + prop.size[1] / 2;
    if (top > feetY + 0.35) continue;
    if (top > bestY) {
      bestY = top;
      surface = MATERIAL_SURFACE[prop.material] ?? 'stone';
    }
  }
  return surface;
}
