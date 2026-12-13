import { describe, expect, it } from 'vitest';

import { getContent } from '../../utils/contentSchema';
import {
  applyXp,
  damageAfterAssist,
  dodgeIsComplete,
  inChainWindow,
  isDodgeInvulnerable,
  phaseForFrame,
  staggerDuration,
  targetInArc,
  windedRecovered,
  xpToNextLevel,
  type DodgeFrameData,
  type MoveFrameData,
} from './combatMath';

const content = getContent();
const light1 = content.frameData.playerMoves.light1;
const dodge = content.frameData.dodge as DodgeFrameData;

const move = (overrides: Partial<MoveFrameData> = {}): MoveFrameData => ({
  ...light1,
  ...overrides,
});

describe('phaseForFrame (§7.3 windows)', () => {
  it('splits windup / active / recovery / done exactly', () => {
    const m = move({ windup: 6, active: 4, recovery: 12 });
    const phases = Array.from({ length: 23 }, (_, frame) => phaseForFrame(m, frame));
    expect(phases.slice(0, 6).every((p) => p === 'windup')).toBe(true);
    expect(phases.slice(6, 10).every((p) => p === 'active')).toBe(true);
    expect(phases.slice(10, 22).every((p) => p === 'recovery')).toBe(true);
    expect(phases[22]).toBe('done');
  });

  it('keeps the shipped lights at 6/4/12, 5/4/13 and 7/5/16', () => {
    expect([
      content.frameData.playerMoves.light1.windup,
      content.frameData.playerMoves.light1.active,
      content.frameData.playerMoves.light1.recovery,
    ]).toEqual([6, 4, 12]);
    expect([
      content.frameData.playerMoves.light2.windup,
      content.frameData.playerMoves.light2.active,
      content.frameData.playerMoves.light2.recovery,
    ]).toEqual([5, 4, 13]);
    expect([
      content.frameData.playerMoves.light3.windup,
      content.frameData.playerMoves.light3.active,
      content.frameData.playerMoves.light3.recovery,
    ]).toEqual([7, 5, 16]);
  });
});

describe('combo chaining', () => {
  it('opens the chain at 60% of recovery and not before', () => {
    const m = move({ windup: 6, active: 4, recovery: 12, chainAtRecoveryPct: 60 });
    expect(inChainWindow(m, 17)).toBe(false);
    expect(inChainWindow(m, 18)).toBe(true);
    expect(inChainWindow(m, 21)).toBe(true);
  });

  it('never chains during windup or active frames', () => {
    const m = move({ windup: 6, active: 4, recovery: 12, chainAtRecoveryPct: 0 });
    expect(inChainWindow(m, 9)).toBe(false);
    expect(inChainWindow(m, 10)).toBe(true);
  });
});

describe('dodge i-frames (§19.3 item 4)', () => {
  it('is invulnerable exactly on frames 3–12', () => {
    const vulnerable = [] as number[];
    const invulnerable = [] as number[];
    for (let frame = 0; frame < 21; frame += 1) {
      (isDodgeInvulnerable(dodge, frame) ? invulnerable : vulnerable).push(frame);
    }
    expect(invulnerable[0]).toBe(3);
    expect(invulnerable[invulnerable.length - 1]).toBe(12);
    expect(invulnerable).toHaveLength(10);
    expect(vulnerable).not.toContain(3);
    expect(vulnerable).not.toContain(12);
  });

  it('completes after windup + i-frames + recovery', () => {
    expect(dodgeIsComplete(dodge, 20)).toBe(false);
    expect(dodgeIsComplete(dodge, 21)).toBe(true);
  });
});

describe('targetInArc', () => {
  const forwardX = 0;
  const forwardZ = -1; // facing -Z

  it('accepts a target directly ahead inside reach', () => {
    expect(targetInArc(forwardX, forwardZ, 0, -2, 2.1, 110)).toBe(true);
  });

  it('accepts targets inside the half-arc and rejects outside it', () => {
    expect(targetInArc(forwardX, forwardZ, 1, -1.7, 2.1, 110)).toBe(true);
    expect(targetInArc(forwardX, forwardZ, 2, -0.2, 2.1, 110)).toBe(false);
  });

  it('rejects targets behind the player and beyond reach', () => {
    expect(targetInArc(forwardX, forwardZ, 0, 1, 2.1, 110)).toBe(false);
    expect(targetInArc(forwardX, forwardZ, 0, -3, 2.1, 360)).toBe(false);
  });
});

describe('stamina denial and composure', () => {
  it('locks attacks until stamina is back to the winded threshold', () => {
    expect(windedRecovered(24.9, 25)).toBe(false);
    expect(windedRecovered(25, 25)).toBe(true);
  });

  it('adds stagger resistance only from the 4th stagger in the window', () => {
    expect(staggerDuration(8, 0, 3, 1.4)).toBe(8);
    expect(staggerDuration(8, 3, 3, 1.4)).toBe(11);
  });
});

describe('assist mode and vitals', () => {
  it('scales damage by the assist multiplier only when enabled', () => {
    expect(damageAfterAssist(20, true, 0.75)).toBe(15);
    expect(damageAfterAssist(20, false, 0.75)).toBe(20);
  });
});

describe('XP (§7.2)', () => {
  const table = content.tuning.combat.levelXpTable;

  it('reads the table by level', () => {
    expect(xpToNextLevel(1, table)).toBe(table[0]);
    expect(xpToNextLevel(3, table)).toBe(table[2]);
  });

  it('levels up once per threshold and carries the remainder', () => {
    expect(applyXp({ level: 1, xp: 0 }, 99, table)).toEqual({
      level: 1,
      xp: 99,
      leveledUp: false,
    });
    expect(applyXp({ level: 1, xp: 0 }, 100, table)).toEqual({ level: 2, xp: 0, leveledUp: true });
    expect(applyXp({ level: 1, xp: 90 }, 60, table)).toEqual({ level: 2, xp: 50, leveledUp: true });
  });

  it('levels more than once from one large award', () => {
    const result = applyXp({ level: 1, xp: 0 }, 260, table);
    expect(result.level).toBe(3);
    expect(result.xp).toBe(10);
    expect(result.leveledUp).toBe(true);
  });
});
