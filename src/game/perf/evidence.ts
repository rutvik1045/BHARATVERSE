// §19.8 / §23.9 — one file a tester can send back.
//
// The feedback form asks for numbers nobody can read off a screen: transition
// times, the benchmark tier, the soak verdict. Each of those exists in the app
// now, so the overlay offers a single diagnostics JSON rather than three
// screenshots. It is assembled from live modules at click time (never sampled in
// a loop), and the shape is testable because the assembly takes its inputs.
import { APP_VERSION, BUILD_SHA } from '../../utils/buildInfo';
import { resolveQuality, useSettingsStore } from '../../store/useSettingsStore';
import { currentDeviceProfile } from './device';
import { usePerfStore } from './perfStore';
import { soakReport, type SoakRunReport } from './soakRuntime';
import {
  TRANSITION_BUDGET_MS,
  transitionStats,
  transitions,
  type TransitionStats,
  type ZoneTransition,
} from './transitions';

export interface ResourceTiming {
  /** File name only: the hashed chunk, not a full URL with a cache-buster. */
  name: string;
  transferKb: number;
  durationMs: number;
}

export interface DiagnosticsReport {
  kind: 'bharatverse-diagnostics';
  schema: 1;
  appVersion: string;
  buildSha: string;
  venue: 'browser · human-run';
  generatedAt: string;
  device: {
    userAgent: string;
    handheld: boolean;
    tier: string;
    memoryBudgetMb: number;
  };
  transitions: ZoneTransition[];
  transitionStats: TransitionStats;
  transitionBudgetMs: number;
  /** Hashed JS/CSS the page actually fetched; empty when resource timing is hidden. */
  resources: ResourceTiming[];
  benchmark: {
    medianFps: number;
    p95FrameMs: number;
    frames: number;
    tier: string;
    belowFloor: boolean;
  } | null;
  /** Present only when a soak session was judged in this tab. */
  soak: SoakRunReport | null;
}

export interface DiagnosticsInput {
  userAgent: string;
  handheld: boolean;
  tier: string;
  memoryBudgetMb: number;
  transitions: ZoneTransition[];
  transitionStats: TransitionStats;
  resources: ResourceTiming[];
  benchmark: DiagnosticsReport['benchmark'];
  soak: SoakRunReport | null;
  generatedAt: string;
  appVersion: string;
  buildSha: string;
}

export function buildDiagnostics(input: DiagnosticsInput): DiagnosticsReport {
  return {
    kind: 'bharatverse-diagnostics',
    schema: 1,
    appVersion: input.appVersion,
    buildSha: input.buildSha,
    venue: 'browser · human-run',
    generatedAt: input.generatedAt,
    device: {
      userAgent: input.userAgent,
      handheld: input.handheld,
      tier: input.tier,
      memoryBudgetMb: input.memoryBudgetMb,
    },
    transitions: input.transitions,
    transitionStats: input.transitionStats,
    transitionBudgetMs: TRANSITION_BUDGET_MS,
    resources: input.resources,
    benchmark: input.benchmark,
    soak: input.soak,
  };
}

/**
 * Chunk fetches, as the browser saw them. Same-origin hashed assets only: a
 * third-party URL in this file would be someone else's problem, not a number
 * about this build.
 */
export function collectResources(
  entries: readonly PerformanceEntry[] = typeof performance === 'undefined'
    ? []
    : (performance.getEntriesByType('resource') as PerformanceEntry[]),
): ResourceTiming[] {
  return entries
    .filter((entry) => /\.(js|css)($|\?)/.test(entry.name))
    .map((entry) => {
      const resource = entry as PerformanceResourceTiming;
      const name = resource.name.split('/').pop() ?? resource.name;
      return {
        name: name.split('?')[0],
        transferKb: Math.round(((resource.transferSize ?? 0) / 1024) * 10) / 10,
        durationMs: Math.round(entry.duration),
      };
    })
    .sort((a, b) => b.durationMs - a.durationMs);
}

/** Reads the live modules. Called on click, never on a timer. */
export function collectDiagnostics(nowMs: number = Date.now()): DiagnosticsReport {
  const profile = currentDeviceProfile();
  const result = usePerfStore.getState().result;
  return buildDiagnostics({
    userAgent: typeof navigator === 'undefined' ? 'node' : navigator.userAgent,
    handheld: profile.handheld,
    tier: resolveQuality(useSettingsStore.getState()),
    memoryBudgetMb: profile.memoryBudgetMb,
    transitions: transitions(),
    transitionStats: transitionStats(),
    resources: collectResources(),
    benchmark: result
      ? {
          medianFps: result.medianFps,
          p95FrameMs: result.p95FrameMs,
          frames: result.frames,
          tier: result.tier,
          belowFloor: result.belowFloor,
        }
      : null,
    soak: soakReport(),
    generatedAt: new Date(nowMs).toISOString(),
    appVersion: APP_VERSION,
    buildSha: BUILD_SHA,
  });
}

export function diagnosticsFileName(report: DiagnosticsReport): string {
  const stamp = report.generatedAt.slice(0, 19).replaceAll(':', '-');
  return `bharatverse-diagnostics-${report.appVersion}-${stamp}.json`;
}

/** Hands the tester the file. A click is required: browsers block timed downloads. */
export function downloadDiagnostics(target?: Document | null): boolean {
  // `null` is an explicit "no document" (tests, non-DOM callers); only
  // `undefined` means "use the real one".
  const doc = target === undefined ? (typeof document === 'undefined' ? null : document) : target;
  if (!doc || typeof URL === 'undefined' || typeof Blob === 'undefined') return false;
  const report = collectDiagnostics();
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = doc.createElement('a') as HTMLAnchorElement;
  anchor.href = url;
  anchor.download = diagnosticsFileName(report);
  anchor.rel = 'noopener';
  doc.body?.append(anchor as unknown as HTMLElement);
  anchor.click();
  doc.body?.removeChild(anchor as unknown as HTMLElement);
  URL.revokeObjectURL(url);
  return true;
}
