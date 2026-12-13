// Recomputes the world prompt each tick from the ranked providers (mission
// interactables + NPCs) and routes the E key to the same winner.
import { useNpcStore } from '../../store/useNpcStore';
import { bestCandidate, type InteractionCandidate } from './interactionTypes';
import type { MissionDirector } from '../missions/missionDirector';
import type { NpcDirector } from '../npc/npcDirector';
import { isDialogueOpen } from '../dialogue/dialogueController';

export class InteractionCoordinator {
  private promptKey: string | null = null;

  constructor(
    private readonly npcs: NpcDirector,
    private readonly missions: MissionDirector,
  ) {}

  candidates(): InteractionCandidate[] {
    return [...this.missions.candidates(), ...this.npcs.candidates()];
  }

  step(): void {
    const store = useNpcStore.getState();
    if (isDialogueOpen()) {
      if (this.promptKey !== null || store.prompt) this.clearPrompt();
      return;
    }
    const best = bestCandidate(this.candidates());
    if (!best) {
      if (this.promptKey !== null || store.prompt) this.clearPrompt();
      return;
    }
    const key = `${best.id}:${best.verb}`;
    if (key === this.promptKey) return;
    this.promptKey = key;
    store.setPrompt({
      npcId: best.kind === 'npc' ? best.id : undefined,
      worldId: best.kind === 'npc' ? undefined : best.id,
      kind: best.kind,
      name: best.name,
      verb: best.verb,
      x: best.x,
      y: best.y,
      z: best.z,
    });
  }

  /** E key: mission targets win ties, matching the prompt ladder. */
  interact(): boolean {
    const best = bestCandidate(this.candidates());
    if (!best) return false;
    if (this.missions.handles(best.id)) return this.missions.interact(best.id);
    if (best.kind === 'npc') return this.npcs.interact();
    return false;
  }

  private clearPrompt(): void {
    this.promptKey = null;
    useNpcStore.getState().setPrompt(null);
  }
}
