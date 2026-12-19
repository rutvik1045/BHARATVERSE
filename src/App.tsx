import { Suspense, lazy, useEffect } from 'react';

import { loadBundle, textureStats } from './game/assets/assetLoader';
// §17 10.1 — the engine + physics chunk (Rapier is ~760 kB gzip) must not block
// the menu. It is fetched when the game screen mounts, behind the loading UI.
const GameCanvas = lazy(() =>
  import('./game/GameCanvas').then((module) => ({ default: module.GameCanvas })),
);
import { zoneById } from './utils/contentSchema';
import { useAssetStore } from './store/useAssetStore';
import { useSettingsStore } from './store/useSettingsStore';
import { useTimeStore } from './store/useTimeStore';
import { profileFor, tierFromSettings } from './game/perf/quality';
import { setFxCapScale } from './game/combat/fx';
import { installUnloadGuard } from './game/save/unloadGuard';
import { finishSoak, soakEnabled, startSoak } from './game/perf/soakRuntime';
import { beginTransition, markBundlesReady } from './game/perf/transitions';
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
import { QualityBenchmark } from './ui/QualityBenchmark';
import { MissionBanner } from './ui/MissionBanner';
import { GamePanels } from './ui/GamePanels';
import { TouchControls } from './ui/TouchControls';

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
  const tier = useSettingsStore(tierFromSettings);
  const profile = profileFor(tier);

  // §8.4 / §12.1 — closing the tab mid-run discards everything since the last
  // save, so the browser is asked to confirm while there is progress to lose.
  useEffect(() => installUnloadGuard(), []);

  // §19.8 soak mode: `?soak=1&minutes=30` records the session and judges it.
  // Unmounting judges what was recorded rather than discarding it: a partial
  // session is evidence too, as long as the report says it was partial.
  useEffect(() => {
    if (soakEnabled()) startSoak();
    return () => {
      finishSoak();
    };
  }, []);

  // §15.1: the quality tier scales the pooled FX budget too.
  useEffect(() => {
    setFxCapScale(profile.fxCapScale);
  }, [profile.fxCapScale]);

  // Real bundle loading with determinate progress (§8.10 / §13.6).
  useEffect(() => {
    if (screen !== 'loading' || !pendingZone) return;
    let cancelled = false;
    const assets = useAssetStore.getState();
    // §13.6 / BUG-004 — the loading half of the zone transition is timed from
    // here; the scene half closes on the first frame in `GameLoop`.
    beginTransition(pendingZone, performance.now());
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
          profile.anisotropy,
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
          profile.anisotropy,
        );
        const stats = textureStats();
        useAssetStore.getState().complete(stats.count, stats.megabytes);
        markBundlesReady(performance.now());
        if (!cancelled) useUiStore.getState().finishLoad();
      } catch (error) {
        useAssetStore.getState().fail(error instanceof Error ? error.message : String(error));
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
            <Suspense
              fallback={
                <div className="scene-loading" role="status">
                  <p className="eyebrow">Preparing scene</p>
                  <p>Loading the engine…</p>
                </div>
              }
            >
              <GameCanvas zoneId={activeZone} />
            </Suspense>
          </ErrorBoundary>
          {postFx && <div className={`grade grade--${timeOfDay}`} aria-hidden="true" />}
          {!paused && !gameOver && showHud && <Hud />}
          {!paused && !gameOver && <BarkToast />}
          {!paused && !gameOver && <MissionBanner />}
          <GamePanels />
          <QualityBenchmark />
          {gameOver && <GameOverOverlay />}
          <DialogueOverlay />
          <TouchControls />
        </div>
      )}

      {(devOverlay || showOverlaySetting) && screen === 'game' && <DevOverlay />}
    </div>
  );
}
