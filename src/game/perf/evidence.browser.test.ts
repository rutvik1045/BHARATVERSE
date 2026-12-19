// @vitest-environment jsdom
// §19.8 / §23.9 — the diagnostics button, end to end: live modules in, a JSON
// file out. jsdom has no Blob URL support, so the download is stubbed at exactly
// one seam and everything above it is the real code path.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { collectDiagnostics, downloadDiagnostics } from './evidence';
import { beginTransition, markBundlesReady, markSceneReady, resetTransitions } from './transitions';

describe('diagnostics from the running app (§23.9)', () => {
  beforeEach(() => {
    resetTransitions();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:report'),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetTransitions();
  });

  it('reports the transitions this tab actually recorded', () => {
    beginTransition('Z2_TOWN', 0);
    markBundlesReady(800);
    markSceneReady(1150);

    const report = collectDiagnostics(Date.parse('2026-12-13T12:00:00.000Z'));
    expect(report.transitions).toHaveLength(1);
    expect(report.transitions[0].zone).toBe('Z2_TOWN');
    expect(report.transitions[0].totalMs).toBe(1150);
    expect(report.transitionStats.medianTotalMs).toBe(1150);
    expect(report.generatedAt).toBe('2026-12-13T12:00:00.000Z');
    expect(report.venue).toBe('browser · human-run');
  });

  it('clicks a download with the file name the form expects', () => {
    beginTransition('Z1_GATE', 0);
    markBundlesReady(500);
    markSceneReady(900);

    const clicks: string[] = [];
    const realCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = realCreate(tag) as HTMLAnchorElement;
      if (tag === 'a') {
        element.click = () => clicks.push(element.download);
      }
      return element;
    });

    expect(downloadDiagnostics()).toBe(true);
    expect(clicks).toHaveLength(1);
    expect(clicks[0]).toMatch(/^bharatverse-diagnostics-.+\.json$/);
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:report');
  });

  it('refuses to build a file where there is no document to anchor it to', () => {
    expect(downloadDiagnostics(null)).toBe(false);
  });
});
