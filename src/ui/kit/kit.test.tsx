// @vitest-environment jsdom
// §8.12 dialog contract and §8.5 tab semantics, tested on the real components.
import { cleanup, render, screen } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';

import { Dialog } from './Dialog';
import { Tabs } from './Tabs';

afterEach(cleanup);

describe('Dialog (§8.12)', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <Dialog open={false} title="Delete" message="x" onConfirm={() => {}} onCancel={() => {}} />,
    );
    expect(container.innerHTML).toBe('');
  });

  it('focuses cancel by default and exposes dialog semantics', () => {
    render(
      <Dialog
        open
        title="Overwrite slot 1?"
        message="This cannot be undone."
        confirmLabel="Overwrite"
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(screen.getByText('Cancel'));
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('cancels on Escape and confirms on the confirm button only', () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(
      <Dialog open title="Quit" message="Progress is lost." confirmLabel="Leave" destructive onConfirm={onConfirm} onCancel={onCancel} />,
    );
    // Real browsers dispatch keys at the focused element; that is what the
    // focus trap listens for, so the test must do the same.
    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Leave'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('wraps Tab focus inside the dialog', () => {
    render(
      <Dialog open title="Delete" message="x" confirmLabel="Delete save" onConfirm={() => {}} onCancel={() => {}} />,
    );
    const cancel = screen.getByText('Cancel');
    const confirm = screen.getByText('Delete save');
    confirm.focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement).toBe(cancel);
    cancel.focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirm);
  });
});

function Harness() {
  const [active, setActive] = useState('main');
  return (
    <Tabs
      label="Mission categories"
      active={active}
      onChange={setActive}
      tabs={[
        { id: 'main', label: 'Main', badge: 1 },
        { id: 'side', label: 'Side', badge: 2 },
        { id: 'completed', label: 'Completed' },
      ]}
    />
  );
}

describe('Tabs (§8.5)', () => {
  it('marks the active tab and only it is in the tab order', () => {
    render(<Harness />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');
    expect(tabs[0].getAttribute('tabindex')).toBe('0');
    expect(tabs[1].getAttribute('tabindex')).toBe('-1');
    expect(tabs[0].textContent).toContain('1');
  });

  it('moves with arrow keys, wraps, and supports Home/End', async () => {
    render(<Harness />);
    const tabs = screen.getAllByRole('tab');
    tabs[0].focus();

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    expect(screen.getAllByRole('tab')[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getAllByRole('tab')[1], { key: 'End' });
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    expect(screen.getAllByRole('tab')[2].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getAllByRole('tab')[2], { key: 'ArrowRight' });
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    expect(screen.getAllByRole('tab')[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getAllByRole('tab')[0], { key: 'Home' });
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    expect(screen.getAllByRole('tab')[0].getAttribute('aria-selected')).toBe('true');
  });
});
