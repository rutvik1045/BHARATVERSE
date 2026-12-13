// GDD §8.8 — minimap. A 10 Hz schematic circle: discovered POIs, tracked
// objective, north marker and the player arrow. The GDD allows a paint-over before
// the illustrated map exists; this is driven by the same zone/location data.
import { useEffect, useRef, useState } from 'react';

import { getContent } from '../utils/contentSchema';
import { useFlagStore } from '../store/useFlagStore';
import { useMissionStore } from '../store/useMissionStore';
import { useUiStore } from '../store/useUiStore';
import { playerRuntime } from '../game/runtime';

const SIZE = 168;
const RADIUS = SIZE / 2;
const WORLD_RADIUS_M = 42;

export function MiniMap() {
  const zoneId = useUiStore((state) => state.activeZone);
  const flags = useFlagStore((state) => state.flags);
  const distanceTarget = useMissionStore((state) => state.distanceTarget);
  const [, setFrame] = useState(0);
  const time = useRef(0);

  // 10 Hz is enough for a compass ring and keeps the HUD off the frame budget.
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 100) return;
      last = now;
      if (useUiStore.getState().paused) return;
      setFrame((value) => (value + 1) % 100000);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  void time;
  const content = getContent();
  const zone = content.zones.find((entry) => entry.id === zoneId);
  if (!zone) return null;

  const px = playerRuntime.position.x;
  const pz = playerRuntime.position.z;
  const yaw = playerRuntime.yaw;
  const project = (x: number, z: number): [number, number] | null => {
    const dx = x - px;
    const dz = z - pz;
    const distance = Math.hypot(dx, dz);
    if (distance > WORLD_RADIUS_M) return null;
    const scale = (RADIUS - 12) / WORLD_RADIUS_M;
    return [RADIUS + dx * scale, RADIUS + dz * scale];
  };

  const pois = content.locations
    .filter((location) => location.zone === zoneId && flags[`location:${location.id}`])
    .map((location) => {
      const point = project(
        (location.bounds[0][0] + location.bounds[1][0]) / 2,
        (location.bounds[0][1] + location.bounds[1][1]) / 2,
      );
      return point ? { id: location.id, point } : null;
    })
    .filter((entry): entry is { id: string; point: [number, number] } => entry !== null);

  const targetLocation = content.locations.find(
    (location) => location.id === distanceTarget && location.zone === zoneId,
  );
  const targetNpc = content.npcs.find(
    (npc) => npc.id === distanceTarget && npc.zone === zoneId,
  );
  const targetPoint = targetLocation
    ? project(
        (targetLocation.bounds[0][0] + targetLocation.bounds[1][0]) / 2,
        (targetLocation.bounds[0][1] + targetLocation.bounds[1][1]) / 2,
      )
    : targetNpc
      ? project(targetNpc.position[0], targetNpc.position[2])
      : null;

  return (
    <div className="minimap" aria-label={`Minimap of ${zone.name}`} role="img">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <defs>
          <clipPath id="minimap-clip">
            <circle cx={RADIUS} cy={RADIUS} r={RADIUS - 3} />
          </clipPath>
        </defs>
        <circle cx={RADIUS} cy={RADIUS} r={RADIUS - 3} className="minimap__disc" />
        <g clipPath="url(#minimap-clip)">
          <circle cx={RADIUS} cy={RADIUS} r={RADIUS * 0.55} className="minimap__ring" />
          <circle cx={RADIUS} cy={RADIUS} r={RADIUS * 0.3} className="minimap__ring" />
          {pois.map((poi) => (
            <circle key={poi.id} cx={poi.point[0]} cy={poi.point[1]} r={3.4} className="minimap__poi" />
          ))}
          {targetPoint && (
            <rect
              x={targetPoint[0] - 4.5}
              y={targetPoint[1] - 4.5}
              width={9}
              height={9}
              transform={`rotate(45 ${targetPoint[0]} ${targetPoint[1]})`}
              className="minimap__mission"
            />
          )}
          <g transform={`translate(${RADIUS} ${RADIUS}) rotate(${(yaw * 180) / Math.PI})`}>
            <path d="M0 -7 L5 6 L0 3 L-5 6 Z" className="minimap__player" />
          </g>
        </g>
      </svg>
      <span className="minimap__north" aria-hidden="true">
        N
      </span>
    </div>
  );
}
