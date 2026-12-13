import { describe, expect, it } from 'vitest';

import { getContent } from '../../utils/contentSchema';
import { EnemyBrain, type EnemyStepContext } from './enemyBrain';

const content = getContent();
const scavenger = content.frameData.enemies.E_SCAVENGER;
const composure = {
  limit: content.tuning.combat.staggerComposureLimit,
  windowSec: content.tuning.combat.composureWindowSec,
  multiplier: content.tuning.combat.composureMultiplier,
};
const DT = 1 / 30;

const ctx = (overrides: Partial<EnemyStepContext> = {}): EnemyStepContext => ({
  distanceToPlayer: 10,
  playerAlive: true,
  assistCooldownMultiplier: 1,
  attackSlotAvailable: true,
  ...overrides,
});

const fresh = () => new EnemyBrain(scavenger, composure);

describe('EnemyBrain transitions (§7.4)', () => {
  it('acquires the player inside the aggro range', () => {
    const enemy = fresh();
    enemy.step(DT, ctx({ distanceToPlayer: 5 }));
    expect(enemy.state).toBe('chase');
  });

  it('ignores the player outside the aggro range', () => {
    const enemy = fresh();
    enemy.step(DT, ctx({ distanceToPlayer: 40 }));
    expect(enemy.state).toBe('idle');
  });

  it('waits when no aggro slot is available', () => {
    const enemy = fresh();
    enemy.step(DT, ctx({ distanceToPlayer: 2 }));
    expect(enemy.state).toBe('chase');
    enemy.step(DT, ctx({ distanceToPlayer: 2, attackSlotAvailable: false }));
    expect(enemy.state).toBe('chase');
  });

  it('runs windup → active → recovery and strikes once on the first active frame', () => {
    const enemy = fresh();
    enemy.step(DT, ctx({ distanceToPlayer: 5 })); // acquire
    enemy.step(DT, ctx({ distanceToPlayer: 2 })); // commit
    expect(enemy.state).toBe('windup');

    let strikes = 0;
    for (let i = 0; i < scavenger.windup - 1; i += 1) {
      const events = enemy.step(DT, ctx({ distanceToPlayer: 2 }));
      strikes += events.filter((event) => event.type === 'strike').length;
    }
    expect(enemy.state).toBe('windup');
    expect(strikes).toBe(0);

    const enterActive = enemy.step(DT, ctx({ distanceToPlayer: 2 }));
    expect(enemy.state).toBe('active');
    expect(enterActive.filter((event) => event.type === 'strike')).toHaveLength(1);

    const secondActiveFrame = enemy.step(DT, ctx({ distanceToPlayer: 2 }));
    expect(secondActiveFrame.filter((event) => event.type === 'strike')).toHaveLength(0);

    for (let i = 0; i < scavenger.active; i += 1) enemy.step(DT, ctx({ distanceToPlayer: 2 }));
    expect(enemy.state).toBe('recovery');

    for (let i = 0; i < scavenger.recovery; i += 1) enemy.step(DT, ctx({ distanceToPlayer: 2 }));
    expect(enemy.state).toBe('chase');
  });

  it('uses the special damage on every third attack', () => {
    const enemy = fresh();
    const strikes: number[] = [];
    while (enemy.state === 'idle') enemy.step(DT, ctx({ distanceToPlayer: 2 }));
    for (let attack = 0; attack < 3; attack += 1) {
      enemy.cooldownTimer = 0;
      while (enemy.state !== 'windup') enemy.step(DT, ctx({ distanceToPlayer: 2 }));
      while (enemy.state === 'windup') {
        for (const event of enemy.step(DT, ctx({ distanceToPlayer: 2 }))) {
          if (event.type === 'strike') strikes.push(event.damage);
        }
      }
      while (enemy.state !== 'chase') enemy.step(DT, ctx({ distanceToPlayer: 2 }));
    }
    expect(strikes).toHaveLength(3);
    expect(strikes[0]).toBe(scavenger.damageLight);
    expect(strikes[2]).toBe(scavenger.damageSpecial);
  });
});

describe('EnemyBrain damage and stagger', () => {
  it('interrupts a windup and staggers on hit', () => {
    const enemy = fresh();
    enemy.step(DT, ctx({ distanceToPlayer: 5 }));
    enemy.step(DT, ctx({ distanceToPlayer: 2 }));
    expect(enemy.state).toBe('windup');
    const killed = enemy.applyHit(10, { light: scavenger.staggerLight, heavy: scavenger.staggerHeavy }, false);
    expect(killed).toBe(false);
    expect(enemy.state).toBe('stagger');
    expect(enemy.frame).toBe(scavenger.staggerLight);
    expect(enemy.hp).toBe(scavenger.hp - 10);
  });

  it('resists once composure stacks pass the limit', () => {
    const enemy = fresh();
    for (let i = 0; i < composure.limit; i += 1) {
      enemy.applyHit(1, { light: 8, heavy: 12 }, false);
      enemy.composureTimer = composure.windowSec;
    }
    expect(enemy.frame).toBe(8);
    enemy.applyHit(1, { light: 8, heavy: 12 }, false);
    expect(enemy.frame).toBe(Math.round(8 * composure.multiplier));
  });

  it('dies exactly once and reports the kill', () => {
    const enemy = fresh();
    const killed = enemy.applyHit(scavenger.hp, { light: 8, heavy: 12 }, true);
    expect(killed).toBe(true);
    expect(enemy.alive).toBe(false);
    expect(enemy.state).toBe('dead');
    expect(enemy.applyHit(10, { light: 8, heavy: 12 }, true)).toBe(false);
  });

  it('retreats once when badly hurt', () => {
    const enemy = fresh();
    enemy.hp = scavenger.hp * 0.2;
    enemy.step(DT, ctx({ distanceToPlayer: 5 }));
    const events = enemy.step(DT, ctx({ distanceToPlayer: 5 }));
    expect(enemy.state).toBe('retreat');
    expect(events.some((event) => event.type === 'retreat')).toBe(true);
  });

  it('never acts when the archetype is a passive target', () => {
    const dummy = content.frameData.enemies.E_TRAINING_DUMMY;
    const brain = new EnemyBrain(dummy, composure);
    for (let i = 0; i < 200; i += 1) {
      const events = brain.step(DT, ctx({ distanceToPlayer: 1 }));
      expect(events).toHaveLength(0);
    }
    expect(brain.state).toBe('idle');
  });

  it('reports reach honestly', () => {
    const enemy = fresh();
    expect(enemy.canReach(scavenger.reach)).toBe(true);
    expect(enemy.canReach(scavenger.reach + 1)).toBe(false);
  });
});
