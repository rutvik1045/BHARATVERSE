// GDD §8.8 — map screen. The slice ships a schematic paint-over built from the
// same zone prop data as the world (a hand-painted illustration is art-phase
// work), with fog on undiscovered POIs, zoom, drag-pan and centre-on-player.
import { useMemo, useRef, useState } from 'react';
import { useModalFocus } from './kit/modalFocus';


import { getContent, zoneById } from '../utils/contentSchema';
import { useFlagStore } from '../store/useFlagStore';
import { useMissionStore } from '../store/useMissionStore';
import { useUiStore } from '../store/useUiStore';
import { playerRuntime } from '../game/runtime';

const SIZE = 1000;
const PADDING = 40;

export function MapScreen() {
  const zoneId = useUiStore((state) => state.activeZone);
  const closePanel = useUiStore((state) => state.closePanel);
  const flags = useFlagStore((state) => state.flags);
  const distanceTarget = useMissionStore((state) => state.distanceTarget);
  const content = getContent();
  const zone = zoneById(zoneId);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [legendOpen, setLegendOpen] = useState(true);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const bounds = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const prop of zone.props) {
      minX = Math.min(minX, prop.pos[0] - prop.size[0] / 2);
      maxX = Math.max(maxX, prop.pos[0] + prop.size[0] / 2);
      minZ = Math.min(minZ, prop.pos[2] - prop.size[2] / 2);
      maxZ = Math.max(maxZ, prop.pos[2] + prop.size[2] / 2);
    }
    return { minX, maxX, minZ, maxZ };
  }, [zone]);

  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  const toMap = (x: number, z: number): [number, number] => {
    const scale = (SIZE - PADDING * 2) / span;
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    return [SIZE / 2 + (x - cx) * scale, SIZE / 2 + (z - cz) * scale];
  };

  const locations = content.locations.filter((location) => location.zone === zone.id);
  const discovered = (id: string) => Boolean(flags[`location:${id}`]);
  const trackedLocation = distanceTarget
    ? locations.find((location) => location.id === distanceTarget)
    : undefined;
  const trackedNpc = distanceTarget
    ? content.npcs.find((npc) => npc.id === distanceTarget && npc.zone === zone.id)
    : undefined;
  const [playerX, playerY] = toMap(playerRuntime.position.x, playerRuntime.position.z);

  const viewBox = useMemo(() => {
    const size = SIZE / zoom;
    const centreX = SIZE / 2 + offset.x;
    const centreY = SIZE / 2 + offset.y;
    return `${centreX - size / 2} ${centreY - size / 2} ${size} ${size}`;
  }, [zoom, offset]);
  const panelRef = useModalFocus<HTMLDivElement>();

  return (
    <div
      ref={panelRef}
      className="modal" role="dialog" aria-modal="true" aria-label="Map">
      <section className="panel panel--wide map-screen">
        <header className="panel__header">
          <div>
            <p className="eyebrow">{zone.name}</p>
            <h2>Map</h2>
          </div>
          <div className="map-screen__controls">
            <button
              type="button"
              className="btn btn--tiny"
              onClick={() => setZoom((value) => Math.max(0.75, Number((value - 0.25).toFixed(2))))}
              aria-label="Zoom out"
            >
              −
            </button>
            <span className="map-screen__zoom">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="btn btn--tiny"
              onClick={() => setZoom((value) => Math.min(2, Number((value + 0.25).toFixed(2))))}
              aria-label="Zoom in"
            >
              +
            </button>
            <button
              type="button"
              className="btn btn--tiny"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
            >
              Centre on player
            </button>
            <button type="button" className="btn btn--ghost" onClick={closePanel}>
              Back
            </button>
          </div>
        </header>

        <div
          className="map-screen__canvas"
          onPointerDown={(event) => {
            drag.current = { x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture?.(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const dx = event.clientX - drag.current.x;
            const dy = event.clientY - drag.current.y;
            drag.current = { x: event.clientX, y: event.clientY };
            setOffset((value) => ({
              x: value.x - (dx / 640) * (SIZE / zoom),
              y: value.y - (dy / 640) * (SIZE / zoom),
            }));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <svg viewBox={viewBox} role="img" aria-label={`Map of ${zone.name}`}>
            <rect x={-2000} y={-2000} width={6000} height={6000} className="map-screen__void" />
            {zone.props.map((prop) => {
              const [x, y] = toMap(prop.pos[0], prop.pos[2]);
              const scale = (SIZE - PADDING * 2) / span;
              return (
                <rect
                  key={prop.id}
                  x={x - (prop.size[0] * scale) / 2}
                  y={y - (prop.size[2] * scale) / 2}
                  width={prop.size[0] * scale}
                  height={prop.size[2] * scale}
                  className={`map-screen__prop${prop.material === 'water' ? ' is-water' : ''}`}
                  rx={4}
                />
              );
            })}

            {locations.map((location) => {
              const [x, y] = toMap((location.bounds[0][0] + location.bounds[1][0]) / 2, (location.bounds[0][1] + location.bounds[1][1]) / 2);
              const known = discovered(location.id);
              if (!known && location.secret) return null; // §7.1: secrets stay hidden
              return (
                <g key={location.id} className={`map-screen__poi${known ? '' : ' is-fogged'}`}>
                  <circle cx={x} cy={y} r={known ? 11 : 8} />
                  <text x={x + 16} y={y + 5}>
                    {known ? location.name : 'Unknown'}
                  </text>
                </g>
              );
            })}

            {trackedLocation &&
              (() => {
                const [x, y] = toMap(
                  (trackedLocation.bounds[0][0] + trackedLocation.bounds[1][0]) / 2,
                  (trackedLocation.bounds[0][1] + trackedLocation.bounds[1][1]) / 2,
                );
                return (
                  <g className="map-screen__mission">
                    <rect x={x - 9} y={y - 9} width={18} height={18} transform={`rotate(45 ${x} ${y})`} />
                  </g>
                );
              })()}
            {trackedNpc &&
              (() => {
                const [x, y] = toMap(trackedNpc.position[0], trackedNpc.position[2]);
                return (
                  <g className="map-screen__mission">
                    <rect x={x - 9} y={y - 9} width={18} height={18} transform={`rotate(45 ${x} ${y})`} />
                  </g>
                );
              })()}

            <g
              className="map-screen__player"
              transform={`translate(${playerX} ${playerY}) rotate(${(playerRuntime.yaw * 180) / Math.PI})`}
            >
              <path d="M0 -13 L9 10 L0 5 L-9 10 Z" />
            </g>
            <text x={playerX + 18} y={playerY + 18} className="map-screen__player-label">
              You
            </text>
          </svg>
        </div>

        <footer className="map-screen__footer">
          <button
            type="button"
            className="btn btn--tiny btn--ghost"
            aria-expanded={legendOpen}
            onClick={() => setLegendOpen((value) => !value)}
          >
            Legend {legendOpen ? '▾' : '▸'}
          </button>
          {legendOpen && (
            <ul className="map-screen__legend">
              <li>
                <span className="legend-dot legend-dot--player" /> You
              </li>
              <li>
                <span className="legend-dot legend-dot--poi" /> Discovered place
              </li>
              <li>
                <span className="legend-dot legend-dot--fog" /> Undiscovered
              </li>
              <li>
                <span className="legend-dot legend-dot--mission" /> Tracked objective
              </li>
            </ul>
          )}
          <p className="muted small">
            Fog lifts as you walk into a place. Secrets never appear until they are found (§7.1).
          </p>
        </footer>
      </section>
    </div>
  );
}
