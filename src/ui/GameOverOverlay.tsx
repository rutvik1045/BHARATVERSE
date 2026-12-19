// GDD §8.11 — game over. Checkpoint restart is real: it revives the player and
// resets the arena encounter; no fake "continue" button.
import { restartCombat } from '../game/combat/combatSession';
import { useCombatStore } from '../game/combat/combatStore';
import { useUiStore } from '../store/useUiStore';

import { useModalFocus } from './kit/modalFocus';

export function GameOverOverlay() {
  const kills = useCombatStore((state) => state.killCount);
  const setGameOver = useCombatStore((state) => state.setGameOver);
  const setScreen = useUiStore((state) => state.setScreen);
  const panelRef = useModalFocus<HTMLDivElement>();

  return (
    <div
      ref={panelRef}
      className="modal game-over" role="dialog" aria-modal="true" aria-label="Game over">
      <div className="panel panel--narrow">
        <p className="eyebrow">Checkpoint</p>
        <h1>You fell</h1>
        <p className="muted">
          Return to the last checkpoint — unsaved progress before it is lost. Enemies in this
          encounter reset; your level and XP are kept.
        </p>
        <p className="muted small">Scavengers put down in this run: {kills}.</p>
        <div className="pause__buttons">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              restartCombat();
              setGameOver(false);
            }}
          >
            Restart from checkpoint
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setGameOver(false);
              setScreen('menu');
            }}
          >
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}
