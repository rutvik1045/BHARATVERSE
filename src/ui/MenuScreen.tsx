// GDD §8.2 — main menu: logo + button stack over a slow dusk backdrop, honest
// Continue state, confirm before a new game overwrites a save, and no fake Exit.
import { useEffect, useState } from 'react';

import credits from '../content/generated/credits.json';
import { getContent } from '../utils/contentSchema';
import { useUiStore } from '../store/useUiStore';
import { useSaveStore } from '../store/useSaveStore';
import { DISPLAY_BINDINGS } from '../game/input/inputMap';
import { startNewGame } from '../game/newGame';
import { MenuBackdrop } from './MenuBackdrop';
import { MenuError } from './MenuError';
import { SettingsPanel } from './SettingsPanel';
import { LoadPanel } from './LoadPanel';
import { Dialog } from './kit/Dialog';
import { buildLabel } from '../utils/buildInfo';

type View = 'main' | 'settings' | 'credits' | 'load';

export function MenuScreen() {
  const [view, setView] = useState<View>('main');
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const beginLoad = useUiStore((state) => state.beginLoad);
  const exists = useSaveStore((state) => state.exists);
  const savedAt = useSaveStore((state) => state.savedAt);
  const refresh = useSaveStore((state) => state.refresh);
  const load = useSaveStore((state) => state.load);
  const status = useSaveStore((state) => state.status);
  const message = useSaveStore((state) => state.message);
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
          <img
            className="menu__mark"
            src="/assets/brand/mark.svg"
            alt=""
            aria-hidden="true"
            width={64}
            height={64}
          />
          <p className="eyebrow">Project · vertical slice · release candidate</p>
          <h1>BHARATVERSE</h1>
          <p className="lede">
            Avaranya. The old stone still hums, and nobody alive remembers why.
          </p>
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
            <MenuError status={status} message={message} />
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
                <dd>
                  {credits.assetCount} project-authored placeholder textures, generated from the GDD
                  palette and registered in <code>docs/ASSET_LICENSES.md</code>
                </dd>
              </div>
              <div>
                <dt>Audio</dt>
                <dd>
                  {credits.procedural.length} procedural audio systems — cues, ambience beds and
                  music layers synthesised in the browser. No audio files, no sampled instruments.
                </dd>
              </div>
              <div>
                <dt>Typefaces</dt>
                <dd>System serif and sans stacks — no web fonts shipped</dd>
              </div>
            </dl>

            <details className="credits__details">
              <summary>Generated asset register ({credits.assetCount} files)</summary>
              {credits.categories.map((category) => (
                <div key={category.id}>
                  <h3>{category.id}</h3>
                  <ul>
                    {category.entries.map((entry) => (
                      <li key={entry.id}>
                        <code>{entry.id}</code> · {entry.licence} · {entry.source}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <h3>Procedural audio</h3>
              <ul>
                {credits.procedural.map((entry) => (
                  <li key={entry.id}>
                    <code>{entry.id}</code> · {entry.source}
                  </li>
                ))}
              </ul>
            </details>

            <p className="muted small">
              This list is generated from the asset register by <code>npm run gen:credits</code>,
              which fails if a file and its row disagree (§11.4). Attribution obligations:{' '}
              {credits.attributionRequired.length === 0
                ? 'none — no third-party assets are included.'
                : `${credits.attributionRequired.length} CC-BY row(s) listed above.`}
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
          <span>{buildLabel()}</span>
          <span className="muted">Arena slice build · {zones.length} zones</span>
        </footer>
      </div>

      <section className="menu__dev" aria-label="Developer zones">
        <p className="eyebrow">Dev zones</p>
        <button
          type="button"
          className="btn btn--ghost btn--tiny"
          onClick={() => beginLoad('Z2_TOWN')}
        >
          {zoneLabel('Z2_TOWN')}
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--tiny"
          onClick={() => beginLoad('Z3_RIVER')}
        >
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
