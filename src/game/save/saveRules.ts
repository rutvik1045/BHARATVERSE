// §8.4 — saving is blocked while a dialogue runs or a hostile is within 20 m.
// The pause menu asks this gate and shows the reason instead of a dead button.
import { currentCombatDirector } from '../combat/combatSession';
import { isDialogueOpen } from '../dialogue/dialogueController';
import { playerRuntime } from '../runtime';

export const SAVE_HOSTILE_RADIUS = 20;

export function saveBlockReason(): string | null {
  if (isDialogueOpen()) {
    return 'Finish the conversation first — saving is blocked mid-dialogue.';
  }
  const director = currentCombatDirector();
  if (!director) return null;
  const hostileNear = director.enemies.some((enemy) => {
    if (!enemy.brain.alive || !enemy.brain.inCombat) return false;
    const dx = enemy.position.x - playerRuntime.position.x;
    const dz = enemy.position.z - playerRuntime.position.z;
    return Math.hypot(dx, dz) <= SAVE_HOSTILE_RADIUS;
  });
  return hostileNear ? 'Hostile enemies within 20 m — break away before saving.' : null;
}
