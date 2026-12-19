// GDD §15.2 — dev overlay v1: fps, frame cost, draw calls, triangles, texture
// memory, JS heap, logic tick rate, player state. Reads the stats module at
// 4 Hz, so it never costs a React render per frame.
import { useEffect, useState } from 'react';

import { debugStats } from '../game/debug/stats';
import { loopRuntime } from '../game/runtime';
import { textureStats } from '../game/assets/assetLoader';
import { useAudioStore } from '../game/audio/audioStore';
import { currentCombatDirector } from '../game/combat/combatSession';
import { vfxStats } from '../game/combat/fx';
import { currentDeviceProfile } from '../game/perf/device';
import { formatMemory, memoryReading } from '../game/perf/memory';
import { downloadDiagnostics } from '../game/perf/evidence';
import {
  downloadSoakReport,
  soakProgress,
  soakReport,
  soakSummary,
} from '../game/perf/soakRuntime';
import { describeTransitions } from '../game/perf/transitions';
import { describeVerdict } from '../game/perf/soakVerdict';
import { usePlayerStore } from '../store/usePlayerStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useUiStore } from '../store/useUiStore';

interface Reading {
  fps: number;
  frameMs: number;
  calls: number;
  triangles: number;
  textures: number;
  textureMb: number;
  heapMb: number;
  ticks: number;
  ticksPerSecond: number;
  stepMs: number;
  state: string;
  speed: number;
  grounded: boolean;
  pos: [number, number, number];
  audioStatus: string;
  cues: number;
  bed: string | null;
  music: string | null;
  duck: string | null;
  enemies: number;
  vfxSparks: number;
  vfxNumbers: number;
  soak: string | null;
  soakReportReady: boolean;
  zoneLoad: string | null;
  memory: string;
  memoryOver: boolean;
}

const initial: Reading = {
  fps: 0,
  frameMs: 0,
  calls: 0,
  triangles: 0,
  textures: 0,
  textureMb: 0,
  heapMb: 0,
  ticks: 0,
  ticksPerSecond: 0,
  stepMs: 0,
  state: 'idle',
  speed: 0,
  grounded: true,
  pos: [0, 0, 0],
  audioStatus: 'idle',
  cues: 0,
  bed: null,
  music: null,
  duck: null,
  enemies: 0,
  vfxSparks: 0,
  vfxNumbers: 0,
  soak: null,
  soakReportReady: false,
  zoneLoad: null,
  memory: '— / — MB',
  memoryOver: false,
};

export function DevOverlay() {
  const [reading, setReading] = useState<Reading>(initial);
  const zone = useUiStore((state) => state.activeZone);
  const setDevOverlay = useUiStore((state) => state.setDevOverlay);

  useEffect(() => {
    const id = window.setInterval(() => {
      const player = usePlayerStore.getState();
      const textures = textureStats();
      const audio = useAudioStore.getState();
      const director = currentCombatDirector();
      const vfx = vfxStats();
      const soak = soakSummary();
      const zoneLoad = describeTransitions();
      const report = soakReport();
      const progress = soakProgress();
      const soakLine = report
        ? describeVerdict(report.verdict)
        : progress
          ? `${progress.minutes}/${progress.targetMin} min${soak ? ` · ${soak.growthMbPerMin >= 0 ? '+' : ''}${soak.growthMbPerMin} MB/min` : ''}`
          : soak
            ? `${soak.growthMbPerMin >= 0 ? '+' : ''}${soak.growthMbPerMin} MB/min · ${soak.samples} samples · ${soak.stable ? 'flat' : 'unproven'}`
            : null;
      const memory = memoryReading({
        heapMb: debugStats.jsHeapMb,
        textureMb: textures.megabytes,
        budgetMb: currentDeviceProfile().memoryBudgetMb,
      });
      setReading({
        fps: debugStats.fps,
        frameMs: debugStats.frameMs,
        calls: debugStats.drawCalls,
        triangles: debugStats.triangles,
        textures: debugStats.textureCount || textures.count,
        textureMb: textures.megabytes,
        heapMb: debugStats.jsHeapMb,
        ticks: loopRuntime.logicTicks,
        ticksPerSecond: loopRuntime.ticksPerSecond,
        stepMs: loopRuntime.lastStepMs,
        state: player.state,
        speed: player.speed,
        grounded: player.grounded,
        pos: player.pos,
        audioStatus: audio.status,
        cues: audio.cuesPlayed,
        bed: audio.activeBed,
        music: audio.activeMusic,
        duck: audio.duck,
        enemies: director ? director.enemies.filter((enemy) => enemy.brain.alive).length : 0,
        vfxSparks: vfx.sparks,
        vfxNumbers: vfx.numbers,
        memory: formatMemory(memory),
        memoryOver: memory.overBudget,
        soak: soakLine,
        soakReportReady: report !== null,
        zoneLoad,
      });
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)}k`;

  return (
    <aside className="dev-overlay" aria-label="Performance overlay">
      <header>
        <strong>DEV · {zone}</strong>
        <button
          type="button"
          onClick={() => {
            setDevOverlay(false);
            useSettingsStore.getState().set('showDevOverlay', false);
          }}
          aria-label="Close overlay"
        >
          ×
        </button>
      </header>
      <dl>
        <dt>fps</dt>
        <dd>{reading.fps.toFixed(0)}</dd>
        <dt>frame</dt>
        <dd>{reading.frameMs.toFixed(1)} ms</dd>
        <dt>draw calls</dt>
        <dd>{reading.calls}</dd>
        <dt>triangles</dt>
        <dd>{kb(reading.triangles)}</dd>
        <dt>textures</dt>
        <dd>
          {reading.textures} · {reading.textureMb.toFixed(1)} MB
        </dd>
        <dt>js heap</dt>
        <dd>{reading.heapMb ? `${reading.heapMb.toFixed(0)} MB` : 'n/a'}</dd>
        <dt>logic</dt>
        <dd>
          {reading.ticks} ticks · {reading.ticksPerSecond}/s · {reading.stepMs.toFixed(2)} ms
        </dd>
        <dt>player</dt>
        <dd>
          {reading.state} · {reading.speed.toFixed(2)} m/s · {reading.grounded ? 'grounded' : 'air'}
        </dd>
        <dt>position</dt>
        <dd>{reading.pos.map((v) => v.toFixed(1)).join(' / ')}</dd>
        <dt>audio</dt>
        <dd>
          {reading.audioStatus} · {reading.cues} cues
          {reading.duck ? ` · duck:${reading.duck}` : ''}
        </dd>
        <dt>memory</dt>
        <dd className={reading.memoryOver ? 'is-over-budget' : undefined}>
          {reading.memory} · {currentDeviceProfile().handheld ? 'handheld' : 'PC'} budget
        </dd>
        <dt>zone load</dt>
        <dd>{reading.zoneLoad ?? 'no transition recorded yet'}</dd>
        <dt>soak</dt>
        <dd>{reading.soak ?? 'off (?soak=1&minutes=30 to enable)'}</dd>
        <dt>bed / music</dt>
        <dd>
          {reading.bed ?? '—'} / {reading.music ?? '—'}
        </dd>
      </dl>
      <p className="dev-overlay__note">
        <button type="button" onClick={() => downloadDiagnostics()}>
          Download diagnostics (JSON)
        </button>
        {reading.soakReportReady && (
          <button type="button" onClick={() => downloadSoakReport()}>
            Download soak report (JSON)
          </button>
        )}
      </p>
      <p className="dev-overlay__note">
        Active AI: {reading.enemies} · pooled FX: {reading.vfxSparks} sparks / {reading.vfxNumbers}{' '}
        numbers (capped §15.3).
      </p>
    </aside>
  );
}
