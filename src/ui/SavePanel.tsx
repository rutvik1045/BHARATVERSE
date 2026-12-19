// §8.4 — save surface inside the pause menu: the gate's reason, overwrite
// confirmation, and the slot's real metadata. Load lives here too so a mistyped
// session can be rolled back without leaving the pause menu.
import { useEffect, useState } from 'react';
import { useModalFocus } from './kit/modalFocus';


import { useSaveStore } from '../store/useSaveStore';
import { useUiStore } from '../store/useUiStore';
import { saveBlockReason } from '../game/save/saveRules';
import { Dialog } from './kit/Dialog';

function clock(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function SavePanel() {
  const closePanel = useUiStore((state) => state.closePanel);
  const existing = useSaveStore((state) => state.exists);
  const savedAt = useSaveStore((state) => state.savedAt);
  const playtimeSec = useSaveStore((state) => state.playtimeSec);
  const message = useSaveStore((state) => state.message);
  const status = useSaveStore((state) => state.status);
  const refresh = useSaveStore((state) => state.refresh);
  const save = useSaveStore((state) => state.save);
  const load = useSaveStore((state) => state.load);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [confirmLoad, setConfirmLoad] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const blockReason = saveBlockReason();
  const panelRef = useModalFocus<HTMLDivElement>();

  return (
    <div
      ref={panelRef}
      className="modal" role="dialog" aria-modal="true" aria-label="Save game">
      <section className="panel save-panel">
        <header className="panel__header">
          <div>
            <p className="eyebrow">Slot 1</p>
            <h2>Save game</h2>
          </div>
          <button type="button" className="btn btn--ghost" onClick={closePanel}>
            Back
          </button>
        </header>

        <dl className="save-panel__meta">
          <div>
            <dt>Current run</dt>
            <dd>{clock(playtimeSec)} played</dd>
          </div>
          <div>
            <dt>Slot 1</dt>
            <dd>{existing && savedAt ? new Date(savedAt).toLocaleString() : 'Empty'}</dd>
          </div>
        </dl>

        <div className="save-panel__actions">
          <button
            type="button"
            className="btn btn--primary"
            disabled={Boolean(blockReason)}
            title={blockReason ?? 'Write slot 1 with the current run.'}
            onClick={() => (existing ? setConfirmOverwrite(true) : save())}
          >
            {existing ? 'Overwrite slot 1' : 'Save to slot 1'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!existing}
            title={existing ? 'Discard this run and load slot 1' : 'No save found.'}
            onClick={() => setConfirmLoad(true)}
          >
            Load slot 1
          </button>
        </div>

        {blockReason && <p className="save-panel__error">{blockReason}</p>}
        {message && (
          <p className={status === 'error' ? 'save-panel__error' : 'muted small'} role="status">
            {message}
          </p>
        )}
        {(flash ?? '') && <p className="save-panel__error">{flash}</p>}

        <p className="muted small">
          Saving is blocked in dialogue and while a hostile is within 20 m. A save keeps missions,
          flags, inventory, coins, checkpoint and settings.
        </p>

        <Dialog
          open={confirmOverwrite}
          title="Overwrite slot 1?"
          message="The existing save will be replaced by this run. This cannot be undone."
          confirmLabel="Overwrite"
          destructive
          onCancel={() => setConfirmOverwrite(false)}
          onConfirm={() => {
            setConfirmOverwrite(false);
            save();
          }}
        />
        <Dialog
          open={confirmLoad}
          title="Load slot 1?"
          message="Unsaved progress in this run will be lost. Missions already completed in the save stay completed."
          confirmLabel="Load save"
          destructive
          onCancel={() => setConfirmLoad(false)}
          onConfirm={() => {
            setConfirmLoad(false);
            if (!load()) setFlash('That save could not be loaded — see the reason above.');
          }}
        />
      </section>
    </div>
  );
}
