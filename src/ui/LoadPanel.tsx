// §8.2/§8.4 — slot 1 load/delete surface, shared by the main menu and the pause
// menu. A damaged save is reported by reason and never silently discarded.
import { useEffect, useState } from 'react';

import { useSaveStore } from '../store/useSaveStore';
import { Dialog } from './kit/Dialog';

interface Props {
  onLoaded?: () => void;
  onClose?: () => void;
}

function minutes(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins} min ${String(secs).padStart(2, '0')} s`;
}

export function LoadPanel({ onLoaded, onClose }: Props) {
  const exists = useSaveStore((state) => state.exists);
  const savedAt = useSaveStore((state) => state.savedAt);
  const playtimeSec = useSaveStore((state) => state.playtimeSec);
  const message = useSaveStore((state) => state.message);
  const warnings = useSaveStore((state) => state.warnings);
  const status = useSaveStore((state) => state.status);
  const refresh = useSaveStore((state) => state.refresh);
  const load = useSaveStore((state) => state.load);
  const remove = useSaveStore((state) => state.remove);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <section className="panel save-panel" aria-label="Save slot 1">
      <header className="panel__header">
        <div>
          <p className="eyebrow">Slot 1</p>
          <h2>Vayunagar — chapter one</h2>
        </div>
        {onClose && (
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
        )}
      </header>

      <dl className="save-panel__meta">
        <div>
          <dt>State</dt>
          <dd>{exists ? 'Save found' : 'Empty'}</dd>
        </div>
        <div>
          <dt>Last saved</dt>
          <dd>{exists && savedAt ? new Date(savedAt).toLocaleString() : '—'}</dd>
        </div>
        <div>
          <dt>Playtime</dt>
          <dd>{exists ? minutes(playtimeSec) : '—'}</dd>
        </div>
      </dl>

      <div className="save-panel__actions">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!exists}
          title={exists ? 'Load slot 1' : 'No save found in slot 1.'}
          onClick={() => {
            if (load()) onLoaded?.();
          }}
        >
          Load game
        </button>
        <button
          type="button"
          className="btn"
          disabled={!exists}
          title={exists ? 'Delete slot 1' : 'Nothing to delete.'}
          onClick={() => setConfirmDelete(true)}
        >
          Delete save
        </button>
      </div>

      {message && (
        <p className={status === 'error' ? 'save-panel__error' : 'muted small'} role="status">
          {message}
        </p>
      )}
      {warnings.length > 0 && (
        <ul className="save-panel__warnings">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
      <p className="muted small">
        One slot is shipped in the slice. Saves are checksummed (FNV-1a); a modified or truncated
        document is refused with its reason instead of loading a half-world.
      </p>

      <Dialog
        open={confirmDelete}
        title="Delete slot 1?"
        message="This erases the saved run. Missions, inventory and checkpoint in the save are lost."
        confirmLabel="Delete save"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          remove();
          setConfirmDelete(false);
        }}
      />
    </section>
  );
}
