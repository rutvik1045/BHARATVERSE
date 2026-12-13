// Pooled hit feedback: sparks (§10.7) + floating damage numbers (§7.3).
// Twelve of each, preallocated; nothing is created during gameplay.
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  Sprite,
  SpriteMaterial,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';

import { FX_CAPS, fxRuntime, type FloatingNumber, type Spark } from './fx';

const SPARK_COUNT = FX_CAPS.sparks;
const NUMBER_COUNT = FX_CAPS.numbers;

interface SparkSlot {
  mesh: Mesh;
  spark: Spark | null;
}

interface NumberSlot {
  sprite: Sprite;
  canvas: HTMLCanvasElement;
  texture: CanvasTexture;
  number: FloatingNumber | null;
}

export function CombatFx() {
  const sparkGroup = useRef<Group>(null);
  const numberGroup = useRef<Group>(null);
  const sparkSlots = useRef<SparkSlot[]>([]);
  const numberSlots = useRef<NumberSlot[]>([]);

  useEffect(() => {
    sparkSlots.current = [];
    numberSlots.current = [];

    if (sparkGroup.current) {
      for (const child of sparkGroup.current.children) {
        sparkSlots.current.push({ mesh: child as Mesh, spark: null });
        child.visible = false;
      }
    }

    if (numberGroup.current) {
      for (const child of numberGroup.current.children) {
        const sprite = child as Sprite;
        const material = sprite.material as SpriteMaterial;
        numberSlots.current.push({
          sprite,
          canvas: material.userData.canvas as HTMLCanvasElement,
          texture: material.map as CanvasTexture,
          number: null,
        });
        sprite.visible = false;
      }
    }
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);

    fxRuntime.activeSparks = sparkSlots.current.filter((slot) => slot.spark !== null).length;
    fxRuntime.activeNumbers = numberSlots.current.filter((slot) => slot.number !== null).length;

    // Spawn queued sparks.
    while (fxRuntime.pendingSparks.length > 0) {
      const slot = sparkSlots.current.find((candidate) => candidate.spark === null);
      if (!slot) break;
      const spark = fxRuntime.pendingSparks.shift()!;
      slot.spark = spark;
      slot.mesh.visible = true;
      slot.mesh.position.set(spark.x, spark.y, spark.z);
      slot.mesh.scale.setScalar(spark.size);
      (slot.mesh.material as MeshBasicMaterial).color.set(spark.color);
      (slot.mesh.material as MeshBasicMaterial).opacity = 1;
    }

    for (const slot of sparkSlots.current) {
      if (!slot.spark) continue;
      slot.spark.life -= dt;
      const t = Math.max(0, slot.spark.life / slot.spark.maxLife);
      slot.mesh.scale.setScalar(slot.spark.size * (1.4 - t * 0.4));
      (slot.mesh.material as MeshBasicMaterial).opacity = t;
      if (slot.spark.life <= 0) {
        slot.spark = null;
        slot.mesh.visible = false;
      }
    }

    // Spawn queued damage numbers.
    while (fxRuntime.pendingNumbers.length > 0) {
      const slot = numberSlots.current.find((candidate) => candidate.number === null);
      if (!slot) break;
      const number = fxRuntime.pendingNumbers.shift()!;
      slot.number = number;
      slot.sprite.visible = true;
      slot.sprite.position.set(number.x, number.y, number.z);
      drawNumber(slot, number.text, number.color);
    }

    for (const slot of numberSlots.current) {
      if (!slot.number) continue;
      slot.number.life -= dt;
      slot.number.y += dt * 1.1;
      slot.sprite.position.y = slot.number.y;
      (slot.sprite.material as SpriteMaterial).opacity = Math.max(
        0,
        slot.number.life / slot.number.maxLife,
      );
      if (slot.number.life <= 0) {
        slot.number = null;
        slot.sprite.visible = false;
      }
    }
  });

  return (
    <>
      <group ref={sparkGroup}>
        {Array.from({ length: SPARK_COUNT }, (_, index) => (
          <mesh key={`spark_${index}`} visible={false}>
            <icosahedronGeometry args={[0.5, 0]} />
            <meshBasicMaterial
              color="#FFD9A0"
              transparent
              opacity={1}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
      <group ref={numberGroup}>
        {Array.from({ length: NUMBER_COUNT }, (_, index) => (
          <sprite key={`num_${index}`} visible={false} scale={[1.4, 0.7, 1]}>
            <spriteMaterial
              transparent
              depthWrite={false}
              depthTest={false}
              onUpdate={(material) => {
                if (material.userData.canvas) return;
                const canvas = document.createElement('canvas');
                canvas.width = 128;
                canvas.height = 64;
                const texture = new CanvasTexture(canvas);
                material.map = texture;
                material.userData.canvas = canvas;
                material.needsUpdate = true;
              }}
            />
          </sprite>
        ))}
      </group>
    </>
  );
}

function drawNumber(slot: NumberSlot, text: string, color: string): void {
  const ctx = slot.canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, slot.canvas.width, slot.canvas.height);
  ctx.font = 'bold 44px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20, 16, 14, 0.9)';
  ctx.strokeText(text, 64, 34);
  ctx.fillStyle = color;
  ctx.fillText(text, 64, 34);
  slot.texture.needsUpdate = true;
}
