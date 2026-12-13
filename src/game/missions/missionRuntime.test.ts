// §7.6 mission runtime — conditions, ordering, exactly-once rewards, save shape.
import { describe, expect, it } from 'vitest';

import {
  MissionRuntime,
  evalCondition,
  type MissionDef,
  type MissionWorld,
} from './missionRuntime';

const LOCATIONS = [
  {
    id: 'POI_A',
    name: 'A',
    zone: 'Z1',
    bounds: [[-2, -2], [2, 2]] as [[number, number], [number, number]],
  },
  {
    id: 'POI_PIER',
    name: 'Pier',
    zone: 'Z1',
    bounds: [[-4, -9], [4, -3]] as [[number, number], [number, number]],
  },
];

const world = (overrides: Partial<MissionWorld> = {}): MissionWorld => ({
  flags: {},
  items: {},
  timeOfDay: 'day',
  ...overrides,
});

const mission = (overrides: Partial<MissionDef> = {}): MissionDef => ({
  id: 'M1',
  title: 'Test Run',
  category: 'main',
  giver: 'NPC_X',
  startCondition: { flag: 'start' },
  objectives: [
    { id: 'O1', text: 'Reach A', type: 'reach', target: 'POI_A', completeWhen: { flag: 'a_reached' } },
    { id: 'O2', text: 'Talk to X', type: 'talk', target: 'NPC_X', completeWhen: { flag: 'x_talked' } },
  ],
  optional: [],
  failCondition: null,
  rewards: { xp: 100, coins: 10, items: ['ITM_ONE'] },
  prerequisites: [],
  npcs: ['NPC_X'],
  location: 'POI_A',
  designNote: 'test',
  ...overrides,
});

describe('condition grammar (§7.6)', () => {
  it('reads flags, item counts and the time window', () => {
    expect(evalCondition({ flag: 'f' }, world({ flags: { f: true } }))).toBe(true);
    expect(evalCondition({ flag: 'f' }, world())).toBe(false);
    expect(evalCondition({ item: 'ITM_A', min: 2 }, world({ items: { ITM_A: 2 } }))).toBe(true);
    expect(evalCondition({ item: 'ITM_A', min: 2 }, world({ items: { ITM_A: 1 } }))).toBe(false);
    expect(evalCondition({ timeOfDay: 'dusk' }, world({ timeOfDay: 'dusk' }))).toBe(true);
    expect(evalCondition({ timeOfDay: 'dusk' }, world())).toBe(false);
  });

  it('composes with all / any / not and fails closed on empty input', () => {
    const w = world({ flags: { a: true }, items: { ITM_X: 1 } });
    expect(evalCondition({ all: [{ flag: 'a' }, { item: 'ITM_X' }] }, w)).toBe(true);
    expect(evalCondition({ all: [{ flag: 'a' }, { flag: 'b' }] }, w)).toBe(false);
    expect(evalCondition({ any: [{ flag: 'b' }, { item: 'ITM_X' }] }, w)).toBe(true);
    expect(evalCondition({ not: { flag: 'b' } }, w)).toBe(true);
    expect(evalCondition(null, w)).toBe(false);
    expect(evalCondition({}, w)).toBe(false);
  });
});

describe('mission runtime', () => {
  it('starts only when the start condition is met', () => {
    const runtime = new MissionRuntime([mission()], LOCATIONS);
    expect(runtime.update(world())).toHaveLength(0);
    expect(runtime.stateOf('M1')).toBe('locked');

    const events = runtime.update(world({ flags: { start: true } }));
    expect(events[0]).toEqual({ type: 'missionStarted', missionId: 'M1' });
    expect(runtime.stateOf('M1')).toBe('active');
    expect(runtime.objectiveStateOf('M1', 'O1')).toBe('active');
    expect(runtime.objectiveStateOf('M1', 'O2')).toBe('locked');
  });

  it('walks objectives in order and pays rewards exactly once', () => {
    const runtime = new MissionRuntime([mission()], LOCATIONS);
    runtime.update(world({ flags: { start: true } }));

    const first = runtime.update(world({ flags: { start: true, a_reached: true } }));
    expect(first.map((event) => event.type)).toEqual(['objectiveComplete']);
    expect(runtime.objectiveStateOf('M1', 'O2')).toBe('active');

    const second = runtime.update(world({ flags: { start: true, a_reached: true, x_talked: true } }));
    expect(second.map((event) => event.type)).toEqual(['objectiveComplete', 'missionComplete']);
    const complete = second[1];
    if (complete.type !== 'missionComplete') throw new Error('expected completion');
    expect(complete.rewards).toEqual({ xp: 100, coins: 10, items: ['ITM_ONE'] });

    // Same world, one more pass: nothing re-fires and no reward is re-granted.
    expect(runtime.update(world({ flags: { start: true, a_reached: true, x_talked: true } }))).toEqual([]);
    expect(runtime.snapshot().rewardsGranted).toEqual(['M1']);
  });

  it('honours optional objectives once and prerequisites for the next mission', () => {
    const next = mission({
      id: 'M2',
      title: 'Next',
      prerequisites: ['M1'],
      startCondition: { all: [{ flag: 'm1_complete' }, { timeOfDay: 'dusk' }] },
      objectives: [
        { id: 'O1', text: 'Sit', type: 'talk', target: 'NPC_X', completeWhen: { flag: 'sat' } },
      ],
      rewards: { xp: 5 },
    });
    const optional = mission({
      optional: [{ id: 'S1', text: 'Press X', xp: 20, flag: 'pressed' }],
      prerequisites: [],
    });
    const runtime = new MissionRuntime([optional, next], LOCATIONS);

    // M2 waits for M1 and for dusk.
    runtime.update(world({ flags: { start: true, m1_complete: true } }));
    expect(runtime.stateOf('M2')).toBe('locked');

    const events = runtime.update(
      world({
        flags: { start: true, a_reached: true, x_talked: true, pressed: true },
        timeOfDay: 'dusk',
      }),
    );
    const types = events.map((event) => event.type);
    expect(types).toContain('optionalComplete');
    expect(types).toContain('missionComplete');
    // The session writes `<mission>_complete`; the runtime itself stays pure.
    expect(runtime.stateOf('M2')).toBe('locked');
    runtime.update(
      world({
        flags: { m1_complete: true, start: true, a_reached: true, x_talked: true, pressed: true },
        timeOfDay: 'dusk',
      }),
    );
    expect(runtime.stateOf('M2')).toBe('active');

    // Optional payout never repeats.
    const again = runtime.update(
      world({
        flags: { m1_complete: true, start: true, a_reached: true, x_talked: true, pressed: true },
        timeOfDay: 'dusk',
      }),
    );
    expect(again.filter((event) => event.type === 'optionalComplete')).toHaveLength(0);
  });

  it('runs one main mission at a time but lets side missions overlap', () => {
    const second = mission({
      id: 'M2',
      title: 'Second main',
      objectives: [
        { id: 'O1', text: 'Sit', type: 'talk', target: 'NPC_X', completeWhen: { flag: 'sat' } },
      ],
    });
    const side = mission({
      id: 'S1',
      title: 'Side',
      category: 'side',
      objectives: [
        { id: 'O1', text: 'Sit', type: 'talk', target: 'NPC_X', completeWhen: { flag: 'sat' } },
      ],
    });
    const runtime = new MissionRuntime([mission(), second, side], LOCATIONS);
    runtime.update(world({ flags: { start: true } }));
    expect(runtime.activeMissions().map((entry) => entry.id).sort()).toEqual(['M1', 'S1']);
  });

  it('gates interactCount objectives on the count *and* the condition', () => {
    const search = mission({
      objectives: [
        {
          id: 'O1',
          text: 'Search three spots',
          type: 'interactCount',
          target: 'POI_SPOTS',
          count: 3,
          completeWhen: { item: 'ITM_CLUE' },
        },
      ],
    });
    const runtime = new MissionRuntime([search], LOCATIONS);
    runtime.update(world({ flags: { start: true } }));

    runtime.update(world({ flags: { start: true }, items: { ITM_CLUE: 1 } }), { POI_SPOTS: 1 });
    expect(runtime.stateOf('M1')).toBe('active');
    runtime.update(world({ flags: { start: true }, items: { ITM_CLUE: 1 } }), { POI_SPOTS: 2 });
    expect(runtime.stateOf('M1')).toBe('active');

    const done = runtime.update(world({ flags: { start: true }, items: { ITM_CLUE: 1 } }), {
      POI_SPOTS: 3,
    });
    expect(done.some((event) => event.type === 'missionComplete')).toBe(true);
  });

  it('exposes location flags only for the active positional objective', () => {
    const runtime = new MissionRuntime([mission()], LOCATIONS);
    expect(runtime.pendingLocationFlags()).toEqual([]);
    runtime.update(world({ flags: { start: true } }));
    expect(runtime.pendingLocationFlags()).toEqual([
      { missionId: 'M1', objectiveId: 'O1', locationId: 'POI_A', flag: 'a_reached' },
    ]);
    expect(runtime.insideLocation('POI_A', 'Z1', 0, 0)).toBe(true);
    expect(runtime.insideLocation('POI_A', 'Z1', 30, 0)).toBe(false);
    expect(runtime.insideLocation('POI_A', 'Z2', 0, 0)).toBe(false);
    expect(runtime.insideLocation('POI_NOPE', 'Z1', 0, 0)).toBe(false);
  });

  it('round-trips through the save shape without re-granting rewards', () => {
    const runtime = new MissionRuntime([mission()], LOCATIONS);
    runtime.update(world({ flags: { start: true } }));
    runtime.update(world({ flags: { start: true, a_reached: true } }));

    const snapshot = JSON.parse(JSON.stringify(runtime.snapshot()));
    expect(snapshot.objectives.M1).toEqual(['O1']);
    expect(snapshot.states.M1).toBe('active');

    const restored = new MissionRuntime([mission()], LOCATIONS);
    restored.restore(snapshot);
    expect(restored.objectiveStateOf('M1', 'O1')).toBe('complete');
    expect(restored.objectiveStateOf('M1', 'O2')).toBe('active');
    expect(restored.update(world({ flags: { start: true, a_reached: true, x_talked: true } }))
      .some((event) => event.type === 'missionComplete')).toBe(true);

    // A completed snapshot restored and re-run must not pay out again.
    const final = JSON.parse(JSON.stringify(restored.snapshot()));
    const replay = new MissionRuntime([mission()], LOCATIONS);
    replay.restore(final);
    expect(
      replay.update(world({ flags: { start: true, a_reached: true, x_talked: true } })),
    ).toEqual([]);
  });
});
