// Builds the immutable view of the game that the audio planner reads. One place,
// so the menu, the game loop and tests all describe "what is happening" the same
// way.
import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useMissionStore } from '../../store/useMissionStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useTimeStore } from '../../store/useTimeStore';
import { useUiStore } from '../../store/useUiStore';
import { getContent, zoneById } from '../../utils/contentSchema';
import { currentCombatDirector } from '../combat/combatSession';
import { useDialogueStore } from '../dialogue/dialogueStore';
import { playerRuntime } from '../runtime';
import type { AudioSnapshot } from './audioPlan';
import { surfaceAt } from './surface';

const COMBAT_MUSIC_RADIUS = 30;

/** Combat music starts when a live hostile is committed within 30 m. */
function combatActive(): boolean {
  const director = currentCombatDirector();
  if (!director) return false;
  return director.enemies.some((enemy) => {
    if (!enemy.brain.alive || !enemy.brain.inCombat) return false;
    const dx = enemy.position.x - playerRuntime.position.x;
    const dz = enemy.position.z - playerRuntime.position.z;
    return Math.hypot(dx, dz) <= COMBAT_MUSIC_RADIUS;
  });
}

// The surface under the feet changes slowly; sampling it at 4 Hz is plenty and
// keeps a prop scan off the 30 Hz logic tick.
import type { SurfaceTag } from './audioPlan';

let surfaceCache: { key: string; value: SurfaceTag; expiresAt: number } = {
  key: '',
  value: 'stone',
  expiresAt: 0,
};

function currentSurface(zoneId: string, x: number, z: number, feetY: number) {
  const key = `${zoneId}:${Math.round(x * 2)}:${Math.round(z * 2)}:${Math.round(feetY * 2)}`;
  if (surfaceCache.key === key) return surfaceCache.value;
  if (typeof performance !== 'undefined' && performance.now() < surfaceCache.expiresAt) {
    return surfaceCache.value;
  }
  let surface = surfaceCache.value;
  try {
    surface = surfaceAt(zoneById(zoneId), x, z, feetY);
  } catch {
    // Unknown zone (menu, loading) keeps the last surface.
  }
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  surfaceCache = { key, value: surface, expiresAt: now + 250 };
  return surface;
}

export function resetAudioSnapshotCache(): void {
  surfaceCache = { key: '', value: 'stone', expiresAt: 0 };
}

export function buildAudioSnapshot(zoneId?: string): AudioSnapshot {
  const ui = useUiStore.getState();
  const mission = useMissionStore.getState();
  const player = usePlayerStore.getState();
  const inventory = useInventoryStore.getState();
  const zone = zoneId ?? ui.activeZone;
  const items = Object.values(inventory.items).reduce((sum, qty) => sum + qty, 0);
  void useFlagStore;

  return {
    screen: ui.screen,
    zone,
    timeOfDay: useTimeStore.getState().timeOfDay,
    paused: ui.paused || ui.panel !== 'none',
    dialogueOpen: useDialogueStore.getState().open,
    combatActive: combatActive(),
    speed: playerRuntime.speed,
    grounded: playerRuntime.grounded,
    locomotion: playerRuntime.state,
    surface: currentSurface(zone, playerRuntime.position.x, playerRuntime.position.z, playerRuntime.feetY),
    level: player.level,
    coins: inventory.coins,
    itemCount: items,
    missionTitle: mission.title,
    bannerKind: mission.banner?.kind ?? null,
    bannerTitle: mission.banner?.title ?? '',
  };
}

/** Only used by tests/diagnostics: the content the snapshot reads from. */
export function audioSnapshotSources() {
  return { missions: getContent().missions.length };
}
