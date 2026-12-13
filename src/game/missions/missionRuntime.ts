// GDD §7.6 — mission runtime. Missions are data; this file evaluates conditions,
// walks objectives in order, grants rewards exactly once and produces a
// snapshot that the Phase 8 save system can persist verbatim.
//
// Pure logic: no React, no Rapier, no three.

export type TimeOfDay = 'day' | 'dusk';

export type MissionState = 'locked' | 'active' | 'complete' | 'failed';
export type ObjectiveState = 'locked' | 'active' | 'complete' | 'failed';

export interface ConditionNode {
  flag?: string;
  item?: string;
  min?: number;
  timeOfDay?: TimeOfDay;
  all?: ConditionNode[];
  any?: ConditionNode[];
  not?: ConditionNode;
}

export interface MissionObjectiveDef {
  id: string;
  text: string;
  type: 'reach' | 'talk' | 'interact' | 'interactCount' | 'follow' | 'travel' | 'traverse' | 'puzzle';
  target: string;
  count?: number;
  completeWhen: ConditionNode;
}

export interface MissionOptionalDef {
  id: string;
  text: string;
  xp: number;
  flag: string;
}

export interface MissionRewardsDef {
  xp: number;
  coins?: number;
  items?: string[];
  unlock?: string[];
}

export interface MissionDef {
  id: string;
  title: string;
  /** Player-facing pitch (§8.5). Optional so hand-built test missions stay small. */
  description?: string;
  category: 'main' | 'side';
  giver: string;
  startCondition: ConditionNode;
  objectives: MissionObjectiveDef[];
  optional: MissionOptionalDef[];
  failCondition: ConditionNode | null;
  rewards: MissionRewardsDef;
  prerequisites: string[];
  npcs: string[];
  location: string;
  designNote: string;
}

export interface LocationDef {
  id: string;
  name: string;
  zone: string;
  bounds: [[number, number], [number, number]];
}

export interface MissionWorld {
  flags: Record<string, boolean>;
  items: Record<string, number>;
  timeOfDay: TimeOfDay;
}

export interface RewardGrant {
  xp: number;
  coins: number;
  items: string[];
}

export type MissionEvent =
  | { type: 'missionStarted'; missionId: string }
  | { type: 'objectiveComplete'; missionId: string; objectiveId: string; text: string }
  | { type: 'optionalComplete'; missionId: string; optionalId: string; xp: number }
  | { type: 'missionComplete'; missionId: string; title: string; rewards: RewardGrant }
  | { type: 'missionFailed'; missionId: string };

export interface MissionSnapshot {
  completed: string[];
  active: string[];
  objectives: Record<string, string[]>;
  /** Objectives already ticked, per mission — used for exact resume. */
  objectiveStates: Record<string, Record<string, ObjectiveState>>;
  states: Record<string, MissionState>;
  rewardsGranted: string[];
  optionalGranted: string[];
}

interface RuntimeEntry {
  state: MissionState;
  objectiveStates: ObjectiveState[];
  rewardsGranted: boolean;
}

/** Evaluates a §7.6 condition tree against the world. Unknown keys fail closed. */
export function evalCondition(condition: ConditionNode | null | undefined, world: MissionWorld): boolean {
  if (!condition) return false;
  if (Object.keys(condition).length === 0) return false;
  let matched = true;

  if (condition.flag !== undefined) matched = matched && Boolean(world.flags[condition.flag]);
  if (condition.item !== undefined) matched = matched && (world.items[condition.item] ?? 0) >= (condition.min ?? 1);
  if (condition.timeOfDay !== undefined) matched = matched && world.timeOfDay === condition.timeOfDay;
  if (condition.all) matched = matched && condition.all.every((node) => evalCondition(node, world));
  if (condition.any) matched = matched && condition.any.some((node) => evalCondition(node, world));
  if (condition.not) matched = matched && !evalCondition(condition.not, world);
  return matched;
}

export class MissionRuntime {
  readonly missions: MissionDef[];
  private readonly locations: Map<string, LocationDef>;
  private readonly entries = new Map<string, RuntimeEntry>();
  private readonly rewardsGranted = new Set<string>();
  private readonly optionalGranted = new Set<string>();

  constructor(missions: MissionDef[], locations: LocationDef[]) {
    this.missions = missions;
    this.locations = new Map(locations.map((location) => [location.id, location]));
    for (const mission of missions) {
      this.entries.set(mission.id, {
        state: 'locked',
        objectiveStates: mission.objectives.map(() => 'locked'),
        rewardsGranted: false,
      });
    }
  }

  stateOf(missionId: string): MissionState {
    return this.entries.get(missionId)?.state ?? 'locked';
  }

  objectiveStateOf(missionId: string, objectiveId: string): ObjectiveState {
    const mission = this.missions.find((candidate) => candidate.id === missionId);
    const entry = this.entries.get(missionId);
    if (!mission || !entry) return 'locked';
    const index = mission.objectives.findIndex((objective) => objective.id === objectiveId);
    if (index < 0) return 'locked';
    return entry.objectiveStates[index];
  }

  activeMissions(): MissionDef[] {
    return this.missions.filter((mission) => this.stateOf(mission.id) === 'active');
  }

  /** The objective currently in play, for the tracker. */
  currentObjective(missionId: string): { objective: MissionObjectiveDef; state: ObjectiveState } | null {
    const mission = this.missions.find((candidate) => candidate.id === missionId);
    const entry = this.entries.get(missionId);
    if (!mission || !entry || entry.state !== 'active') return null;
    const index = entry.objectiveStates.findIndex((state) => state !== 'complete');
    if (index < 0) return null;
    return { objective: mission.objectives[index], state: entry.objectiveStates[index] };
  }

  locationOf(id: string): LocationDef | undefined {
    return this.locations.get(id);
  }

  /**
   * Position objectives complete by walking into their location. Returns the
   * flags the scene should set for whichever objective is currently active.
   */
  pendingLocationFlags(): Array<{ missionId: string; objectiveId: string; locationId: string; flag: string }> {
    const pending: Array<{ missionId: string; objectiveId: string; locationId: string; flag: string }> = [];
    for (const mission of this.activeMissions()) {
      const current = this.currentObjective(mission.id);
      if (!current || current.state !== 'active') continue;
      const { objective } = current;
      const positional =
        objective.type === 'reach' ||
        objective.type === 'travel' ||
        objective.type === 'traverse' ||
        objective.type === 'follow';
      if (!positional) continue;
      if (!this.locations.has(objective.target)) continue;
      const flag = objective.completeWhen.flag;
      if (!flag) continue;
      pending.push({ missionId: mission.id, objectiveId: objective.id, locationId: objective.target, flag });
    }
    return pending;
  }

  /** True when the player stands inside the location's axis-aligned bounds. */
  insideLocation(locationId: string, zone: string, x: number, z: number): boolean {
    const location = this.locations.get(locationId);
    if (!location || location.zone !== zone) return false;
    const [[minX, minZ], [maxX, maxZ]] = location.bounds;
    return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  }

  /**
   * One evaluation pass. `interactedGroups` counts distinct objects per group
   * for `interactCount` objectives (e.g. the three alley search spots).
   */
  update(world: MissionWorld, interactedGroups: Record<string, number> = {}): MissionEvent[] {
    const events: MissionEvent[] = [];

    // 1. Activate missions whose start condition and prerequisites are met.
    for (const mission of this.missions) {
      const entry = this.entries.get(mission.id)!;
      if (entry.state !== 'locked') continue;
      if (!mission.prerequisites.every((pre) => this.stateOf(pre) === 'complete')) continue;
      if (!evalCondition(mission.startCondition, world)) continue;
      // One main mission at a time (§7.6); sides may overlap.
      if (
        mission.category === 'main' &&
        this.activeMissions().some((active) => active.category === 'main')
      ) {
        continue;
      }
      entry.state = 'active';
      entry.objectiveStates[0] = 'active';
      events.push({ type: 'missionStarted', missionId: mission.id });
    }

    // 2. Walk objectives in order.
    for (const mission of this.activeMissions()) {
      const entry = this.entries.get(mission.id)!;
      // Cascade within one pass: an objective whose condition is already true
      // when the mission starts should not need a fake extra tick.
      for (;;) {
        const index = entry.objectiveStates.findIndex((state) => state !== 'complete');
        if (index < 0) break;
        const objective = mission.objectives[index];
        if (entry.objectiveStates[index] === 'locked') entry.objectiveStates[index] = 'active';

        const matchesCondition = evalCondition(objective.completeWhen, world);
        const matchesCount =
          objective.type === 'interactCount'
            ? (interactedGroups[objective.target] ?? 0) >= (objective.count ?? 1)
            : true;

        if (matchesCondition && matchesCount) {
          entry.objectiveStates[index] = 'complete';
          events.push({
            type: 'objectiveComplete',
            missionId: mission.id,
            objectiveId: objective.id,
            text: objective.text,
          });
          if (index + 1 < entry.objectiveStates.length) entry.objectiveStates[index + 1] = 'active';
          continue;
        }
        break;
      }

      // Optional objectives pay out once each.
      for (const optional of mission.optional) {
        if (this.optionalGranted.has(`${mission.id}:${optional.id}`)) continue;
        if (evalCondition({ flag: optional.flag }, world)) {
          this.optionalGranted.add(`${mission.id}:${optional.id}`);
          events.push({
            type: 'optionalComplete',
            missionId: mission.id,
            optionalId: optional.id,
            xp: optional.xp,
          });
        }
      }

      if (entry.objectiveStates.every((state) => state === 'complete')) {
        entry.state = 'complete';
        if (!entry.rewardsGranted) {
          entry.rewardsGranted = true;
          this.rewardsGranted.add(mission.id);
          const rewards: RewardGrant = {
            xp: mission.rewards.xp,
            coins: mission.rewards.coins ?? 0,
            items: mission.rewards.items ?? [],
          };
          events.push({
            type: 'missionComplete',
            missionId: mission.id,
            title: mission.title,
            rewards,
          });
        }
      }
    }

    return events;
  }

  /** Save shape (§12.1). Exactly what the Phase 8 writer persists. */
  snapshot(): MissionSnapshot {
    const objectives: Record<string, string[]> = {};
    const objectiveStates: Record<string, Record<string, ObjectiveState>> = {};
    const states: Record<string, MissionState> = {};

    for (const mission of this.missions) {
      const entry = this.entries.get(mission.id)!;
      states[mission.id] = entry.state;
      objectives[mission.id] = mission.objectives
        .filter((_, index) => entry.objectiveStates[index] === 'complete')
        .map((objective) => objective.id);
      objectiveStates[mission.id] = Object.fromEntries(
        mission.objectives.map((objective, index) => [objective.id, entry.objectiveStates[index]]),
      );
    }

    return {
      completed: Object.entries(states)
        .filter(([, state]) => state === 'complete')
        .map(([id]) => id),
      active: Object.entries(states)
        .filter(([, state]) => state === 'active')
        .map(([id]) => id),
      objectives,
      objectiveStates,
      states,
      rewardsGranted: [...this.rewardsGranted],
      optionalGranted: [...this.optionalGranted],
    };
  }

  restore(snapshot: MissionSnapshot): void {
    for (const mission of this.missions) {
      const entry = this.entries.get(mission.id)!;
      entry.state = snapshot.states[mission.id] ?? 'locked';
      const restored = snapshot.objectiveStates[mission.id] ?? {};
      entry.objectiveStates = mission.objectives.map(
        (objective) => restored[objective.id] ?? (entry.state === 'complete' ? 'complete' : 'locked'),
      );
      entry.rewardsGranted = snapshot.rewardsGranted.includes(mission.id);
    }
    this.rewardsGranted.clear();
    for (const id of snapshot.rewardsGranted) this.rewardsGranted.add(id);
    this.optionalGranted.clear();
    for (const id of snapshot.optionalGranted) this.optionalGranted.add(id);
  }
}
