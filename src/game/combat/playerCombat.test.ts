import { describe, expect, it } from 'vitest';

import { getContent } from '../../utils/contentSchema';
import { PlayerCombat, type CombatIntent, type PlayerCombatConfig } from './playerCombat';

const content = getContent();
const DT = 1 / 30;

const config: PlayerCombatConfig = {
  moves: {
    light1: content.frameData.playerMoves.light1,
    light2: content.frameData.playerMoves.light2,
    light3: content.frameData.playerMoves.light3,
    heavy: content.frameData.playerMoves.heavy,
    sprintAttack: content.frameData.playerMoves.sprintAttack,
  },
  dodge: content.frameData.dodge,
  block: content.frameData.block,
  tuning: {
    hpMax: content.tuning.combat.hpMax,
    hpPerLevel: content.tuning.combat.hpPerLevel,
    staminaMax: content.tuning.combat.staminaMax,
    healthRegen: content.tuning.combat.healthRegen,
    healthRegenDelay: content.tuning.combat.healthRegenDelay,
    staminaRegen: content.tuning.combat.staminaRegen,
    staminaRegenDelay: content.tuning.combat.staminaRegenDelay,
    windedRecoveryThreshold: content.tuning.combat.windedRecoveryThreshold,
    inputBufferFrames: content.tuning.combat.inputBufferFrames,
    assistDamageMultiplier: content.tuning.combat.assistDamageMultiplier,
    assistCooldownMultiplier: content.tuning.combat.assistCooldownMultiplier,
    levelXpTable: content.tuning.combat.levelXpTable,
    xpSwordBonusLevel: content.tuning.combat.xpSwordBonusLevel,
  },
};

const baseIntent = (overrides: Partial<CombatIntent> = {}): CombatIntent => ({
  light: false,
  heavy: false,
  dodge: false,
  blockHeld: false,
  sprinting: false,
  moving: false,
  facingX: 0,
  facingZ: -1,
  moveX: 0,
  moveZ: 0,
  ...overrides,
});

const fresh = () => new PlayerCombat(config);

describe('PlayerCombat vitals', () => {
  it('starts idle with full health and stamina', () => {
    const combat = fresh();
    expect(combat.state).toBe('idle');
    expect(combat.hp).toBe(100);
    expect(combat.stamina).toBe(100);
    expect(combat.level).toBe(1);
  });
});

describe('attacks and frame windows', () => {
  it('spends stamina and only reports hits during the active window', () => {
    const combat = fresh();
    combat.step(DT, baseIntent({ light: true }));
    expect(combat.state).toBe('attacking');
    expect(combat.move?.id).toBe('light1');
    expect(combat.stamina).toBe(92);

    const activeFrames: number[] = [];
    for (let i = 0; i < 30; i += 1) {
      combat.step(DT, baseIntent());
      for (const event of combat.events) {
        if (event.type === 'active') activeFrames.push(combat.moveFrame);
      }
    }
    expect(activeFrames).toEqual([6, 7, 8, 9]);
    expect(combat.state).toBe('idle');
  });

  it('chains light1 into light2 inside the recovery window', () => {
    const combat = fresh();
    combat.step(DT, baseIntent({ light: true }));
    for (let frame = 1; frame <= 18; frame += 1) {
      combat.step(DT, baseIntent({ light: frame === 18 }));
      if (combat.move?.id === 'light2') break;
    }
    expect(combat.state).toBe('attacking');
    expect(combat.move?.id).toBe('light2');
    expect(combat.comboStep).toBe(2);
  });

  it('denies an attack that costs more stamina than available', () => {
    const combat = fresh();
    combat.stamina = 10;
    combat.step(DT, baseIntent({ heavy: true }));
    expect(combat.state).toBe('idle');
    expect(combat.events.some((event) => event.type === 'denied')).toBe(true);
  });

  it('locks attacks while winded until stamina recovers past 25', () => {
    const combat = fresh();
    combat.stamina = 0;
    combat.step(DT, baseIntent({ light: true }));
    expect(combat.winded).toBe(true);
    expect(combat.events.some((event) => event.type === 'denied')).toBe(true);

    // Stamina regenerates after the delay; once it passes 25 the lock lifts.
    for (let i = 0; i < 120; i += 1) combat.step(DT, baseIntent());
    expect(combat.winded).toBe(false);
    combat.step(DT, baseIntent({ light: true }));
    expect(combat.state).toBe('attacking');
  });

  it('freezes move frames during hit stop', () => {
    const combat = fresh();
    combat.step(DT, baseIntent({ light: true }));
    combat.registerHit(3);
    combat.step(DT, baseIntent());
    const frozenFrame = combat.moveFrame;
    combat.step(DT, baseIntent());
    combat.step(DT, baseIntent());
    expect(combat.moveFrame).toBe(frozenFrame);
    combat.step(DT, baseIntent());
    expect(combat.moveFrame).toBeGreaterThan(frozenFrame);
  });
});

describe('dodge', () => {
  it('grants invulnerability only on frames 3–12', () => {
    const combat = fresh();
    combat.step(DT, baseIntent({ dodge: true }));
    expect(combat.state).toBe('dodging');
    expect(combat.invulnerable).toBe(false);

    combat.step(DT, baseIntent()); // frame 1
    combat.step(DT, baseIntent()); // frame 2 — still vulnerable
    expect(combat.invulnerable).toBe(false);

    combat.step(DT, baseIntent()); // frame 3 — first i-frame
    expect(combat.invulnerable).toBe(true);
    combat.takeDamage(30);
    expect(combat.hp).toBe(100);

    while (combat.invulnerable) combat.step(DT, baseIntent());
    combat.takeDamage(10); // first vulnerable frame is 13
    expect(combat.hp).toBe(90);
  });

  it('rolls away from the facing direction when there is no stick input', () => {
    const combat = fresh();
    combat.step(DT, baseIntent({ dodge: true }));
    expect(combat.dodgeVelocity.z).toBeGreaterThan(0); // facing -Z → roll +Z
    expect(combat.dodgeVelocity.x).toBeCloseTo(0, 5);
  });

  it('charges extra stamina for a repeated dodge inside the window', () => {
    const combat = fresh();
    combat.step(DT, baseIntent({ dodge: true }));
    const firstCost = 100 - combat.stamina;
    while (combat.state === 'dodging') combat.step(DT, baseIntent());
    combat.stamina = 100;
    combat.step(DT, baseIntent({ dodge: true }));
    expect(100 - combat.stamina).toBeCloseTo(firstCost * 1.2, 5);
  });
});

describe('blocking', () => {
  it('negates damage and spends stamina per blocked hit', () => {
    const combat = fresh();
    combat.step(DT, baseIntent({ blockHeld: true }));
    expect(combat.state).toBe('blocking');
    combat.takeDamage(20);
    expect(combat.hp).toBe(100);
    expect(combat.stamina).toBe(92);
    expect(combat.events.some((event) => event.type === 'blocked')).toBe(true);
  });

  it('breaks the guard when stamina cannot pay for the hit', () => {
    const combat = fresh();
    combat.step(DT, baseIntent({ blockHeld: true }));
    combat.stamina = 2;
    combat.takeDamage(20);
    expect(combat.hp).toBe(80);
    expect(combat.events.some((event) => event.type === 'guardBreak')).toBe(true);
  });
});

describe('death and progression', () => {
  it('dies at zero health and never goes negative', () => {
    const combat = fresh();
    combat.takeDamage(150);
    expect(combat.hp).toBe(0);
    expect(combat.state).toBe('dead');
    expect(combat.events.some((event) => event.type === 'died')).toBe(true);
    combat.takeDamage(10);
    expect(combat.hp).toBe(0);
  });

  it('levels up and raises max health', () => {
    const combat = fresh();
    combat.addXp(100);
    expect(combat.level).toBe(2);
    expect(combat.xp).toBe(0);
    expect(combat.hpMax).toBe(110);
    expect(combat.hp).toBe(110);
    expect(combat.damageBonus).toBe(0);
    combat.addXp(150);
    expect(combat.level).toBe(3);
    expect(combat.damageBonus).toBe(1);
  });

  it('revives to full health on restart', () => {
    const combat = fresh();
    combat.takeDamage(150);
    combat.revive();
    expect(combat.state).toBe('idle');
    expect(combat.hp).toBe(combat.hpMax);
    expect(combat.stamina).toBe(combat.staminaMax);
  });
});
