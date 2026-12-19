// @vitest-environment jsdom
// §8.12 — a failed Continue states its reason on the menu instead of looking dead.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MenuError } from './MenuError';

afterEach(cleanup);

describe('menu error surface (§8.12)', () => {
  it('stays silent without an error', () => {
    const { container } = render(<MenuError status="idle" message={null} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders the failure reason as an alert', () => {
    render(
      <MenuError
        status="error"
        message="Save slot 1 failed its checksum — the file was modified or truncated."
      />,
    );
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('checksum');
  });

  it('does not show a stale saved message as an error', () => {
    const { container } = render(<MenuError status="saved" message="Saved slot 1." />);
    expect(container.innerHTML).toBe('');
  });
});
