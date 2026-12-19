// GDD §8.9 — settings, grouped into the same tabs the GDD lists. Only controls
// that actually exist are shown; audio buses and remapping are labelled as
// pending subsystems instead of fake "coming soon" rows (§18). The Audio tab
// reports the real Web Audio engine status — including "unavailable".
import { useState } from 'react';

import { emitCue } from '../game/audio/audioBus';
import { unlockAudio } from '../game/audio/audioSession';
import { useAudioStore } from '../game/audio/audioStore';
import { applyQualityPreset } from '../game/perf/applyPreset';
import { currentDeviceProfile } from '../game/perf/device';
import { usePerfStore } from '../game/perf/perfStore';
import { profileFor, tierFromSettings } from '../game/perf/quality';
import { useUiStore } from '../store/useUiStore';
import {
  useSettingsStore,
  type CameraAssist,
  type Quality,
  type ShadowQuality,
  type SubtitleSize,
  type TypewriterSpeed,
} from '../store/useSettingsStore';
import { Tabs } from './kit/Tabs';

interface Props {
  onClose: () => void;
}

type TabId = 'controls' | 'audio' | 'display' | 'gameplay' | 'accessibility' | 'advanced';

function Slider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const id = `setting-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <label className="field" htmlFor={id}>
      <span>
        {label} · {format ? format(value) : value.toFixed(2)}
      </span>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Check({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="field field--check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        {label}
        {hint && <em className="field__hint">{hint}</em>}
      </span>
    </label>
  );
}

export function SettingsPanel({ onClose }: Props) {
  const settings = useSettingsStore();
  const audioStatus = useAudioStore((state) => state.status);
  const audioMessage = useAudioStore((state) => state.message);
  const [tab, setTab] = useState<TabId>('controls');
  const startBenchmark = usePerfStore((state) => state.start);
  const benchmarkRunning = usePerfStore((state) => state.running);
  const closePanel = useUiStore((state) => state.closePanel);
  const profile = profileFor(tierFromSettings(settings));

  const audioLabel: Record<typeof audioStatus, string> = {
    idle: 'Not started — click or press a key to enable sound.',
    running: 'Running — synthesised in this browser, no audio files.',
    suspended: 'Suspended — the tab lost focus.',
    unsupported: 'Unavailable in this browser.',
    error: 'Failed to start.',
  };

  const pct = (value: number) => `${Math.round(value * 100)}%`;

  return (
    <section className="panel panel--wide settings" aria-label="Settings">
      <header className="panel__header">
        <div>
          <p className="eyebrow">Options</p>
          <h2>Settings</h2>
        </div>
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Close
        </button>
      </header>

      <Tabs
        label="Settings categories"
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        tabs={[
          { id: 'controls', label: 'Controls' },
          { id: 'audio', label: 'Audio' },
          { id: 'display', label: 'Display' },
          { id: 'gameplay', label: 'Gameplay' },
          { id: 'accessibility', label: 'Accessibility' },
          { id: 'advanced', label: 'Advanced' },
        ]}
      />

      <div
        className="settings__grid"
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
      >
        {tab === 'controls' && (
          <>
            <Slider
              label="Camera X sensitivity"
              value={settings.sensitivity}
              min={0.2}
              max={3}
              step={0.05}
              onChange={(value) => settings.set('sensitivity', value)}
            />
            <Slider
              label="Camera Y sensitivity"
              value={settings.sensitivityY}
              min={0.2}
              max={3}
              step={0.05}
              onChange={(value) => settings.set('sensitivityY', value)}
            />
            <Check
              label="Invert camera Y"
              checked={settings.invertY}
              onChange={(value) => settings.set('invertY', value)}
            />
            <Check
              label="Sprint: toggle (off = hold)"
              checked={settings.sprintToggle}
              onChange={(value) => settings.set('sprintToggle', value)}
            />
            <Check
              label="Block: toggle (off = hold right mouse)"
              checked={settings.blockToggle}
              onChange={(value) => settings.set('blockToggle', value)}
            />
            <Check
              label="Mirrored touch controls (left-handed)"
              checked={settings.mirrorTouch}
              onChange={(value) => settings.set('mirrorTouch', value)}
              hint="Swaps the stick and the action cluster. Touch layouts only."
            />
            <p className="muted small">
              Remapping is not in the slice; the binding table lives in one module so the remap
              screen can read it without touching gameplay code (§9.1).
            </p>
          </>
        )}

        {tab === 'audio' && (
          <>
            <Slider label="Master" value={settings.master} min={0} max={1} step={0.05} format={pct} onChange={(value) => settings.set('master', value)} />
            <Slider label="Music" value={settings.music} min={0} max={1} step={0.05} format={pct} onChange={(value) => settings.set('music', value)} />
            <Slider label="Effects" value={settings.sfx} min={0} max={1} step={0.05} format={pct} onChange={(value) => settings.set('sfx', value)} />
            <Slider label="Ambience" value={settings.ambience} min={0} max={1} step={0.05} format={pct} onChange={(value) => settings.set('ambience', value)} />
            <Slider label="Interface" value={settings.ui} min={0} max={1} step={0.05} format={pct} onChange={(value) => settings.set('ui', value)} />
            <div className="audio-status" role="status">
              <span className={`chip chip--${audioStatus === 'running' ? 'complete' : 'inactive'}`}>
                {audioStatus}
              </span>
              <p className="muted small">{audioMessage ?? audioLabel[audioStatus]}</p>
            </div>
            <button
              type="button"
              className="btn btn--tiny"
              onClick={() => {
                void unlockAudio().then(() => {
                  emitCue('mission_accept');
                  emitCue('ui_click');
                });
              }}
            >
              Test sound
            </button>
            <p className="muted small">
              Five buses: master → music, SFX, ambience and UI. Sliders are linear in the UI and
              perceptual in the graph (dB = −60 + slider² × 60, §11.3). Music ducks −6 dB under
              dialogue, ambience −3 dB in combat.
            </p>
          </>
        )}

        {tab === 'display' && (
          <>
            <label className="field">
              <span>Quality preset</span>
              <select
                value={settings.quality}
                onChange={(event) => applyQualityPreset(event.target.value as Quality)}
              >
                <option value="auto">
                  Auto (benchmarked: {settings.autoTier})
                </option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <div className="quality-summary">
              <p className="muted small">
                Resolved: <strong>{profile.tier}</strong> · render scale{' '}
                {Math.round(settings.renderScale * 100)}% · shadows {profile.shadows} ·{' '}
                {profile.maxPointLights} Aether lights · fog ×{profile.fogScale} · FX ×
                {profile.fxCapScale}
              </p>
              <button
                type="button"
                className="btn btn--tiny"
                disabled={benchmarkRunning}
                onClick={() => {
                  // Benchmark needs real frames: close the pause menu first.
                  closePanel();
                  startBenchmark();
                }}
              >
                {benchmarkRunning ? 'Benchmark running…' : 'Run 5 s benchmark'}
              </button>
            </div>
            <Slider
              label="Render scale"
              value={settings.renderScale}
              min={0.5}
              max={currentDeviceProfile().renderScaleRange[1]}
              step={0.05}
              format={pct}
              onChange={(value) => settings.set('renderScale', value)}
            />
            <label className="field">
              <span>Shadows</span>
              <select
                value={settings.shadows}
                onChange={(event) => settings.set('shadows', event.target.value as ShadowQuality)}
              >
                <option value="off">Off</option>
                <option value="low">Low (1024)</option>
                <option value="high">High (2048)</option>
              </select>
            </label>
            <Check
              label="Anti-aliasing"
              checked={settings.antialias}
              onChange={(value) => settings.set('antialias', value)}
              hint="Applies on the next zone load."
            />
            <Check
              label="Post FX"
              checked={settings.postFx}
              onChange={(value) => settings.set('postFx', value)}
              hint="Aether glow breath and the time-of-day grade. Reduced motion also stops the breath."
            />
            <Check
              label="Show HUD"
              checked={settings.showHud}
              onChange={(value) => settings.set('showHud', value)}
            />
            <Check
              label="Screen shake"
              checked={settings.screenShake}
              onChange={(value) => settings.set('screenShake', value)}
            />
            <p className="muted small">
              {currentDeviceProfile().handheld
                ? 'Handheld detected: render scale is capped at 0.7 and DPR at 1.5 (§15.1 Android column). '
                : ''}
              Resolution presets are not exposed: the canvas renders at device pixel ratio × render
              scale, which is what the frame budget was tuned against (§13.4).
            </p>
          </>
        )}

        {tab === 'gameplay' && (
          <>
            <label className="field">
              <span>Camera assist</span>
              <select
                value={settings.cameraAssist}
                onChange={(event) =>
                  settings.set('cameraAssist', event.target.value as CameraAssist)
                }
              >
                <option value="off">Off</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <Check
              label="Assist mode"
              checked={settings.assistMode}
              onChange={(value) => settings.set('assistMode', value)}
              hint="Softer combat windows and a forgiving parry timer."
            />
            <Check
              label="Objective tracker"
              checked={settings.showMissionTracker}
              onChange={(value) => settings.set('showMissionTracker', value)}
            />
            <Check
              label="Tracker distances"
              checked={settings.showMissionDistances}
              onChange={(value) => settings.set('showMissionDistances', value)}
            />
            <p className="muted small">
              Difficulty is not offered: the slice ships one tuned combat curve (§10.10), and a
              difficulty menu without separate tuning passes would be a menu that lies.
            </p>
          </>
        )}

        {tab === 'accessibility' && (
          <>
            <Check
              label="Subtitles"
              checked={settings.subtitles}
              onChange={(value) => settings.set('subtitles', value)}
            />
            <label className="field">
              <span>Subtitle size</span>
              <select
                value={settings.subtitleSize}
                onChange={(event) =>
                  settings.set('subtitleSize', event.target.value as SubtitleSize)
                }
              >
                <option value="S">Small</option>
                <option value="M">Medium</option>
                <option value="L">Large</option>
              </select>
            </label>
            <label className="field">
              <span>Text speed</span>
              <select
                value={settings.typewriterSpeed}
                onChange={(event) =>
                  settings.set('typewriterSpeed', event.target.value as TypewriterSpeed)
                }
              >
                <option value="fast">Fast</option>
                <option value="instant">Instant</option>
              </select>
            </label>
            <Slider
              label="Interface scale"
              value={settings.uiScale}
              min={1}
              max={1.2}
              step={0.05}
              format={pct}
              onChange={(value) => settings.set('uiScale', value)}
            />
            <Check
              label="High contrast UI"
              checked={settings.highContrast}
              onChange={(value) => settings.set('highContrast', value)}
            />
            <Check
              label="Reduced motion"
              checked={settings.reducedMotion}
              onChange={(value) => settings.set('reducedMotion', value)}
            />
            <p className="muted small">
              Remapping, colour-blind filters and fullscreen toggling are post-slice. Reduced motion
              already disables camera shake and typewriter reveal.
            </p>
          </>
        )}

        {tab === 'advanced' && (
          <>
            <Check
              label="Performance overlay (F3)"
              checked={settings.showDevOverlay}
              onChange={(value) => settings.set('showDevOverlay', value)}
            />
            <p className="muted small">
              The overlay reports draw calls, triangles, memory and frame time from the renderer
              (§13.10). Dev-only toggles do not ship to players in the final build.
            </p>
          </>
        )}
      </div>

      <footer className="panel__footer">
        <p className="muted small">
          Settings persist in localStorage and are copied into every save, then restored on load.
        </p>
        <div className="settings__footer-actions">
          <button type="button" className="btn btn--ghost" onClick={settings.reset}>
            Reset to defaults
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Done
          </button>
        </div>
      </footer>
    </section>
  );
}
