import { describe, expect, it } from 'vitest';

import { NpcBrain, type NpcDefinition, type NpcStepContext } from './npcBrain';

const DT = 1 / 30;

const def = (overrides: Partial<NpcDefinition> = {}): NpcDefinition => ({
  home: { x: 0, z: 0 },
  anchorFacing: 0,
  waypoints: [],
  walkSpeed: 1.2,
  observe: true,
  idleLookAroundSec: 3.5,
  ...overrides,
});

const ctx = (overrides: Partial<NpcStepContext> = {}): NpcStepContext => ({
  self: { x: 0, z: 0 },
  player: { x: 0, z: 30 },
  distanceToPlayer: 30,
  combatNearby: false,
  playerAttacking: false,
  busy: false,
  ...overrides,
});

describe('NpcBrain (§7.5)', () => {
  it('idles and looks around with a small sway', () => {
    const brain = new NpcBrain(def());
    const facings: number[] = [];
    for (let i = 0; i < 90; i += 1) {
      brain.step(DT, ctx());
      facings.push(brain.facing);
    }
    expect(brain.state).toBe('idle');
    expect(new Set(facings).size).toBeGreaterThan(1);
    expect(Math.max(...facings)).toBeLessThan(0.5);
  });

  it('walks its waypoint loop and pauses on arrival', () => {
    const brain = new NpcBrain(def({ waypoints: [{ x: 0, z: 0 }, { x: 2, z: 0 }] }));
    const first = brain.step(DT, ctx({ self: { x: 0, z: 0 } }));
    expect(first).toHaveLength(0);
    // Standing on waypoint 0 advances the index and pauses.
    expect(brain.state).toBe('idle');

    // Wait out the arrival pause, then walk toward the next waypoint.
    for (let i = 0; i < 30; i += 1) brain.step(DT, ctx({ self: { x: 0, z: 0 } }));
    brain.step(DT, ctx({ self: { x: 1, z: 0 } }));
    expect(brain.state).toBe('walk');
    expect(brain.move).not.toBeNull();
    expect(brain.move!.x).toBeCloseTo(1, 5);
  });

  it('turns to face the player inside the observe range', () => {
    const brain = new NpcBrain(def());
    brain.step(DT, ctx({ player: { x: 2, z: 2 }, distanceToPlayer: 2.8 }));
    expect(brain.state).toBe('observe');
    expect(brain.facing).toBeCloseTo(Math.atan2(-2, -2), 5);
  });

  it('barks a greeting once per approach', () => {
    const brain = new NpcBrain(def());
    const events = brain.step(DT, ctx({ player: { x: 0, z: 3 }, distanceToPlayer: 3 }));
    expect(events.map((e) => e.type === 'bark' && e.key)).toEqual(['idle']);

    brain.step(DT, ctx({ player: { x: 0, z: 3 }, distanceToPlayer: 3 }));
    const again = brain.step(DT, ctx({ player: { x: 0, z: 3 }, distanceToPlayer: 3 }));
    expect(again).toHaveLength(0);
  });

  it('reacts to nearby combat on a 20 s cooldown', () => {
    const brain = new NpcBrain(def());
    const first = brain.step(DT, ctx({ combatNearby: true }));
    expect(first.map((e) => e.type === 'bark' && e.key)).toEqual(['combatNearby']);

    const second = brain.step(DT, ctx({ combatNearby: true }));
    expect(second).toHaveLength(0);

    for (let i = 0; i < 20 * 30; i += 1) brain.step(DT, ctx({ combatNearby: false }));
    const third = brain.step(DT, ctx({ combatNearby: true }));
    expect(third).toHaveLength(1);
  });

  it('tells the player to stop when a blade is swung next to it', () => {
    const brain = new NpcBrain(def());
    const events = brain.step(
      DT,
      ctx({ player: { x: 0, z: 1.5 }, distanceToPlayer: 1.5, playerAttacking: true }),
    );
    expect(events.map((e) => e.type === 'bark' && e.key)).toEqual(['stop']);
    expect(brain.state).toBe('observe');
  });

  it('holds still while in dialogue', () => {
    const brain = new NpcBrain(def({ waypoints: [{ x: 0, z: 0 }, { x: 4, z: 0 }] }));
    brain.step(DT, ctx({ self: { x: 2, z: 0 }, busy: true }));
    expect(brain.state).toBe('busy');
    expect(brain.move).toBeNull();
  });
});
