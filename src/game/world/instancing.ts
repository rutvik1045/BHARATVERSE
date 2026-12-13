// §15.1 — draw calls per zone stay bounded by *materials*, not by props. Every
// static prop is one instance of a unit box in a per-material InstancedMesh, so a
// 27-prop zone costs 6–8 draw calls instead of 27. Pure data shapes the renderer
// consumes; the maths is unit-tested.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

import type { MaterialKey, Zone } from '../../utils/contentSchema';

export interface PropTransform {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface InstanceGroup {
  material: MaterialKey;
  props: PropTransform[];
}

const DEG2RAD = Math.PI / 180;

/** Group static props by material, preserving zone order for determinism. */
export function groupPropsByMaterial(zone: Pick<Zone, 'props'>): InstanceGroup[] {
  const groups = new Map<MaterialKey, InstanceGroup>();
  for (const prop of zone.props) {
    const group = groups.get(prop.material) ?? { material: prop.material, props: [] };
    group.props.push({
      id: prop.id,
      position: [prop.pos[0], prop.pos[1], prop.pos[2]],
      rotation: [prop.rotX * DEG2RAD, prop.rotY * DEG2RAD, 0],
      scale: [prop.size[0], prop.size[1], prop.size[2]],
    });
    groups.set(prop.material, group);
  }
  return [...groups.values()];
}

const position = new Vector3();
const quaternion = new Quaternion();
const euler = new Euler();
const scale = new Vector3();

/** Compose the instance matrix (position → YXZ rotation → scale). */
export function matrixFor(transform: PropTransform): Matrix4 {
  position.set(...transform.position);
  euler.set(...transform.rotation, 'YXZ');
  quaternion.setFromEuler(euler);
  scale.set(...transform.scale);
  return new Matrix4().compose(position, quaternion, scale);
}

export interface InstanceBudget {
  drawCalls: number;
  triangles: number;
  materials: number;
  props: number;
}

/** Box is 12 triangles; one instanced draw per material (§15.1 budget input). */
export function instanceBudget(zone: Pick<Zone, 'props'>): InstanceBudget {
  const groups = groupPropsByMaterial(zone);
  return {
    drawCalls: groups.length,
    triangles: zone.props.length * 12,
    materials: groups.length,
    props: zone.props.length,
  };
}
