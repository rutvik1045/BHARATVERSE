// GDD §13.1 — explicit bridge. The game loop owns positions; this writes a
// small snapshot into the Zustand store at 2 Hz so HUD/menus can read it
// without a React render per frame.
import { useEffect } from 'react';

import { usePlayerStore } from '../store/usePlayerStore';
import { playerRuntime } from './runtime';

export function PlayerBridge(): null {
  useEffect(() => {
    const id = window.setInterval(() => {
      usePlayerStore.getState().update({
        pos: [playerRuntime.position.x, playerRuntime.position.y, playerRuntime.position.z],
        speed: playerRuntime.speed,
        state: playerRuntime.state,
        grounded: playerRuntime.grounded,
      });
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  return null;
}
