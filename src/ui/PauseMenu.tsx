import { useState } from 'react';

import { usePlayerStore } from '../store/usePlayerStore';
import { useUiStore } from '../store/useUiStore';
import { SettingsPanel } from './SettingsPanel';

export function PauseMenu() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const setPaused = useUiStore((state) => state.setPaused);
  const setScreen = useUiStore((state) => state.setScreen);
  const zone = useUiStore((state) => state.activeZone);
  const pos = usePlayerStore((state) => state.pos);
  const state = usePlayerStore((state) => state.state);

  if (settingsOpen) {
    return (
      <div className="modal" role="dialog" aria-modal="true">
        <SettingsPanel onClose={() => setSettingsOpen(false)} />
      </div>
    );
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="panel panel--narrow pause">
        <p className="eyebrow">Paused</p>
        <h1>Bharatverse</h1>
        <p className="muted">
          {zone} · you are {state} at{' '}
          {pos.map((value) => value.toFixed(1)).join(' / ')} m.
        </p>
        <div className="pause__buttons">
          <button type="button" className="btn btn--primary" onClick={() => setPaused(false)}>
            Resume
          </button>
          <button type="button" className="btn" onClick={() => setSettingsOpen(true)}>
            Settings
          </button>
          <button
            type="button"
            className="btn"
            disabled
            title="Save/load arrives in Phase 8. Nothing is being autosaved yet — honest scope."
          >
            Save game
            <span className="btn__sub">Phase 8</span>
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => setScreen('menu')}>
            Return to main menu
          </button>
        </div>
        <p className="muted small">
          Phase 2 build: movement, camera and the 30 Hz logic tick. Combat, AI, NPCs and missions
          start at Phase 5–7.
        </p>
      </div>
    </div>
  );
}
