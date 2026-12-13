// GDD §8.11 — mission start toast and completion panel. Completion never
// auto-advances: the reward summary waits for Continue.
import { useEffect } from 'react';

import { getContent } from '../utils/contentSchema';
import { useMissionStore } from '../store/useMissionStore';

export function MissionBanner() {
  const banner = useMissionStore((state) => state.banner);
  const dismiss = useMissionStore((state) => state.dismissBanner);

  useEffect(() => {
    if (!banner || banner.kind === 'complete') return;
    const id = window.setTimeout(() => dismiss(), 5000);
    return () => window.clearTimeout(id);
  }, [banner, dismiss]);

  if (!banner) return null;
  const items = (banner.items ?? []).map((id) => getContent().items.find((item) => item.id === id));
  const isComplete = banner.kind === 'complete';

  return (
    <div className={`mission-banner mission-banner--${banner.kind}`} role="status" aria-live="polite">
      <p className="eyebrow">{banner.subtitle}</p>
      <h2>{banner.title}</h2>
      {isComplete && (
        <div className="mission-banner__rewards">
          <p className="mission-banner__xp">+{banner.xp ?? 0} XP</p>
          {(banner.coins ?? 0) > 0 && <p>+{banner.coins} coins</p>}
          {items.length > 0 && (
            <ul>
              {items.map((item) =>
                item ? <li key={item.id}>{item.name}</li> : null,
              )}
            </ul>
          )}
        </div>
      )}
      <button type="button" className="btn btn--primary" onClick={dismiss}>
        {isComplete ? 'Continue' : 'Dismiss'}
      </button>
    </div>
  );
}
