// Writes a preset's knobs into the settings store, and adopts a benchmark tier.
// Kept outside the store module so the store never imports the perf table.
import { clampSettings, useSettingsStore, type Quality } from '../../store/useSettingsStore';
import { presetPatch, type Tier } from './quality';

export function applyQualityPreset(tier: Quality): void {
  const state = useSettingsStore.getState();
  const target: Tier = tier === 'auto' ? state.autoTier : tier;
  useSettingsStore.setState(
    clampSettings({
      ...state,
      ...presetPatch(target),
      quality: tier,
    }),
  );
}

/** After the benchmark: store the measured tier and apply its knobs as `auto`. */
export function adoptBenchmarkTier(tier: Tier): void {
  const state = useSettingsStore.getState();
  useSettingsStore.setState(
    clampSettings({
      ...state,
      ...presetPatch(tier),
      quality: 'auto',
      autoTier: tier,
    }),
  );
}
