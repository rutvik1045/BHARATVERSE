// Phase 5 HUD: health, stamina, level/XP, winded state. Objective tracker,
// minimap and interaction prompts arrive with their systems (P6–P8).
import { getContent } from '../utils/contentSchema';
import { useCombatStore } from '../game/combat/combatStore';
import { usePlayerStore } from '../store/usePlayerStore';
import { useUiStore } from '../store/useUiStore';
import { MissionTracker } from './MissionTracker';

export function Hud() {
  const hp = usePlayerStore((state) => state.hp);
  const hpMax = usePlayerStore((state) => state.hpMax);
  const stamina = usePlayerStore((state) => state.stamina);
  const staminaMax = usePlayerStore((state) => state.staminaMax);
  const level = usePlayerStore((state) => state.level);
  const xp = usePlayerStore((state) => state.xp);
  const xpToNext = usePlayerStore((state) => state.xpToNext);
  const winded = usePlayerStore((state) => state.winded);
  const zoneId = useUiStore((state) => state.activeZone);
  const kills = useCombatStore((state) => state.killCount);
  const zone = getContent().zones.find((entry) => entry.id === zoneId);
  const hasEnemies = Boolean(getContent().frameData.arena[zoneId]?.length);

  return (
    <div className="hud">
      <div className="hud__left">
        <div className="level-chip">
          <span>Lv {level}</span>
          <span className="level-chip__xp">
            {Math.floor(xp)}/{xpToNext}
          </span>
        </div>
        <div className="bars">
          <div
            className="bar bar--health"
            role="meter"
            aria-label="Health"
            aria-valuemin={0}
            aria-valuemax={hpMax}
            aria-valuenow={hp}
          >
            <div className="bar__fill" style={{ width: `${(hp / hpMax) * 100}%` }} />
          </div>
          <div
            className="bar bar--stamina"
            role="meter"
            aria-label="Stamina"
            aria-valuemin={0}
            aria-valuemax={staminaMax}
            aria-valuenow={stamina}
          >
            <div className="bar__fill" style={{ width: `${(stamina / staminaMax) * 100}%` }} />
          </div>
          <div className="status-row">
            {winded && <span className="chip chip--winded">Winded — attacks locked</span>}
            {kills > 0 && <span className="chip">Felled · {kills}</span>}
          </div>
        </div>
      </div>

      <div className="hud__right">
        <MissionTracker />
        <p className="hud__zone">{zone?.name ?? zoneId}</p>
        <p className="hud__hint">
          {hasEnemies
            ? 'click attack · hold click heavy · RMB block · Q dodge · E interact'
            : 'drag to look · Shift sprint · Space jump · E interact · Esc pause'}
        </p>
      </div>

      <p className="hud__build">Phase 7 slice build · missions, tracker, checkpoints</p>
    </div>
  );
}
