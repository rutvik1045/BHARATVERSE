// GDD §8.2 — main menu: logo + button stack over a slow dusk backdrop, honest
// Continue state, confirm before a new game overwrites a save, and no fake Exit.
import { useEffect, useState } from 'react';

import { getContent } from '../utils/contentSchema';
import { useUiStore } from '../store/useUiStore';
import { useSaveStore } from '../store/useSaveStore';
import { DISPLAY_BINDINGS } from '../game/input/inputMap';
import { startNewGame } from '../game/newGame';
import { MenuBackdrop } from './MenuBackdrop';
import { SettingsPanel } from './SettingsPanel';
import { LoadPanel } from './LoadPanel';
import { Dialog } from './kit/Dialog';

type View = 'main' | 'settings' | 'credits' | 'load';

export function MenuScreen() {
  const [view, setView] = useState<View>('main');
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const beginLoad = useUiStore((state) => state.beginLoad);
  const exists = useSaveStore((state) => state.exists);
  const savedAt = useSaveStore((state) => state.savedAt);
  const refresh = useSaveStore((state) => state.refresh);
  const load = useSaveStore((state) => state.load);
  const zones = getContent().zones;
  const zoneLabel = (id: string) => zones.find((z) => z.id === id)?.name ?? id;

  useEffect(() => {
    refresh();
  }, [refresh]);

  const newGame = () => {
    startNewGame();
    useSaveStore.getState().noteNewGame();
    beginLoad('Z1_GATE');
  };

  const startNew = () => {
    if (exists) setConfirmNewGame(true);
    else newGame();
  };

  return (
    <div className="menu">
      <MenuBackdrop />
      <div className="menu__haze" aria-hidden="true" />

      <div className="menu__content">
        <header className="menu__header">
          <p className="eyebrow">Project · vertical slice · Phase 8 build</p>
          <h1>BHARATVERSE</h1>
          <p className="lede">Avaranya. The old stone still hums, and nobody alive remembers why.</p>
        </header>

        {view === 'main' && (
          <nav className="menu__buttons" aria-label="Main menu">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!exists}
              title={exists ? 'Continue slot 1' : 'No save found in slot 1.'}
              onClick={() => {
                load(); // applySave already stages the zone restore (§8.4)
              }}
            >
              Continue
              <span className="btn__sub">
                {exists
                  ? `Slot 1 · ${savedAt ? new Date(savedAt).toLocaleDateString() : 'saved'}`
                  : 'No save found'}
              </span>
            </button>
            <button type="button" className="btn" onClick={startNew}>
              New game
              <span className="btn__sub">Chapter one · the river gate</span>
            </button>
            <button type="button" className="btn" onClick={() => setView('load')}>
              Load
              <span className="btn__sub">{exists ? 'Slot 1 has a save' : 'Slot 1 is empty'}</span>
            </button>
            <button type="button" className="btn" onClick={() => setView('settings')}>
              Settings
            </button>
            <button type="button" className="btn" onClick={() => setView('credits')}>
              Credits
            </button>
            <p className="menu__exit-note">
              Exit is omitted: a web page cannot reliably close itself (§8.2). Close the tab to
              leave.
            </p>
          </nav>
        )}

        {view === 'settings' && (
          <div className="menu__subview">
            <SettingsPanel onClose={() => setView('main')} />
          </div>
        )}

        {view === 'load' && (
          <div className="menu__subview">
            <LoadPanel onClose={() => setView('main')} onLoaded={() => setView('main')} />
          </div>
        )}

        {view === 'credits' && (
          <section className="panel credits" aria-label="Credits">
            <header className="panel__header">
              <h2>Credits</h2>
              <button type="button" className="btn btn--ghost" onClick={() => setView('main')}>
                Back
              </button>
            </header>
            <dl className="credits__list">
              <div>
                <dt>Design, code, world data</dt>
                <dd>Solo slice build, AI-assisted (documented per §20)</dd>
              </div>
              <div>
                <dt>Engine</dt>
                <dd>three.js · React Three Fiber · Rapier · Zustand</dd>
              </div>
              <div>
                <dt>Art</dt>
                <dd>Procedural placeholder geometry and textures (see docs/ASSET_LICENSES.md)</dd>
              </div>
              <div>
                <dt>Typefaces</dt>
                <dd>System serif and sans stacks — no web fonts shipped</dd>
              </div>
            </dl>
            <p className="muted small">
              No third-party art or audio is included. Every generated texture is registered in the
              asset register in the same commit.
            </p>
          </section>
        )}

        <section className="menu__controls" aria-label="Controls">
          <h2>Controls</h2>
          <ul>
            {DISPLAY_BINDINGS.slice(0, 8).map((binding) => (
              <li key={binding.action}>
                <kbd>{binding.label}</kbd>
                <span>{binding.action}</span>
              </li>
            ))}
          </ul>
        </section>

        <footer className="menu__footer">
          <span>v0.8.0-slice · GDD v2.0 · build {__BUILD_SHA__}</span>
          <span className="muted">Arena slice build · {zones.length} zones</span>
        </footer>
      </div>

      <section className="menu__dev" aria-label="Developer zones">
        <p className="eyebrow">Dev zones</p>
        <button type="button" className="btn btn--ghost btn--tiny" onClick={() => beginLoad('Z2_TOWN')}>
          {zoneLabel('Z2_TOWN')}
        </button>
        <button type="button" className="btn btn--ghost btn--tiny" onClick={() => beginLoad('Z3_RIVER')}>
          {zoneLabel('Z3_RIVER')}
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--tiny"
          onClick={() => beginLoad('Z_COMBAT_ARENA')}
        >
          {zoneLabel('Z_COMBAT_ARENA')}
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--tiny"
          onClick={() => beginLoad('Z_TEST_RANGE')}
        >
          {zoneLabel('Z_TEST_RANGE')}
        </button>
      </section>

      <Dialog
        open={confirmNewGame}
        title="Start over?"
        message="Current progress in slot 1 will be replaced."
        confirmLabel="Start new game"
        destructive
        onCancel={() => setConfirmNewGame(false)}
        onConfirm={() => {
          setConfirmNewGame(false);
          newGame();
        }}
      />
    </div>
  );
}
