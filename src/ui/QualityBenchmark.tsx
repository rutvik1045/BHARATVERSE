// §8.9 "Auto" — visible progress, then a confirm dialog with the measured
// numbers. Nothing is applied without the player agreeing.
import { usePerfStore } from '../game/perf/perfStore';
import { describeBenchmark } from '../game/perf/benchmark';
import { adoptBenchmarkTier } from '../game/perf/applyPreset';
import { emitCue } from '../game/audio/audioBus';
import { Dialog } from './kit/Dialog';

export function QualityBenchmark() {
  const running = usePerfStore((state) => state.running);
  const progress = usePerfStore((state) => state.progress);
  const result = usePerfStore((state) => state.result);
  const clear = usePerfStore((state) => state.clear);

  return (
    <>
      {running && (
        <div className="benchmark-pill" role="status" aria-live="polite">
          <span>Measuring frame time… {Math.round(progress * 100)}%</span>
          <div className="benchmark-pill__track">
            <div
              className="benchmark-pill__fill"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>
      )}
      <Dialog
        open={Boolean(result) && !running}
        title="Apply suggested quality?"
        message={result ? describeBenchmark(result) : ''}
        confirmLabel="Apply preset"
        cancelLabel="Keep current"
        onCancel={() => {
          emitCue('ui_close');
          clear();
        }}
        onConfirm={() => {
          if (result) adoptBenchmarkTier(result.tier);
          emitCue('mission_accept');
          clear();
        }}
      />
    </>
  );
}
