// @vitest-environment jsdom
// §8.3 / §11.1 — the touch UI as it actually renders: spec-sized targets,
// contextual interact, mirrored layout, disabled block, and the events the game
// listens for.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TouchControls } from '../TouchControls';
import { TOUCH_SPEC, touchLayout } from './layout';
import { useNpcStore } from '../../store/useNpcStore';
import { usePlayerStore } from '../../store/usePlayerStore';
import { useSettingsStore } from '../../store/useSettingsStore';

const initialSettings = useSettingsStore.getState();

function mockCoarse(coarse: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('coarse') ? coarse : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  mockCoarse(true);
  useNpcStore.setState({ prompt: null });
  usePlayerStore.setState({ stamina: 100, staminaMax: 100 });
  useSettingsStore.setState({ ...initialSettings, mirrorTouch: false });
});

afterEach(cleanup);

describe('touch controls (§8.3)', () => {
  it('shows the stick and the four always-on targets on a coarse pointer', () => {
    render(<TouchControls />);
    expect(screen.getByRole('application', { name: 'Movement joystick' })).toBeTruthy();
    for (const label of ['Attack', 'Jump', 'Dodge', 'Block']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: /Talk/ })).toBeNull();
  });

  it('renders nothing on a fine pointer', () => {
    mockCoarse(false);
    const { container } = render(<TouchControls />);
    expect(container.innerHTML).toBe('');
  });

  it('sizes every target from the spec, not from CSS defaults', () => {
    render(<TouchControls />);
    const attack = screen.getByRole('button', { name: 'Attack' });
    expect(attack.style.width).toBe(`${TOUCH_SPEC.attack}px`);
    expect(attack.style.height).toBe(`${TOUCH_SPEC.attack}px`);
    const block = screen.getByRole('button', { name: 'Block' });
    expect(block.style.width).toBe(`${TOUCH_SPEC.block}px`);
  });

  it('places the cluster where the layout maths says it should be', () => {
    render(<TouchControls />);
    const expected = touchLayout({ width: window.innerWidth, height: window.innerHeight });
    const attackExpected = expected.buttons.find((button) => button.id === 'attack');
    const attack = screen.getByRole('button', { name: 'Attack' });
    expect(attack.style.left).toBe(
      `${(attackExpected?.cx ?? 0) - (attackExpected?.size ?? 0) / 2}px`,
    );
    expect(attack.style.top).toBe(
      `${(attackExpected?.cy ?? 0) - (attackExpected?.size ?? 0) / 2}px`,
    );
  });

  it('emits the window events the input bridge listens for', () => {
    const heard: string[] = [];
    const listen = (type: string) => {
      window.addEventListener(type, () => heard.push(type));
    };
    ['bv-attack', 'bv-jump', 'bv-dodge', 'bv-block-start', 'bv-block-end'].forEach(listen);

    render(<TouchControls />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Attack' }));
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Jump' }));
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Dodge' }));
    const block = screen.getByRole('button', { name: 'Block' });
    fireEvent.pointerDown(block);
    fireEvent.pointerUp(block);

    expect(heard).toEqual(['bv-attack', 'bv-jump', 'bv-dodge', 'bv-block-start', 'bv-block-end']);
  });

  it('shows Talk only while a prompt exists, and names the target', () => {
    useNpcStore.setState({
      prompt: { name: 'Bhavna', verb: 'Talk', x: 0, y: 0, z: 0 },
    });
    render(<TouchControls />);
    expect(screen.getByRole('button', { name: 'Talk to Bhavna' })).toBeTruthy();
  });

  it('mirrors the stick to the right side when the option is on', () => {
    useSettingsStore.setState({ mirrorTouch: true });
    render(<TouchControls />);
    const stick = screen.getByRole('application', { name: 'Movement joystick' });
    const left = Number.parseFloat(stick.style.left);
    expect(left).toBeGreaterThan(window.innerWidth / 2);
  });

  it('disables Block at zero stamina and marks the winded state', () => {
    usePlayerStore.setState({ stamina: 0, staminaMax: 100 });
    const { container } = render(<TouchControls />);
    expect(screen.getByRole('button', { name: 'Block' })).toHaveProperty('disabled', true);
    expect((container.querySelector('.touch-controls') as HTMLElement).dataset.winded).toBe('true');
  });

  it('floats the stick to the thumb anywhere in the lower quadrant', () => {
    const { container } = render(<TouchControls />);
    const root = container.querySelector('.touch-controls') as HTMLElement;
    const stick = screen.getByRole('application', { name: 'Movement joystick' });
    const restLeft = Number.parseFloat(stick.style.left);

    const heard: { x: number; z: number }[] = [];
    window.addEventListener('bv-joystick-move', (event) => {
      heard.push((event as CustomEvent<{ x: number; z: number }>).detail);
    });

    fireEvent.pointerDown(root, { pointerId: 7, clientX: 60, clientY: window.innerHeight - 120 });
    expect(stick.dataset.floating).toBe('true');
    const floatedLeft = Number.parseFloat(stick.style.left);
    expect(floatedLeft).toBeCloseTo(60 - TOUCH_SPEC.stick / 2, 5);
    expect(floatedLeft).not.toBeCloseTo(restLeft, 5);
    expect(heard[0]).toEqual({ x: 0, z: 0 });

    fireEvent.pointerMove(root, { pointerId: 7, clientX: 80, clientY: window.innerHeight - 140 });
    expect(heard.at(-1)?.x).toBeGreaterThan(0);
    expect(heard.at(-1)?.z).toBeGreaterThan(0);

    fireEvent.pointerUp(root, { pointerId: 7 });
    expect(stick.dataset.floating).toBe('false');
    expect(Number.parseFloat(stick.style.left)).toBeCloseTo(restLeft, 5);
  });

  it('does not move the stick when a thumb lands on an action button', () => {
    render(<TouchControls />);
    const stick = screen.getByRole('application', { name: 'Movement joystick' });
    const restLeft = stick.style.left;
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Attack' }), {
      pointerId: 3,
      clientX: 320,
      clientY: 700,
    });
    expect(stick.style.left).toBe(restLeft);
    expect(stick.dataset.floating).toBe('false');
  });

  it('locks a target out for a moment so one thumb cannot double-queue', () => {
    render(<TouchControls />);
    const attack = screen.getByRole('button', { name: 'Attack' });
    const heard: string[] = [];
    window.addEventListener('bv-attack', () => heard.push('attack'));

    fireEvent.pointerDown(attack);
    fireEvent.pointerDown(attack);
    expect(heard).toHaveLength(1);
    expect(attack.className).toContain('is-cooling');
  });
});
