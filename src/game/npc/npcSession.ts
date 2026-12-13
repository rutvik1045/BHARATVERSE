// Lets DOM input reach the active scene's NPC director without importing React
// or the R3F tree.
import type { NpcDirector } from './npcDirector';

let current: NpcDirector | null = null;

export function setNpcDirector(director: NpcDirector | null): void {
  current = director;
}

export function requestInteract(): boolean {
  return current?.interact() ?? false;
}

export function npcDirector(): NpcDirector | null {
  return current;
}
