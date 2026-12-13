// GDD §8.3 — objective tracker: mission title, up to three objectives, a
// collapse chevron, and a distance to the current target that fades in.
import { getContent } from '../utils/contentSchema';
import { useMissionStore } from '../store/useMissionStore';
import { useSettingsStore } from '../store/useSettingsStore';

function formatDistance(distanceM: number | null): string | null {
  if (distanceM === null) return null;
  if (distanceM <= 3) return 'here';
  if (distanceM >= 1000) return `~${(distanceM / 1000).toFixed(1)} km`;
  return `~${distanceM} m`;
}

export function MissionTracker() {
  const enabled = useSettingsStore((state) => state.showMissionTracker);
  const showDistances = useSettingsStore((state) => state.showMissionDistances);
  const title = useMissionStore((state) => state.title);
  const objectives = useMissionStore((state) => state.objectives);
  const distanceM = useMissionStore((state) => state.distanceM);
  const distanceTarget = useMissionStore((state) => state.distanceTarget);
  const collapsed = useMissionStore((state) => state.collapsed);
  const toggleCollapsed = useMissionStore((state) => state.toggleCollapsed);

  if (!enabled || objectives.length === 0) return null;

  const active = objectives.find((objective) => objective.state === 'active') ?? objectives[0];
  const targetLocation = distanceTarget
    ? getContent().locations.find((location) => location.id === distanceTarget)
    : undefined;
  const targetNpc = distanceTarget
    ? getContent().npcs.find((npc) => npc.id === distanceTarget)
    : undefined;
  const targetName = targetLocation?.name ?? targetNpc?.name ?? null;
  const distance = showDistances ? formatDistance(distanceM) : null;

  return (
    <section className={`mission-tracker${collapsed ? ' is-collapsed' : ''}`} aria-label="Objectives">
      <header className="mission-tracker__head">
        <p className="mission-tracker__title">{title}</p>
        <button
          type="button"
          className="mission-tracker__toggle"
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand objectives' : 'Collapse objectives'}
          onClick={toggleCollapsed}
        >
          {collapsed ? '▸' : '▾'}
        </button>
      </header>
      {!collapsed && (
        <>
          <ul className="mission-tracker__list">
            {objectives.slice(0, 3).map((objective) => (
              <li
                key={objective.id}
                className={`mission-tracker__item is-${objective.state}${
                  objective.id === active.id ? ' is-current' : ''
                }`}
              >
                <span className="mission-tracker__mark" aria-hidden="true">
                  {objective.state === 'complete' ? '✓' : '•'}
                </span>
                <span>{objective.text}</span>
              </li>
            ))}
          </ul>
          {distance && (
            <p className="mission-tracker__distance">
              {distance}
              {targetName ? ` · ${targetName}` : ''}
            </p>
          )}
        </>
      )}
    </section>
  );
}
