// GDD §7.6/§7.7/§7.9 — the scene-side mission driver: world triggers write flags,
// the runtime decides progress, rewards pay out once, and the tracker follows.
import { getContent, type GameContent, type Zone } from '../../utils/contentSchema';
import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useMissionStore } from '../../store/useMissionStore';
import { useNpcStore } from '../../store/useNpcStore';
import { useTimeStore } from '../../store/useTimeStore';
import { useUiStore } from '../../store/useUiStore';
import { setCheckpoint } from '../checkpoint';
import type { PlayerController } from '../player/playerController';
import type { InteractionCandidate } from '../interaction/interactionTypes';
import {
  isConsumed,
  missionRuntime,
  noteInteraction,
  pumpMissions,
} from './missionSession';
import type { Interactable } from '../../utils/contentSchema';
import type { MissionDef, MissionObjectiveDef } from './missionRuntime';

const WORLD_BARK_ID = 'world';

export class MissionDirector {
  private trackerKey = '';

  constructor(
    private readonly player: PlayerController,
    private readonly zone: Zone,
    private readonly content: GameContent = getContent(),
  ) {}

  get interactables(): Interactable[] {
    return this.content.interactables.filter((entry) => entry.zone === this.zone.id);
  }

  step(): void {
    this.markDiscoveries();
    this.evaluatePositionTriggers();
    this.evaluatePlates();
    const events = pumpMissions();
    for (const event of events) {
      if (event.type === 'missionStarted' || event.type === 'missionComplete') {
        setCheckpoint(this.zone.id, [
          this.player.position.x,
          this.player.position.y,
          this.player.position.z,
        ]);
      }
      if (event.type === 'missionStarted') {
        const mission = missionRuntime().missions.find((entry) => entry.id === event.missionId);
        if (mission) {
          useMissionStore.getState().showBanner({
            kind: 'start',
            title: mission.title,
            subtitle: 'New mission',
          });
        }
      }
    }
    this.updateTracker();
  }

  /** §7.1/§8.8 — entering a POI marks it discovered for the map and the save. */
  private markDiscoveries(): void {
    const flags = useFlagStore.getState().flags;
    for (const location of this.content.locations) {
      if (location.zone !== this.zone.id) continue;
      const key = `location:${location.id}`;
      if (flags[key]) continue;
      if (missionRuntime().insideLocation(location.id, this.zone.id, this.player.position.x, this.player.position.z)) {
        useFlagStore.getState().setFlag(key);
      }
    }
  }

  /** `reach/travel/traverse/follow` objectives tick when the location bounds are entered. */
  private evaluatePositionTriggers(): void {
    const runtime = missionRuntime();
    for (const pending of runtime.pendingLocationFlags()) {
      if (useFlagStore.getState().flags[pending.flag]) continue;
      if (runtime.insideLocation(pending.locationId, this.zone.id, this.player.position.x, this.player.position.z)) {
        useFlagStore.getState().setFlag(pending.flag);
      }
    }
  }

  /** Weight plates latch on contact; the door reads both latches. */
  private evaluatePlates(): void {
    for (const entry of this.interactables) {
      if (entry.kind !== 'plate') continue;
      if (isConsumed(entry.id)) continue;
      if (!this.inRange(entry)) continue;
      for (const flag of entry.setsFlags ?? []) useFlagStore.getState().setFlag(flag);
      noteInteraction(entry.id, entry.group);
      this.playBark(entry.bark);
    }
  }

  candidates(): InteractionCandidate[] {
    const player = this.player.position;
    const forwardX = -Math.sin(this.player.facingYaw);
    const forwardZ = -Math.cos(this.player.facingYaw);
    const results: InteractionCandidate[] = [];

    for (const entry of this.interactables) {
      if (entry.kind === 'plate') continue; // plates are walked on, not prompted
      if (isConsumed(entry.id)) continue;
      if (!this.isAvailable(entry)) continue;
      const dx = entry.position[0] - player.x;
      const dz = entry.position[2] - player.z;
      const distance = Math.hypot(dx, dz);
      if (distance > entry.radius) continue;
      const dot = distance < 0.4 ? 1 : (forwardX * dx + forwardZ * dz) / distance;
      if (dot < 0.2) continue;
      results.push({
        id: entry.id,
        kind: entry.kind === 'pickup' || entry.kind === 'bench' || entry.kind === 'transition'
          ? 'pickup'
          : 'mission',
        name: entry.label,
        verb: entry.verb,
        priority:
          entry.kind === 'pickup' || entry.kind === 'bench' || entry.kind === 'transition' ? 0 : 2,
        x: entry.position[0],
        y: entry.position[1] + 1.2,
        z: entry.position[2],
        distance,
        dot,
      });
    }
    return results;
  }

  handles(id: string): boolean {
    return this.interactables.some((entry) => entry.id === id);
  }

  /** Runs the interaction for the prompt's winner. Returns true when consumed. */
  interact(id: string): boolean {
    const entry = this.interactables.find((candidate) => candidate.id === id);
    if (!entry || isConsumed(entry.id)) return false;

    if (entry.kind === 'door' && !this.hasRequiredFlags(entry)) {
      this.playBark(entry.failBark);
      return true; // the refusal is the interaction
    }

    if (entry.kind === 'transition' && entry.transitionZone) {
      this.playBark(entry.bark);
      useFlagStore.getState().setFlag(`visited_${entry.transitionZone.toLowerCase()}`);
      useUiStore.getState().beginLoad(entry.transitionZone);
      return true;
    }

    if (entry.kind === 'bench') {
      const changed = entry.timeAdvance === 'dusk' ? useTimeStore.getState().advanceToDusk() : false;
      if (changed) {
        this.playBark(entry.bark ?? 'BARK_DUSK_FALLS');
        useMissionStore.getState().pushJournal('Dusk falls over the market.');
      }
      for (const flag of entry.setsFlags ?? []) useFlagStore.getState().setFlag(flag);
      return true;
    }

    if (entry.grantsItem) useInventoryStore.getState().addItem(entry.grantsItem);
    for (const flag of entry.setsFlags ?? []) useFlagStore.getState().setFlag(flag);
    noteInteraction(entry.id, entry.group);
    this.playBark(entry.bark);
    pumpMissions();
    return true;
  }

  private isAvailable(entry: Interactable): boolean {
    if (entry.requiresMission) {
      const state = missionRuntime().stateOf(entry.requiresMission);
      if (state !== 'active' && state !== 'complete') return false;
    }
    if (entry.requiresFlags && entry.requiresFlags.length > 0 && entry.kind !== 'door') {
      if (!this.hasRequiredFlags(entry)) return false;
    }
    return true;
  }

  private hasRequiredFlags(entry: Interactable): boolean {
    const flags = useFlagStore.getState().flags;
    return (entry.requiresFlags ?? []).every((flag) => Boolean(flags[flag]));
  }

  private inRange(entry: Interactable): boolean {
    const dx = entry.position[0] - this.player.position.x;
    const dz = entry.position[2] - this.player.position.z;
    return Math.hypot(dx, dz) <= entry.radius;
  }

  private playBark(barkId: string | undefined): void {
    if (!barkId) return;
    const line = this.content.barks.find((bark) => bark.id === barkId);
    if (!line) return;
    useNpcStore.getState().pushBark({
      key: `${WORLD_BARK_ID}:${barkId}:${Date.now()}`,
      npcId: WORLD_BARK_ID,
      text: line.text,
      at: performance.now(),
    });
  }

  /** §8.3 tracker: current mission, up to three objectives, distance if known. */
  private updateTracker(): void {
    const runtime = missionRuntime();
    const active = runtime
      .activeMissions()
      .sort((a, b) => (a.category === 'main' ? -1 : 1) - (b.category === 'main' ? -1 : 1));
    // §8.5: a tracked mission wins; otherwise the main line is the default.
    const trackedId = useMissionStore.getState().trackedMissionId;
    const tracked = trackedId ? active.find((entry) => entry.id === trackedId) : undefined;
    const mission = tracked ?? active[0];
    const ui = useMissionStore.getState();

    if (!mission) {
      if (this.trackerKey !== '') {
        ui.clearTracker();
        this.trackerKey = '';
      }
      return;
    }

    const current = runtime.currentObjective(mission.id);
    const objectiveIndex = current ? mission.objectives.indexOf(current.objective) : -1;
    const visible = mission.objectives.slice(
      Math.max(0, objectiveIndex),
      Math.max(0, objectiveIndex) + 3,
    );
    const objectives = visible.map((objective) => ({
      id: objective.id,
      text: objective.text,
      state: runtime.objectiveStateOf(mission.id, objective.id),
    }));

    const distance = current ? this.distanceTo(mission, current.objective) : null;
    const distanceM = distance === null ? null : Math.round(distance);
    const key = `${mission.id}:${objectiveIndex}:${distanceM}:${objectives
      .map((objective) => `${objective.id}=${objective.state}`)
      .join(',')}`;
    if (key === this.trackerKey) return;
    this.trackerKey = key;
    ui.setTracker({
      missionId: mission.id,
      title: mission.title,
      objectives,
      distanceM,
      distanceTarget: distance === null ? null : current?.objective.target ?? null,
    });
  }

  private distanceTo(mission: MissionDef, objective: MissionObjectiveDef): number | null {
    const player = this.player.position;

    const location = this.content.locations.find((entry) => entry.id === objective.target);
    if (location) {
      if (location.zone !== this.zone.id) return null;
      const [[minX, minZ], [maxX, maxZ]] = location.bounds;
      return Math.hypot((minX + maxX) / 2 - player.x, (minZ + maxZ) / 2 - player.z);
    }

    const npc = this.content.npcs.find((entry) => entry.id === objective.target);
    if (npc) {
      if (npc.zone !== this.zone.id) return null;
      return Math.hypot(npc.position[0] - player.x, npc.position[2] - player.z);
    }

    const interactable = this.content.interactables.find(
      (entry) => entry.grantsItem === objective.target || entry.id === objective.target,
    );
    if (interactable) {
      if (interactable.zone !== this.zone.id) return null;
      return Math.hypot(interactable.position[0] - player.x, interactable.position[2] - player.z);
    }

    void mission;
    return null;
  }
}
