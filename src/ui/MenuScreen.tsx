import { useState } from 'react';

import { getContent } from '../utils/contentSchema';
import { useUiStore } from '../store/useUiStore';
import { DISPLAY_BINDINGS } from '../game/input/inputMap';
import { startNewGame } from '../game/newGame';
import { SettingsPanel } from './SettingsPanel';

export function MenuScreen() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const beginLoad = useUiStore((state) => state.beginLoad);
  const zones = getContent().zones;
  const zoneLabel = (id: string) => zones.find((z) => z.id === id)?.name ?? id;

  return (
    <div className="menu">
      <div className="menu__haze" aria-hidden="true" />
      <div className="menu__content">
        <header className="menu__header">
          <p className="eyebrow">Project · vertical slice · Phase 7 build</p>
          <h1>BHARATVERSE</h1>
          <p className="lede">
            Avaranya. The old stone still hums, and nobody alive remembers why.
          </p>
        </header>

        <nav className="menu__buttons" aria-label="Main menu">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              startNewGame();
              beginLoad('Z1_GATE');
            }}
          >
            Enter the river gate
            <span className="btn__sub">{zoneLabel('Z1_GATE')} — blockout</span>
          </button>
          <button type="button" className="btn" onClick={() => beginLoad('Z2_TOWN')}>
            Market square
            <span className="btn__sub">{zoneLabel('Z2_TOWN')} — dev · dusk-bench + alley</span>
          </button>
          <button type="button" className="btn" onClick={() => beginLoad('Z3_RIVER')}>
            Riverfront
            <span className="btn__sub">{zoneLabel('Z3_RIVER')} — dev · pier + shrine</span>
          </button>
          <button type="button" className="btn" onClick={() => beginLoad('Z_COMBAT_ARENA')}>
            Combat arena
            <span className="btn__sub">
              {zoneLabel('Z_COMBAT_ARENA')} — dev · dummy + 1v2
            </span>
          </button>
          <button type="button" className="btn" onClick={() => beginLoad('Z_TEST_RANGE')}>
            Movement range
            <span className="btn__sub">{zoneLabel('Z_TEST_RANGE')} — dev</span>
          </button>
          <button
            type="button"
            className="btn"
            disabled
            title="No save found. Save/load UI is scheduled for Phase 8 (GDD §8.4)."
          >
            Continue
            <span className="btn__sub">No save found</span>
          </button>
          <button type="button" className="btn" onClick={() => setSettingsOpen(true)}>
            Settings
            <span className="btn__sub">applies live</span>
          </button>
        </nav>

        <section className="menu__controls" aria-label="Controls">
          <h2>Controls</h2>
          <ul>
            <li>
              <kbd>W</kbd>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd> move
            </li>
            <li>
              <kbd>Shift</kbd> sprint (toggle)
            </li>
            <li>
              <kbd>Space</kbd> jump
            </li>
            <li>drag to look · wheel to zoom</li>
            <li>
              click light attack · hold click heavy
            </li>
            <li>
              <kbd>RMB</kbd> block · <kbd>Q</kbd> dodge
            </li>
            <li>
              <kbd>E</kbd> talk to NPCs · <kbd>1–4</kbd> dialogue choices
            </li>
            <li>
              <kbd>Esc</kbd> pause · <kbd>F3</kbd> perf overlay
            </li>
          </ul>
          <p className="muted">
            Bindings are declared in one input map ({DISPLAY_BINDINGS.length} live). Combat verbs
            are listed only once their systems exist.
          </p>
        </section>
      </div>

      <footer className="menu__footer">
        <span>v0.7.0-slice · GDD v2.0 · {zones.length} zones</span>
        <span>Every asset here is project-authored. No external licences to clear.</span>
      </footer>

      {settingsOpen && (
        <div className="modal" role="dialog" aria-modal="true">
          <SettingsPanel onClose={() => setSettingsOpen(false)} />
        </div>
      )}
    </div>
  );
}
