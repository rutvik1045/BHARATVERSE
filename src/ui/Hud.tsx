// Minimal Phase-2 HUD: health/stamina rails and zone label. Combat status
// icons, minimap, tracker and prompts land with their systems (P5–P8) — no
// decorative placeholders that imply those systems exist.
import { getContent } from '../utils/contentSchema';
import { usePlayerStore } from '../store/usePlayerStore';
import { useUiStore } from '../store/useUiStore';

export function Hud() {
  const hp = usePlayerStore((state) => state.hp);
  const hpMax = usePlayerStore((state) => state.hpMax);
  const stamina = usePlayerStore((state) => state.stamina);
  const staminaMax = usePlayerStore((state) => state.staminaMax);
  const level = usePlayerStore((state) => state.level);
  const zoneId = useUiStore((state) => state.activeZone);
  const zoneName = getContent().zones.find((zone) => zone.id === zoneId)?.name ?? zoneId;

  return (
    <div className="hud">
      <div className="hud__left">
        <div className="level-chip">
          <span>Lv {level}</span>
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
        </div>
      </div>

      <div className="hud__right">
        <p className="hud__zone">{zoneName}</p>
        <p className="hud__hint">drag to look · Shift sprint · Space jump · Esc pause</p>
      </div>

      <p className="hud__build">Phase 2 slice build · movement + camera</p>
    </div>
  );
}
