// Rebuilds a full mission snapshot from the save document's `missions` block.
// SaveV1 stores completed ids and each mission's completed objective ids; the
// runtime also wants per-objective states and which rewards were already paid.
import type { MissionDef, MissionSnapshot } from '../missions/missionRuntime';
import type { SaveV1 } from '../../utils/saveSchema';

export function missionSnapshotFromSave(
  missions: MissionDef[],
  block: SaveV1['missions'],
  flags: Record<string, unknown>,
): MissionSnapshot {
  const states: MissionSnapshot['states'] = {};
  const objectiveStates: MissionSnapshot['objectiveStates'] = {};
  const objectives: Record<string, string[]> = {};

  for (const mission of missions) {
    const completedIds = block.objectives[mission.id] ?? [];
    objectives[mission.id] = mission.objectives
      .filter((objective) => completedIds.includes(objective.id))
      .map((objective) => objective.id);

    const isComplete = block.completed.includes(mission.id);
    const isActive = block.active.includes(mission.id);
    states[mission.id] = isComplete ? 'complete' : isActive ? 'active' : 'locked';

    const perObjective: Record<string, 'locked' | 'active' | 'complete'> = {};
    let activatedNext = false;
    for (const objective of mission.objectives) {
      if (isComplete || completedIds.includes(objective.id)) {
        perObjective[objective.id] = 'complete';
        continue;
      }
      if (isActive && !activatedNext) {
        perObjective[objective.id] = 'active';
        activatedNext = true;
        continue;
      }
      perObjective[objective.id] = 'locked';
    }
    objectiveStates[mission.id] = perObjective;
  }

  return {
    completed: [...block.completed],
    active: [...block.active],
    objectives,
    objectiveStates,
    states,
    rewardsGranted: [...block.completed],
    optionalGranted: missions
      .filter((mission) => (states[mission.id] ?? 'locked') !== 'locked')
      .flatMap((mission) =>
        mission.optional
          .filter((optional) => Boolean(flags[optional.flag]))
          .map((optional) => `${mission.id}:${optional.id}`),
      ),
  };
}
