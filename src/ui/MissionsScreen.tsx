// GDD §8.5 — missions screen. Real runtime state: active objectives, rewards,
// location and one tracked mission. Reviewing a mission can never abandon it.
import { useState } from 'react';
import { useModalFocus } from './kit/modalFocus';


import { getContent } from '../utils/contentSchema';
import { useMissionStore } from '../store/useMissionStore';
import { useUiStore } from '../store/useUiStore';
import { missionRuntime, pumpMissions } from '../game/missions/missionSession';
import { Tabs } from './kit/Tabs';

type TabId = 'main' | 'side' | 'completed';

export function MissionsScreen() {
  const [tab, setTab] = useState<TabId>('main');
  const tracked = useMissionStore((state) => state.trackedMissionId);
  const trackMission = useMissionStore((state) => state.trackMission);
  const closePanel = useUiStore((state) => state.closePanel);
  const content = getContent();

  // Panels freeze the world, but a mission may have completed on the last tick.
  pumpMissions();
  const runtime = missionRuntime();

  const rows = content.missions
    .map((mission) => ({ mission, state: runtime.stateOf(mission.id) }))
    .filter(({ mission, state }) => {
      if (tab === 'completed') return state === 'complete';
      if (tab === 'side') return mission.category === 'side' && state !== 'complete';
      return mission.category === 'main' && state !== 'complete';
    })
    .sort((a, b) => a.mission.id.localeCompare(b.mission.id));

  const counts = {
    main: content.missions.filter(
      (mission) => mission.category === 'main' && runtime.stateOf(mission.id) !== 'complete',
    ).length,
    side: content.missions.filter(
      (mission) => mission.category === 'side' && runtime.stateOf(mission.id) !== 'complete',
    ).length,
    completed: content.missions.filter((mission) => runtime.stateOf(mission.id) === 'complete').length,
  };

  const panelRef = useModalFocus<HTMLDivElement>();

  return (
    <div
      ref={panelRef}
      className="modal" role="dialog" aria-modal="true" aria-label="Missions">
      <section className="panel panel--wide missions">
        <header className="panel__header">
          <div>
            <p className="eyebrow">Journal</p>
            <h2>Missions</h2>
          </div>
          <button type="button" className="btn btn--ghost" onClick={closePanel}>
            Back
          </button>
        </header>

        <Tabs
          label="Mission categories"
          active={tab}
          onChange={(id) => setTab(id as TabId)}
          tabs={[
            { id: 'main', label: 'Main', badge: counts.main },
            { id: 'side', label: 'Side', badge: counts.side },
            { id: 'completed', label: 'Completed', badge: counts.completed },
          ]}
        />

        <div className="missions__list" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {rows.length === 0 && (
            <p className="muted">
              Nothing here yet. Missions appear once their giver hands them out — the tracker in the
              HUD always shows the one you are on.
            </p>
          )}
          {rows.map(({ mission, state }) => {
            const giver = content.npcs.find((npc) => npc.id === mission.giver);
            const location = content.locations.find((entry) => entry.id === mission.location);
            const objectives = mission.objectives.map((objective) => ({
              text: objective.text,
              done: runtime.objectiveStateOf(mission.id, objective.id) === 'complete',
            }));
            const isTracked = tracked === mission.id;
            return (
              <article key={mission.id} className={`mission-card is-${state}`}>
                <header className="mission-card__head">
                  <div>
                    <h3>{mission.title}</h3>
                    <p className="muted small">
                      {giver?.name ?? mission.giver} · {location?.name ?? mission.location}
                    </p>
                  </div>
                  <span className={`chip chip--${state}`}>
                    {state === 'complete' ? 'Complete' : state === 'active' ? 'Active' : 'Not started'}
                  </span>
                </header>

                <p className="mission-card__description">{mission.description ?? mission.designNote}</p>

                <ul className="mission-card__objectives">
                  {objectives.map((objective) => (
                    <li key={objective.text} className={objective.done ? 'is-done' : ''}>
                      <span aria-hidden="true">{objective.done ? '✓' : '○'}</span>
                      {objective.text}
                    </li>
                  ))}
                  {mission.optional.map((optional) => (
                    <li key={optional.id} className="is-optional">
                      <span aria-hidden="true">◇</span>
                      {optional.text} · +{optional.xp} XP
                    </li>
                  ))}
                </ul>

                <footer className="mission-card__foot">
                  <p className="mission-card__rewards">
                    +{mission.rewards.xp} XP
                    {(mission.rewards.coins ?? 0) > 0 && ` · ${mission.rewards.coins} coins`}
                    {(mission.rewards.items ?? []).length > 0 &&
                      ` · ${(mission.rewards.items ?? [])
                        .map((id) => content.items.find((item) => item.id === id)?.name ?? id)
                        .join(', ')}`}
                  </p>
                  <button
                    type="button"
                    className={`btn btn--tiny ${isTracked ? 'btn--primary' : ''}`}
                    disabled={state !== 'active'}
                    title={
                      state === 'active'
                        ? 'Track this mission in the HUD'
                        : 'Only an active mission can be tracked.'
                    }
                    onClick={() => trackMission(isTracked ? null : mission.id)}
                  >
                    {isTracked ? 'Tracking' : 'Track'}
                  </button>
                </footer>
              </article>
            );
          })}
        </div>

        <p className="muted small">
          Reviewing a mission cannot abandon it. Abandoning side missions is post-slice and is not
          offered here.
        </p>
      </section>
    </div>
  );
}
