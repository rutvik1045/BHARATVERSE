// GDD §13.1 — explicit bridge. The game loop owns positions and combat values;
// this writes a small snapshot into Zustand at 4 Hz so the HUD can read it
// without a React render per frame.
import { useEffect } from 'react';

import { usePlayerStore } from '../store/usePlayerStore';
import type { CombatDirector } from './combat/combatDirector';
import { useCombatStore } from './combat/combatStore';
import { playerRuntime } from './runtime';

interface Props {
  director: CombatDirector;
}

export function PlayerBridge({ director }: Props): null {
  useEffect(() => {
    const write = () => {
      const combat = director.combat;
      usePlayerStore.getState().update({
        pos: [playerRuntime.position.x, playerRuntime.position.y, playerRuntime.position.z],
        speed: playerRuntime.speed,
        state: playerRuntime.state,
        grounded: playerRuntime.grounded,
        hp: Math.round(combat.hp),
        hpMax: combat.hpMax,
        stamina: Math.round(combat.stamina),
        staminaMax: combat.staminaMax,
        level: combat.level,
        xp: Math.floor(combat.xp),
        xpToNext: combat.xpToNext,
        winded: combat.winded,
        kills: useCombatStore.getState().killCount,
      });
    };
    write();
    const id = window.setInterval(write, 250);
    return () => window.clearInterval(id);
  }, [director]);

  return null;
}
