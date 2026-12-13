// Rapier wrapper. RAPIER.init() runs once when the game screen mounts (physics/ready.ts),
// so everything here is synchronous and allocation-light.
import RAPIER from '@dimforge/rapier3d-compat';
import { Euler, Quaternion, Vector3 } from 'three';

const _euler = new Euler();
const _quat = new Quaternion();

export interface RayHit {
  toi: number;
  colliderHandle: number;
}

export class PhysicsWorld {
  readonly rapier: RAPIER.World;
  private readonly staticBodies: RAPIER.RigidBody[] = [];

  constructor(gravity = -18) {
    this.rapier = new RAPIER.World({ x: 0, y: gravity, z: 0 });
    this.rapier.timestep = 1 / 30;
  }

  addStaticBox(
    pos: [number, number, number],
    size: [number, number, number],
    rotX = 0,
    rotY = 0,
  ): RAPIER.Collider {
    _euler.set((rotX * Math.PI) / 180, (rotY * Math.PI) / 180, 0, 'YXZ');
    _quat.setFromEuler(_euler);

    const bodyDesc = RAPIER.RigidBodyDesc.fixed()
      .setTranslation(pos[0], pos[1], pos[2])
      .setRotation({ x: _quat.x, y: _quat.y, z: _quat.z, w: _quat.w });
    const body = this.rapier.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2)
      .setFriction(0.9)
      .setRestitution(0);
    const collider = this.rapier.createCollider(colliderDesc, body);
    this.staticBodies.push(body);
    return collider;
  }

  castRay(origin: Vector3, dir: Vector3, maxToi: number, exclude?: RAPIER.Collider): RayHit | null {
    const ray = new RAPIER.Ray(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: dir.x, y: dir.y, z: dir.z },
    );
    const hit = this.rapier.castRay(ray, maxToi, true, undefined, undefined, exclude);
    if (!hit) return null;
    return { toi: hit.timeOfImpact, colliderHandle: hit.collider.handle };
  }

  /** Build the query BVH once after static colliders are registered. */
  prewarm(): void {
    this.rapier.step();
  }

  step(dt: number): void {
    this.rapier.timestep = dt;
    this.rapier.step();
  }

  dispose(): void {
    for (const body of this.staticBodies) this.rapier.removeRigidBody(body);
    this.staticBodies.length = 0;
    this.rapier.free();
  }
}
