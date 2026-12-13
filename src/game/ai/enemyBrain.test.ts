import { describe, expect, it } from 'vitest';

import { getContent } from '../../utils/contentSchema';
import { EnemyBrain, type EnemyStepContext } from './enemyBrain';

const content = getContent();
const scavenger = content.frameData.enemies.E_SCAVENGER;
const dummyArchetype = content.frameData.enemies.E_TRAINING_DUMMY;
const composure = {
  limit: content.tuning.combat.staggerComposureLimit,
  windowSec: content.tuning.combat.composureWindowSec,
  multiplier: content.tuning.combat.composureMultiplier,
};
const DT = 1 / 30;

const ctx = (overrides: Partial<EnemyStepContext> = {}): EnemyStepContext => ({
  self: { x: 0, z: 0 },
  player: { x: 0, z: -2 },
  home: { x: 0, z: 0 },
  patrol: [],
  distanceToPlayer: 2,
  playerAlive: true,
  canSeePlayer: false,
  hearing: null,
  playerAttacking: false,
  attackSlotAvailable: true,
  assistCooldownMultiplier: 1,
  ...overrides,
});

const fresh = () => {
  const brain = new EnemyBrain(scavenger, composure);
  brain.reset({ x: 0, z: 0 });
  return brain;
};

/** Runs `frames` ticks and returns the states entered (deduplicated in order). */
function run(brain: EnemyBrain, frames: number, overrides: Partial<EnemyStepContext> = {}) {
  const seen: string[] = [];
  for (let i = 0; i < frames; i += 1) {
    brain.step(DT, ctx(overrides));
    if (seen[seen.length - 1] !== brain.state) seen.push(brain.state);
  }
  return seen;
}

describe('EnemyBrain patrol (§7.4)', () => {
  it('walks its waypoint loop and pauses to look around', () => {
    const brain = fresh();
    const patrol = [
      { x: 0, z: 0 },
      { x: 3, z: 0 },
    ];
    brain.step(DT, ctx({ patrol, self: { x: -1, z: 0 } }));
    expect(brain.state).toBe('patrol');
    expect(brain.move).not.toBeNull();

    let moved = 0;
    let self = { x: 0, z: 0 };
    for (let i = 0; i < 120; i += 1) {
      brain.step(DT, ctx({ patrol, self }));
      if (brain.move) {
        moved += 1;
        self = { x: self.x + brain.move.x * 0.001, z: self.z + brain.move.z * 0.001 };
      }
    }
    expect(moved).toBeGreaterThan(0);
  });

  it('shouts when it spots the player, and becomes suspicious', () => {
    const brain = fresh();
    const events = brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 10 }));
    expect(brain.state).toBe('suspicious');
    expect(events.some((event) => event.type === 'shout')).toBe(true);
  });

  it('hears a noise without seeing it and walks to the stimulus', () => {
    const brain = fresh();
    const events = brain.step(DT, ctx({ hearing: { x: 4, z: 4 } }));
    expect(brain.state).toBe('suspicious');
    expect(events.some((event) => event.type === 'shout')).toBe(false);
    expect(brain.lastKnown).toEqual({ x: 4, z: 4 });
  });

  it('engages immediately when the player is close and visible', () => {
    const brain = fresh();
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 3 }));
    expect(brain.state).toBe('suspicious');
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 3 }));
    expect(brain.state).toBe('chase');
  });

  it('suspicious → investigate → search → return → patrol', () => {
    const brain = fresh();
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 12, hearing: null }));
    expect(brain.state).toBe('suspicious');
    const states = run(brain, 30 * 26, { distanceToPlayer: 12, canSeePlayer: false });
    expect(states).toContain('investigate');
    expect(states).toContain('search');
    expect(states).toContain('returnToPatrol');
    expect(brain.state).toBe('patrol');
  });
});

describe('EnemyBrain combat (§7.4)', () => {
  it('waits in combat stance when no aggro slot is free', () => {
    const brain = fresh();
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    const events = brain.step(
      DT,
      ctx({ canSeePlayer: true, distanceToPlayer: 2, attackSlotAvailable: false }),
    );
    expect(brain.state).toBe('combatStance');
    expect(events).toHaveLength(0);
  });

  it('runs windup → active → recovery and strikes once', () => {
    const brain = fresh();
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    expect(brain.state).toBe('chase');
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    expect(brain.state).toBe('windup');

    const strikes: number[] = [];
    for (let i = 0; i < scavenger.windup; i += 1) {
      for (const event of brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }))) {
        if (event.type === 'strike') strikes.push(event.damage);
      }
    }
    expect(strikes).toEqual([scavenger.damageLight]);
    expect(brain.state).toBe('active');
  });

  it('blocks on the first defensive read of a player attack', () => {
    const brain = fresh();
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    // No aggro slot, so it holds stance and reads the player's attack; the 4th
    // defensive read engages the guard.
    let reads = 0;
    while (brain.state !== 'block' && reads < 12) {
      brain.step(
        DT,
        ctx({
          canSeePlayer: true,
          distanceToPlayer: 2,
          playerAttacking: true,
          attackSlotAvailable: false,
        }),
      );
      reads += 1;
    }
    expect(brain.state).toBe('block');
    expect(reads).toBe(4);
    expect(brain.blocking).toBe(true);
    const held = content.tuning.ai.blockHoldSec * 30;
    for (let i = 0; i < held; i += 1) brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    expect(brain.state).toBe('combatStance');
  });

  it('retreats once below 25% health', () => {
    const brain = fresh();
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    brain.hp = scavenger.hp * 0.2;
    const events = brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    expect(brain.state).toBe('retreat');
    expect(events.some((event) => event.type === 'retreat')).toBe(true);
  });

  it('interrupts any state on a hit and resists after composure stacks', () => {
    const brain = fresh();
    brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 2 }));
    expect(brain.state).toBe('suspicious');
    const killed = brain.applyHit(10, { light: scavenger.staggerLight, heavy: scavenger.staggerHeavy }, false);
    expect(killed).toBe(false);
    expect(brain.state).toBe('stagger');
    expect(brain.frame).toBe(scavenger.staggerLight);

    for (let i = 0; i < composure.limit; i += 1) {
      brain.applyHit(1, { light: 8, heavy: 12 }, false);
      brain.composureTimer = composure.windowSec;
    }
    brain.applyHit(1, { light: 8, heavy: 12 }, false);
    expect(brain.frame).toBe(Math.round(8 * composure.multiplier));
  });

  it('dies exactly once and reports the kill', () => {
    const brain = fresh();
    expect(brain.applyHit(scavenger.hp, { light: 8, heavy: 12 }, true)).toBe(true);
    expect(brain.alive).toBe(false);
    expect(brain.applyHit(10, { light: 8, heavy: 12 }, true)).toBe(false);
  });

  it('reports reach honestly', () => {
    const brain = fresh();
    expect(brain.canReach(scavenger.reach)).toBe(true);
    expect(brain.canReach(scavenger.reach + 1)).toBe(false);
  });

  it('heals on the walk home', () => {
    const brain = fresh();
    brain.hp = 20;
    brain.state = 'returnToPatrol';
    brain.frame = 0;
    for (let i = 0; i < 15; i += 1) brain.step(DT, ctx({ self: { x: 5, z: 0 } }));
    expect(brain.hp).toBeGreaterThan(20);
  });

  it('never acts when the archetype is a passive target', () => {
    const brain = new EnemyBrain(dummyArchetype, composure);
    brain.reset({ x: 0, z: 0 });
    for (let i = 0; i < 120; i += 1) {
      expect(brain.step(DT, ctx({ canSeePlayer: true, distanceToPlayer: 1 }))).toHaveLength(0);
    }
    expect(brain.state).toBe('patrol');
  });
});

describe('group alert (§7.4)', () => {
  it('wakes an idle ally without changing a fighting one', () => {
    const idle = fresh();
    idle.alertTo(3, 4);
    expect(idle.state).toBe('suspicious');
    expect(idle.lastKnown).toEqual({ x: 3, z: 4 });

    const fighting = fresh();
    fighting.state = 'chase';
    fighting.alertTo(3, 4);
    expect(fighting.state).toBe('chase');
  });
});
