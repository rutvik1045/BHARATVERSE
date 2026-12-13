// Bridge for DOM UI (game-over overlay) to reach the active scene's director
// without importing React or the R3F tree.
import { checkpointFor } from '../checkpoint';
import type { CombatDirector } from './combatDirector';

let current: CombatDirector | null = null;

export function setCombatDirector(director: CombatDirector | null): void {
  current = director;
}

/** Read-only access for save rules and HUD bridges. */
export function currentCombatDirector(): CombatDirector | null {
  return current;
}

/** Mission rewards pay into the live combat session so XP/levels stay one number. */
export function addCombatXp(amount: number): void {
  current?.combat.addXp(amount);
}

/**
 * §8.11 checkpoint restart: revive at the last checkpoint in this zone, not
 * blindly at the zone spawn, and reset the encounter.
 */
export function restartCombat(): void {
  if (!current) return;
  current.restart(checkpointFor(current.zoneId, current.spawnPoint));
}
