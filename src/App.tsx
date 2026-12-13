import { useEffect } from 'react';

import { loadBundle, textureStats } from './game/assets/assetLoader';
import { GameCanvas } from './game/GameCanvas';
import { zoneById } from './utils/contentSchema';
import { useAssetStore } from './store/useAssetStore';
import { useSettingsStore } from './store/useSettingsStore';
import { useTimeStore } from './store/useTimeStore';
import { useUiStore } from './store/useUiStore';
import { useCombatStore } from './game/combat/combatStore';
import { BarkToast } from './ui/BarkToast';
import { DevOverlay } from './ui/DevOverlay';
import { DialogueOverlay } from './ui/DialogueOverlay';
import { GameOverOverlay } from './ui/GameOverOverlay';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { Hud } from './ui/Hud';
import { AudioController } from './game/audio/AudioController';
import { LoadingScreen } from './ui/LoadingScreen';
import { MenuScreen } from './ui/MenuScreen';
import { MissionBanner } from './ui/MissionBanner';
import { GamePanels } from './ui/GamePanels';
import { VirtualJoystick } from './ui/VirtualJoystick';

const MAX_ANISOTROPY = 8;

export function App() {
  const screen = useUiStore((state) => state.screen);
  const paused = useUiStore((state) => state.paused);
  const activeZone = useUiStore((state) => state.activeZone);
  const pendingZone = useUiStore((state) => state.pendingZone);
  const devOverlay = useUiStore((state) => state.devOverlay);
  const gameOver = useCombatStore((state) => state.gameOver);
  const showOverlaySetting = useSettingsStore((state) => state.showDevOverlay);
  const uiScale = useSettingsStore((state) => state.uiScale);
  const showHud = useSettingsStore((state) => state.showHud);
  const highContrast = useSettingsStore((state) => state.highContrast);
  const postFx = useSettingsStore((state) => state.postFx);
  const reducedMotion = useSettingsStore((state) => state.reducedMotion);
  const timeOfDay = useTimeStore((state) => state.timeOfDay);

  // Real bundle loading with determinate progress (§8.10 / §13.6).
  useEffect(() => {
    if (screen !== 'loading' || !pendingZone) return;
    let cancelled = false;
    const assets = useAssetStore.getState();
    assets.begin('Preparing core palette');

    const run = async () => {
      try {
        const zone = zoneById(pendingZone);
        await loadBundle(
          'bundle_core',
          (report) => {
            if (!cancelled) {
              useAssetStore.getState().update(report.loaded, report.total, report.label);
            }
          },
          MAX_ANISOTROPY,
        );
        await loadBundle(
          zone.bundle,
          (report) => {
            if (!cancelled) {
              useAssetStore
                .getState()
                .update(report.loaded, report.total, `${zone.name} — ${report.label}`);
            }
          },
          MAX_ANISOTROPY,
        );
        const stats = textureStats();
        useAssetStore.getState().complete(stats.count, stats.megabytes);
        if (!cancelled) useUiStore.getState().finishLoad();
      } catch (error) {
        useAssetStore
          .getState()
          .fail(error instanceof Error ? error.message : String(error));
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [screen, pendingZone]);

  return (
    <div
      className={`app${highContrast ? ' is-contrast' : ''}${reducedMotion ? ' is-reduced-motion' : ''}`}
      data-screen={screen}
      style={{ ['--ui-scale' as string]: String(uiScale) }}
    >
      <AudioController />
      {screen === 'menu' && <MenuScreen />}
      {screen === 'loading' && <LoadingScreen />}

      {screen === 'game' && (
        <div className={`game-shell${paused ? ' is-paused' : ''}`}>
          <ErrorBoundary label="Game scene">
            <GameCanvas zoneId={activeZone} />
          </ErrorBoundary>
          {postFx && <div className={`grade grade--${timeOfDay}`} aria-hidden="true" />}
          {!paused && !gameOver && showHud && <Hud />}
          {!paused && !gameOver && <BarkToast />}
          {!paused && !gameOver && <MissionBanner />}
          <GamePanels />
          {gameOver && <GameOverOverlay />}
          <DialogueOverlay />
          <VirtualJoystick />
        </div>
      )}

      {(devOverlay || showOverlaySetting) && screen === 'game' && <DevOverlay />}
    </div>
  );
}
