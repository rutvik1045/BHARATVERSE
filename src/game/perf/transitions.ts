// §13.6 / §15.2 — how long a zone transition really takes.
//
// The Phase-10 bundle split moved zone payloads out of the entry chunk, which
// made "time from pressing Continue to seeing the zone" a number nobody had:
// BUG-004 sat open because measuring it needed DevTools throttling and a person
// watching. The app already knows both ends of that wait — the loading screen
// starts when `beginLoad` runs and the scene is alive on the first rendered
// frame — so it times itself and keeps the records for the diagnostics bundle.
//
// One record has three marks, because a transition is two waits stacked:
//   begin ──bundles (core + zone)──▶ scene mounts ──first frame──▶ shown
//
// Clock is injected (`nowMs`), so the rules are testable without a browser.

/** The slice's documented target for a zone change (§13.6: a 3 s waypoint fade). */
export const TRANSITION_BUDGET_MS = 3000;

/** Keep the last few: enough to see a pattern, small enough for a JSON report. */
export const TRANSITION_RING = 12;

export interface ZoneTransition {
  /** Zone id being entered (`Z2_TOWN`, …). */
  zone: string;
  startedAtMs: number;
  /** Loading screen: core bundle + zone bundle, until assets report complete. */
  bundleMs: number | null;
  /** From "assets ready" to the first rendered frame (chunk fetch + physics init). */
  sceneMs: number | null;
  /** Bundle + scene. Null until the scene has drawn a frame. */
  totalMs: number | null;
  /** True when `totalMs` is known and inside `TRANSITION_BUDGET_MS`. */
  withinBudget: boolean | null;
}

export interface TransitionStats {
  count: number;
  /** Most recent closed record, or null when nothing has finished yet. */
  last: ZoneTransition | null;
  medianTotalMs: number | null;
  /** 95th percentile, nearest-rank. */
  p95TotalMs: number | null;
  slowest: { zone: string; totalMs: number } | null;
  overBudget: number;
}

let records: ZoneTransition[] = [];
let open: ZoneTransition | null = null;

function close(record: ZoneTransition): ZoneTransition {
  record.totalMs =
    record.bundleMs !== null && record.sceneMs !== null ? record.bundleMs + record.sceneMs : null;
  record.withinBudget = record.totalMs === null ? null : record.totalMs <= TRANSITION_BUDGET_MS;
  return record;
}

function push(record: ZoneTransition): void {
  records.push(record);
  if (records.length > TRANSITION_RING) records.shift();
}

/** Starts timing a zone entry. An unfinished previous transition is dropped, not merged. */
export function beginTransition(zone: string, nowMs: number): void {
  if (!Number.isFinite(nowMs)) return;
  open = {
    zone,
    startedAtMs: nowMs,
    bundleMs: null,
    sceneMs: null,
    totalMs: null,
    withinBudget: null,
  };
}

/** Bundles are in memory and the loading screen is leaving. */
export function markBundlesReady(nowMs: number): void {
  if (!open || open.bundleMs !== null || !Number.isFinite(nowMs)) return;
  open.bundleMs = Math.max(0, nowMs - open.startedAtMs);
}

/**
 * The scene drew its first frame. Closed here rather than at mount: a mount that
 * never renders (physics failure) is the case a timeout budget has to catch.
 */
export function markSceneReady(nowMs: number): void {
  if (!open || open.bundleMs === null || open.sceneMs !== null || !Number.isFinite(nowMs)) return;
  open.sceneMs = Math.max(0, nowMs - open.startedAtMs - open.bundleMs);
  push(close(open));
  open = null;
}

export function transitions(): ZoneTransition[] {
  return records.map((record) => ({ ...record }));
}

/** The transition currently in flight, for the overlay (it owns the clock). */
export function pendingTransition(): { zone: string; startedAtMs: number } | null {
  return open ? { zone: open.zone, startedAtMs: open.startedAtMs } : null;
}

export function transitionStats(): TransitionStats {
  const closed = records.filter(
    (record): record is ZoneTransition & { totalMs: number } => record.totalMs !== null,
  );
  const totals = closed.map((record) => record.totalMs).sort((a, b) => a - b);
  const median =
    totals.length === 0
      ? null
      : totals.length % 2 === 1
        ? totals[(totals.length - 1) / 2]
        : (totals[totals.length / 2 - 1] + totals[totals.length / 2]) / 2;
  const p95Index =
    totals.length === 0 ? -1 : Math.min(totals.length - 1, Math.ceil(totals.length * 0.95) - 1);
  const slowest = closed.reduce<{ zone: string; totalMs: number } | null>(
    (worst, record) =>
      !worst || record.totalMs > worst.totalMs
        ? { zone: record.zone, totalMs: record.totalMs }
        : worst,
    null,
  );
  const last = closed.length > 0 ? { ...closed[closed.length - 1] } : null;

  return {
    count: closed.length,
    last,
    medianTotalMs: median === null ? null : Math.round(median),
    p95TotalMs: p95Index < 0 ? null : totals[p95Index],
    slowest: slowest ? { zone: slowest.zone, totalMs: Math.round(slowest.totalMs) } : null,
    overBudget: closed.filter((record) => record.totalMs > TRANSITION_BUDGET_MS).length,
  };
}

/** One overlay line; null until a transition has finished. */
export function describeTransitions(stats = transitionStats()): string | null {
  if (stats.count === 0) return null;
  const last = stats.last;
  const seconds = (ms: number) =>
    ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
  return [
    `last ${last ? seconds(last.totalMs ?? 0) : '—'}`,
    `median ${stats.medianTotalMs === null ? '—' : seconds(stats.medianTotalMs)}`,
    `${stats.count} load${stats.count === 1 ? '' : 's'}`,
    stats.overBudget > 0
      ? `${stats.overBudget} over ${seconds(TRANSITION_BUDGET_MS)}`
      : 'in budget',
  ].join(' · ');
}

export function resetTransitions(): void {
  records = [];
  open = null;
}
