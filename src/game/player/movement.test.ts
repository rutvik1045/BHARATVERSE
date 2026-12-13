import { describe, expect, it } from 'vitest';

import {
  applyDeadzone,
  cameraRelativeDirection,
  classifyLocomotion,
  stepHorizontal,
  timeToTopSpeed,
  type MovementTuning,
} from './movement';

const tuning: MovementTuning = {
  walkSpeed: 2.2,
  runSpeed: 4.5,
  sprintSpeed: 7.2,
  acceleration: 18,
  deceleration: 24,
  airControl: 0.35,
};

function simulate(
  direction: { x: number; z: number },
  maxSpeed: number,
  seconds: number,
  grounded = true,
  dt = 1 / 30,
) {
  let velocity = { x: 0, z: 0 };
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    velocity = stepHorizontal(velocity, direction, maxSpeed, tuning, dt, grounded);
  }
  return velocity;
}

describe('applyDeadzone (§9.4)', () => {
  it('zeroes input inside the deadzone', () => {
    const result = applyDeadzone(0.1, 0.05, 0, 0.18, 0.05);
    expect(result.x).toBe(0);
    expect(result.z).toBe(0);
  });

  it('rescales so movement starts from near zero at the edge', () => {
    const result = applyDeadzone(0.5, 0, 0, 0.18, 0.05);
    expect(result.magnitude).toBeGreaterThan(0);
    expect(result.magnitude).toBeLessThan(1);
    expect(Math.hypot(result.x, result.z)).toBeCloseTo(result.magnitude, 5);
  });

  it('applies hysteresis once moving', () => {
    const still = applyDeadzone(0.15, 0, 0, 0.18, 0.05);
    const moving = applyDeadzone(0.15, 0, 0.5, 0.18, 0.05);
    expect(still.magnitude).toBe(0);
    expect(moving.magnitude).toBeGreaterThan(0);
  });

  it('caps diagonal input to unit length', () => {
    const direction = cameraRelativeDirection(1, 1, 0);
    expect(Math.hypot(direction.x, direction.z)).toBeCloseTo(1, 5);
  });
});

describe('cameraRelativeDirection', () => {
  it('maps W to -Z when the camera yaw is zero', () => {
    const dir = cameraRelativeDirection(0, 1, 0);
    expect(dir.x).toBeCloseTo(0, 5);
    expect(dir.z).toBeCloseTo(-1, 5);
  });

  it('maps D to +X when the camera yaw is zero', () => {
    const dir = cameraRelativeDirection(1, 0, 0);
    expect(dir.x).toBeCloseTo(1, 5);
    expect(dir.z).toBeCloseTo(0, 5);
  });

  it('rotates forward with the camera (yaw +90° → -X)', () => {
    const dir = cameraRelativeDirection(0, 1, Math.PI / 2);
    expect(dir.x).toBeCloseTo(-1, 5);
    expect(dir.z).toBeCloseTo(0, 5);
  });
});

describe('stepHorizontal (§13.4)', () => {
  it('reaches run speed in runSpeed / acceleration seconds', () => {
    const expected = timeToTopSpeed(tuning, false);
    expect(expected).toBeCloseTo(0.25, 5);
    const velocity = simulate({ x: 0, z: -1 }, tuning.runSpeed, expected + 0.03);
    expect(Math.hypot(velocity.x, velocity.z)).toBeCloseTo(tuning.runSpeed, 2);
  });

  it('never overshoots the requested speed', () => {
    const velocity = simulate({ x: 0, z: -1 }, tuning.sprintSpeed, 3);
    expect(Math.hypot(velocity.x, velocity.z)).toBeLessThanOrEqual(tuning.sprintSpeed + 1e-6);
    expect(Math.hypot(velocity.x, velocity.z)).toBeCloseTo(tuning.sprintSpeed, 3);
  });

  it('decelerates to rest when input is released', () => {
    let velocity = { x: 0, z: -tuning.runSpeed };
    for (let i = 0; i < 20; i++) {
      velocity = stepHorizontal(velocity, { x: 0, z: 0 }, 0, tuning, 1 / 30, true);
    }
    expect(Math.hypot(velocity.x, velocity.z)).toBeCloseTo(0, 5);
  });

  it('accelerates slower in the air', () => {
    const grounded = simulate({ x: 1, z: 0 }, tuning.runSpeed, 0.2, true);
    const airborne = simulate({ x: 1, z: 0 }, tuning.runSpeed, 0.2, false);
    expect(Math.hypot(airborne.x, airborne.z)).toBeLessThan(Math.hypot(grounded.x, grounded.z));
  });
});

describe('classifyLocomotion', () => {
  it('reports jump while rising and fall while dropping', () => {
    expect(classifyLocomotion(0, false, 2, false, tuning)).toBe('jump');
    expect(classifyLocomotion(0, false, -2, false, tuning)).toBe('fall');
  });

  it('reports idle, run and sprint on the ground', () => {
    expect(classifyLocomotion(0, true, 0, false, tuning)).toBe('idle');
    expect(classifyLocomotion(4.5, true, 0, false, tuning)).toBe('run');
    expect(classifyLocomotion(7.2, true, 0, true, tuning)).toBe('sprint');
  });
});
