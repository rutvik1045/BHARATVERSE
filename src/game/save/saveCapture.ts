// Turns the live stores into a SaveV1 document, and back. Pure logic apart from
// the stores it reads/writes — the tests drive both directions directly.
import { useFlagStore } from '../../store/useFlagStore';
import { useInventoryStore } from '../../store/useInventoryStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTimeStore } from '../../store/useTimeStore';
import { useUiStore } from '../../store/useUiStore';
import { createSave, type SaveV1 } from '../../utils/saveSchema';
import { getContent } from '../../utils/contentSchema';
import { currentCheckpoint, setCheckpoint } from '../checkpoint';
import { missionRuntime } from '../missions/missionSession';
import { playClock } from './playClock';
import { missionSnapshotFromSave } from './missionSnapshotFromSave';
import { setPendingRestore } from './pendingRestore';
import { restoreMissionSnapshot, missionSaveFragment } from '../missions/missionSession';

export const SAVE_CHAPTER = 'slice-1';

function settingsForSave(): Record<string, unknown> {
  const state = useSettingsStore.getState();
  const {
    quality,
    autoTier,
    mirrorTouch,
    renderScale,
    shadows,
    sensitivity,
    sensitivityY,
    invertY,
    sprintToggle,
    blockToggle,
    reducedMotion,
    screenShake,
    subtitles,
    subtitleSize,
    typewriterSpeed,
    uiScale,
    highContrast,
    showHud,
    showMissionTracker,
    showMissionDistances,
    cameraAssist,
    master,
    music,
    sfx,
    ambience,
    ui,
    assistMode,
    showDevOverlay,
    antialias,
    postFx,
  } = state;
  return {
    quality,
    autoTier,
    mirrorTouch,
    renderScale,
    shadows,
    sensitivity,
    sensitivityY,
    invertY,
    sprintToggle,
    blockToggle,
    reducedMotion,
    screenShake,
    subtitles,
    subtitleSize,
    typewriterSpeed,
    uiScale,
    highContrast,
    showHud,
    showMissionTracker,
    showMissionDistances,
    cameraAssist,
    master,
    music,
    sfx,
    ambience,
    ui,
    assistMode,
    showDevOverlay,
    antialias,
    postFx,
  };
}

export function captureSave(): SaveV1 {
  const player = usePlayerStore.getState();
  const inventory = useInventoryStore.getState();
  const checkpoint = currentCheckpoint();
  const zone = useUiStore.getState().activeZone;

  const discovered = Object.keys(useFlagStore.getState().flags)
    .filter((flag) => flag.startsWith('location:'))
    .map((flag) => flag.slice('location:'.length))
    .sort();

  return createSave({
    playtimeSec: playClock.seconds(),
    chapter: SAVE_CHAPTER,
    zone,
    timeOfDay: useTimeStore.getState().timeOfDay,
    player: {
      pos: [player.pos[0], player.pos[1], player.pos[2]],
      rotY: 0,
      hp: player.hp,
      hpMax: player.hpMax,
      stamina: player.stamina,
      level: player.level,
      xp: player.xp,
      xpToNext: player.xpToNext,
      coins: inventory.coins,
    },
    inventory: Object.entries(inventory.items).map(([id, qty]) => ({ id, qty })),
    missions: missionSaveFragment(),
    locationsDiscovered: discovered,
    flags: { ...useFlagStore.getState().flags },
    settings: settingsForSave(),
    checkpoint: {
      id: checkpoint?.zoneId ?? zone,
      respawnPos: checkpoint?.pos ?? [player.pos[0], player.pos[1], player.pos[2]],
    },
  });
}

/** Applies a save to the stores and stages the scene payload. */
export function applySave(save: SaveV1): void {
  useFlagStore.getState().clear();
  for (const [flag, value] of Object.entries(save.flags)) {
    if (value) useFlagStore.getState().setFlag(flag);
  }

  useInventoryStore.getState().reset();
  for (const entry of save.inventory) useInventoryStore.getState().addItem(entry.id, entry.qty);
  useInventoryStore.getState().addCoins(save.player.coins);

  useTimeStore.getState().setTimeOfDay(save.timeOfDay);
  setCheckpoint(save.checkpoint.id, [
    save.checkpoint.respawnPos[0],
    save.checkpoint.respawnPos[1],
    save.checkpoint.respawnPos[2],
  ]);

  // Restore the mission runtime from the document, including optional payouts
  // so a save made after pressing Dhanraj cannot pay 20 XP twice.
  const runtime = missionRuntime();
  restoreMissionSnapshot(
    missionSnapshotFromSave(
      runtime.missions,
      save.missions,
      save.flags,
    ),
  );

  // Settings are persisted in the save too (§8.9): a loaded run keeps its UI.
  const settings = useSettingsStore.getState();
  for (const [key, value] of Object.entries(save.settings)) {
    if (key in settings) {
      (settings.set as unknown as (key: string, value: unknown) => void)(key, value);
    }
  }

  playClock.reset(save.playtimeSec);
  setPendingRestore({
    zone: save.zone,
    pos: [save.player.pos[0], save.player.pos[1], save.player.pos[2]],
    rotY: save.player.rotY,
    hp: save.player.hp,
    hpMax: save.player.hpMax,
    stamina: save.player.stamina,
    level: save.player.level,
    xp: save.player.xp,
    playtimeSec: save.playtimeSec,
  });

  useUiStore.getState().beginLoad(save.zone);
}

/** True when the save's zone is part of the shipped content. */
export function saveZoneExists(zone: string): boolean {
  return getContent().zones.some((entry) => entry.id === zone);
}
