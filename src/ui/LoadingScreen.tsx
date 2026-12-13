import { useAssetStore } from '../store/useAssetStore';
import { useUiStore } from '../store/useUiStore';

const TIPS = [
  'Attacks commit. Dodges are the escape valve — that trade is the whole combat design.',
  'One landmark every hundred metres. If you are lost, the world is wrong, not you.',
  'The stone channel by the gate has not hummed in a lifetime. It hummed last night.',
];

export function LoadingScreen() {
  const { status, progress, loaded, total, label, error } = useAssetStore();
  const pendingZone = useUiStore((state) => state.pendingZone);
  const setScreen = useUiStore((state) => state.setScreen);

  if (status === 'error') {
    return (
      <div className="screen screen--centered">
        <div className="panel panel--narrow">
          <h2>Loading failed</h2>
          <p>{error}</p>
          <button type="button" className="btn" onClick={() => setScreen('menu')}>
            Back to menu
          </button>
        </div>
      </div>
    );
  }

  const percent = Math.round(progress * 100);

  return (
    <div className="screen screen--centered loading">
      <div className="loading__block">
        <p className="eyebrow">Loading {pendingZone ?? 'zone'}</p>
        <h1>Bharatverse</h1>
        <div
          className="loading__bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div className="loading__fill" style={{ width: `${percent}%` }} />
        </div>
        <p className="loading__status">
          {label || 'Preparing assets…'} · {loaded}/{total} assets · {percent}%
        </p>
        <p className="muted loading__tip">{TIPS[0]}</p>
        <p className="muted loading__note">
          Progress is driven by completed asset loads, never a timer (§8.10).
        </p>
      </div>
    </div>
  );
}
