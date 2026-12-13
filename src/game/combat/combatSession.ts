// Bridge for DOM UI (game-over overlay) to reach the active scene's director
// without importing React or the R3F tree.
import type { CombatDirector } from './combatDirector';

let current: CombatDirector | null = null;

export function setCombatDirector(director: CombatDirector | null): void {
  current = director;
}

export function restartCombat(): void {
  current?.restart();
}
