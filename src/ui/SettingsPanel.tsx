import { useSettingsStore, type Quality, type ShadowQuality } from '../store/useSettingsStore';

interface Props {
  onClose: () => void;
}

export function SettingsPanel({ onClose }: Props) {
  const settings = useSettingsStore();

  return (
    <section className="panel settings" aria-label="Settings">
      <header className="panel__header">
        <h2>Settings</h2>
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Close
        </button>
      </header>

      <div className="settings__grid">
        <label className="field">
          <span>Quality preset</span>
          <select
            value={settings.quality}
            onChange={(e) => settings.set('quality', e.target.value as Quality)}
          >
            <option value="auto">Auto (provisional: medium)</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>

        <label className="field">
          <span>Render scale · {Math.round(settings.renderScale * 100)}%</span>
          <input
            type="range"
            min={0.5}
            max={1}
            step={0.05}
            value={settings.renderScale}
            onChange={(e) => settings.set('renderScale', Number(e.target.value))}
          />
        </label>

        <label className="field">
          <span>Shadows</span>
          <select
            value={settings.shadows}
            onChange={(e) => settings.set('shadows', e.target.value as ShadowQuality)}
          >
            <option value="off">Off</option>
            <option value="low">Low (1024)</option>
            <option value="high">High (2048)</option>
          </select>
        </label>

        <label className="field">
          <span>Camera sensitivity · {settings.sensitivity.toFixed(2)}</span>
          <input
            type="range"
            min={0.2}
            max={3}
            step={0.05}
            value={settings.sensitivity}
            onChange={(e) => settings.set('sensitivity', Number(e.target.value))}
          />
        </label>

        <label className="field">
          <span>Master volume · {Math.round(settings.master * 100)}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.master}
            onChange={(e) => settings.set('master', Number(e.target.value))}
          />
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={settings.sprintToggle}
            onChange={(e) => settings.set('sprintToggle', e.target.checked)}
          />
          <span>Sprint: toggle (off = hold)</span>
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={settings.invertY}
            onChange={(e) => settings.set('invertY', e.target.checked)}
          />
          <span>Invert camera Y</span>
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => settings.set('reducedMotion', e.target.checked)}
          />
          <span>Reduced motion</span>
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={settings.screenShake}
            onChange={(e) => settings.set('screenShake', e.target.checked)}
          />
          <span>Screen shake</span>
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={settings.subtitles}
            onChange={(e) => settings.set('subtitles', e.target.checked)}
          />
          <span>Subtitles</span>
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={settings.showMissionTracker}
            onChange={(e) => settings.set('showMissionTracker', e.target.checked)}
          />
          <span>Objective tracker</span>
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={settings.showMissionDistances}
            onChange={(e) => settings.set('showMissionDistances', e.target.checked)}
          />
          <span>Tracker distances</span>
        </label>

        <label className="field field--check">
          <input
            type="checkbox"
            checked={settings.showDevOverlay}
            onChange={(e) => settings.set('showDevOverlay', e.target.checked)}
          />
          <span>Performance overlay (also F3)</span>
        </label>
      </div>

      <footer className="panel__footer">
        <p className="muted">
          Audio sliders persist now and wire to the audio buses in Phase 9. Remapping is
          post-slice — no “coming soon” buttons are shown.
        </p>
        <button type="button" className="btn btn--ghost" onClick={settings.reset}>
          Reset to defaults
        </button>
      </footer>
    </section>
  );
}
