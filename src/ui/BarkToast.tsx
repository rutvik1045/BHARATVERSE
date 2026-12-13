// GDD §8.13 / §7.5 — one bark line at a time, bottom-centre, auto-dismiss.
import { useEffect, useState } from 'react';

import { useNpcStore, type BarkLine } from '../store/useNpcStore';

const VISIBLE_MS = 5200;

export function BarkToast() {
  const barks = useNpcStore((state) => state.barks);
  const latest = barks[barks.length - 1];
  const [visible, setVisible] = useState<BarkLine | null>(null);

  useEffect(() => {
    if (!latest) return;
    setVisible(latest);
    const id = window.setTimeout(() => setVisible(null), VISIBLE_MS);
    return () => window.clearTimeout(id);
  }, [latest]);

  if (!visible) return null;

  return (
    <div className="bark-toast" role="status">
      <span className="bark-toast__quote">“{visible.text}”</span>
    </div>
  );
}
