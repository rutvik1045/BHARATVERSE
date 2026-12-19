// GDD §8.4 — pause menu. Panel routing lives in `useUiStore` so Esc, J, Tab and M
// all agree on what is open, and gameplay is frozen exactly once.
import { useEffect, useState } from 'react';
import { useModalFocus } from './kit/modalFocus';


import { usePlayerStore } from '../store/usePlayerStore';
import { useSaveStore } from '../store/useSaveStore';
import { useUiStore } from '../store/useUiStore';
import { saveBlockReason } from '../game/save/saveRules';
import { playClock } from '../game/save/playClock';
import { Dialog } from './kit/Dialog';

export function PauseMenu() {
  const openPanel = useUiStore((state) => state.openPanel);
  const closePanel = useUiStore((state) => state.closePanel);
  const setScreen = useUiStore((state) => state.setScreen);
  const zone = useUiStore((state) => state.activeZone);
  const pos = usePlayerStore((state) => state.pos);
  const playerState = usePlayerStore((state) => state.state);
  const dirty = useSaveStore((state) => state.dirty);
  const exists = useSaveStore((state) => state.exists);
  const savedAt = useSaveStore((state) => state.savedAt);
  const refresh = useSaveStore((state) => state.refresh);
  const [confirmQuit, setConfirmQuit] = useState(false);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const blockReason = saveBlockReason();
  const panelRef = useModalFocus<HTMLDivElement>();

  return (
    <div
      ref={panelRef}
      className="modal" role="dialog" aria-modal="true" aria-label="Paused">
      <div className="panel panel--narrow pause">
        <p className="eyebrow">Paused</p>
        <h1>Bharatverse</h1>
        <p className="muted">
          {zone} · you are {playerState} at {pos.map((value) => value.toFixed(1)).join(' / ')} m ·{' '}
          {Math.floor(playClock.seconds() / 60)} min this session.
        </p>

        <div className="pause__buttons">
          <button type="button" className="btn btn--primary" onClick={closePanel}>
            Resume
          </button>
          <button type="button" className="btn" onClick={() => openPanel('missions')}>
            Missions
          </button>
          <button type="button" className="btn" onClick={() => openPanel('inventory')}>
            Inventory
          </button>
          <button type="button" className="btn" onClick={() => openPanel('map')}>
            Map
          </button>
          <button type="button" className="btn" onClick={() => openPanel('settings')}>
            Settings
          </button>
          <button
            type="button"
            className="btn"
            title={blockReason ?? 'Save slot 1'}
            onClick={() => openPanel('save')}
          >
            Save game
            <span className="btn__sub">
              {blockReason ? 'Blocked — open for the reason' : exists ? 'Overwrite slot 1' : 'Empty slot 1'}
            </span>
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => setConfirmQuit(true)}>
            Main menu
          </button>
        </div>

        <p className="muted small">
          {exists
            ? `Slot 1 saved ${savedAt ? new Date(savedAt).toLocaleString() : 'earlier'}${
                dirty ? ' · progress since then is unsaved' : ' · no unsaved progress'
              }.`
            : 'Slot 1 is empty — nothing has been saved yet.'}
        </p>

        <Dialog
          open={confirmQuit}
          title="Leave to the main menu?"
          message="Progress since your last save will be lost."
          confirmLabel="Leave to menu"
          destructive
          onCancel={() => setConfirmQuit(false)}
          onConfirm={() => {
            setConfirmQuit(false);
            setScreen('menu');
          }}
        />
      </div>
    </div>
  );
}
