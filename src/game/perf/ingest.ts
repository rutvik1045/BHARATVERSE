// §23.9 / BUG-004 — turning a returned JSON into a report row.
//
// The diagnostics bundle and the soak report are written by the game; this reads
// them back so a hardware sitting updates `docs/test-reports/DEVICE-EVIDENCE.md`
// mechanically instead of someone retyping numbers (and mistyping them). It
// validates rather than trusting: a file from an older/future schema, or one
// that is not a Bharatverse report at all, is reported as a rejection with a
// reason, never quietly folded into the table.
//
// Pure functions only — `scripts/ingestDiagnostics.mjs` does the file I/O.

export const EVIDENCE_MIN_SCHEMA = 1;
export const EVIDENCE_MAX_SCHEMA = 1;

export type EvidenceKind = 'bharatverse-diagnostics' | 'bharatverse-soak';

export interface EvidenceRow {
  kind: EvidenceKind;
  schema: number;
  appVersion: string;
  buildSha: string;
  /** ISO timestamp the report was taken. */
  takenAt: string;
  /** File name the row came from, so a reader can trace it back. */
  source: string;
  device: string;
  tier: string;
  /** Zone transition figures; null for a soak-only report. */
  transition: { count: number; medianMs: number; p95Ms: number; overBudget: number } | null;
  benchmark: { medianFps: number; p95FrameMs: number; tier: string } | null;
  soak: { outcome: string; minutes: number; growthPct: number; medianFps: number | null } | null;
  /** Bytes the page fetched in this session, summed from resource timings. */
  fetchedKb: number | null;
}

export type EvidenceResult =
  { ok: true; row: EvidenceRow } | { ok: false; source: string; reason: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** "Chrome 131 · Windows 10 · handheld" — short enough for a table cell. */
export function describeDevice(userAgent: string, handheld: boolean, tier: string): string {
  const ua = userAgent === '' ? 'unknown browser' : userAgent;
  // Order matters: Chrome and Edge both claim Safari/AppleWebKit.
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'unknown browser';
  const os = /Windows NT/.test(ua)
    ? 'Windows'
    : /Mac OS X/.test(ua)
      ? 'macOS'
      : /Android/.test(ua)
        ? 'Android'
        : /(iPhone|iPad|iPod)/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'unknown OS';
  return `${browser} · ${os} · ${handheld ? 'handheld' : 'desktop'} · ${tier} tier`;
}

export function parseEvidence(raw: unknown, source: string): EvidenceResult {
  const body = asRecord(raw);
  if (!body) return { ok: false, source, reason: 'not a JSON object' };

  const kind = asString(body.kind);
  if (kind !== 'bharatverse-diagnostics' && kind !== 'bharatverse-soak') {
    return {
      ok: false,
      source,
      reason: `unknown kind ${kind === null ? '(missing)' : `"${kind}"`} — expected a diagnostics or soak report`,
    };
  }

  const schema = asNumber(body.schema);
  if (schema === null) return { ok: false, source, reason: 'missing schema number' };
  if (schema < EVIDENCE_MIN_SCHEMA || schema > EVIDENCE_MAX_SCHEMA) {
    return {
      ok: false,
      source,
      reason: `schema ${schema} is outside ${EVIDENCE_MIN_SCHEMA}–${EVIDENCE_MAX_SCHEMA}; update the ingester before trusting this file`,
    };
  }

  const appVersion = asString(body.appVersion);
  const buildSha = asString(body.buildSha);
  if (appVersion === null || buildSha === null) {
    return {
      ok: false,
      source,
      reason: 'missing appVersion/buildSha — is this a Bharatverse report?',
    };
  }

  const deviceRecord = asRecord(body.device);
  const userAgent = asString(deviceRecord?.userAgent) ?? asString(body.userAgent) ?? '';
  const handheld = deviceRecord?.handheld === true || body.handheld === true;
  const tier = asString(deviceRecord?.tier) ?? asString(body.tier) ?? 'unknown';

  const takenAt =
    asString(body.generatedAt) ??
    asString(body.finishedAt) ??
    asString(body.startedAt) ??
    'unknown';

  let transition: EvidenceRow['transition'] = null;
  const stats = asRecord(body.transitionStats);
  if (stats) {
    const count = asNumber(stats.count);
    const median = asNumber(stats.medianTotalMs);
    const p95 = asNumber(stats.p95TotalMs);
    if (count !== null && median !== null && p95 !== null) {
      transition = {
        count,
        medianMs: median,
        p95Ms: p95,
        overBudget: asNumber(stats.overBudget) ?? 0,
      };
    }
  }

  let benchmark: EvidenceRow['benchmark'] = null;
  const bench = asRecord(body.benchmark);
  if (bench) {
    const medianFps = asNumber(bench.medianFps);
    const p95FrameMs = asNumber(bench.p95FrameMs);
    if (medianFps !== null && p95FrameMs !== null) {
      benchmark = { medianFps, p95FrameMs, tier: asString(bench.tier) ?? 'unknown' };
    }
  }

  let soak: EvidenceRow['soak'] = null;
  const soakRecord = kind === 'bharatverse-soak' ? body : asRecord(body.soak);
  const verdict = asRecord(soakRecord?.verdict);
  if (soakRecord && verdict) {
    const outcome = asString(verdict.outcome);
    const durationSec = asNumber(verdict.durationSec);
    if (outcome !== null && durationSec !== null) {
      soak = {
        outcome,
        minutes: Math.round((durationSec / 60) * 10) / 10,
        growthPct: asNumber(verdict.growthPct) ?? 0,
        medianFps: asNumber(verdict.medianFps),
      };
    }
  }

  let fetchedKb: number | null = null;
  if (Array.isArray(body.resources)) {
    const sizes = body.resources
      .map((entry) => asNumber(asRecord(entry)?.transferKb))
      .filter((value): value is number => value !== null);
    if (sizes.length > 0) fetchedKb = Math.round(sizes.reduce((sum, value) => sum + value, 0));
  }

  // A diagnostics file with neither a benchmark nor a transition told us nothing;
  // refuse it rather than emit a row of dashes that looks like evidence.
  if (transition === null && benchmark === null && soak === null) {
    return { ok: false, source, reason: 'no transitions, benchmark or soak recorded in this file' };
  }

  return {
    ok: true,
    row: {
      kind,
      schema,
      appVersion,
      buildSha,
      takenAt,
      source,
      device: describeDevice(userAgent, handheld, tier),
      tier,
      transition,
      benchmark,
      soak,
      fetchedKb,
    },
  };
}

function cell(value: string | number | null): string {
  if (value === null) return '—';
  return String(value).replaceAll('|', '\\|');
}

export const EVIDENCE_TABLE_HEADER = [
  '| Taken | Build | Device | Zone load (median / p95) | Benchmark | Soak | Fetched | Source |',
  '| ----- | ----- | ------ | ------------------------ | --------- | ---- | ------- | ------ |',
].join('\n');

export function renderEvidenceRow(row: EvidenceRow): string {
  const taken = row.takenAt === 'unknown' ? 'unknown' : row.takenAt.slice(0, 16).replace('T', ' ');
  const load = row.transition
    ? `${row.transition.medianMs} / ${row.transition.p95Ms} ms · ${row.transition.count} load${row.transition.count === 1 ? '' : 's'}${row.transition.overBudget > 0 ? ` · ${row.transition.overBudget} over 3 s` : ''}`
    : null;
  const bench = row.benchmark
    ? `${row.benchmark.medianFps} fps · p95 ${row.benchmark.p95FrameMs} ms · ${row.benchmark.tier}`
    : null;
  const soak = row.soak
    ? `${row.soak.outcome} · ${row.soak.minutes} min · heap ${row.soak.growthPct >= 0 ? '+' : ''}${row.soak.growthPct}%${row.soak.medianFps === null ? '' : ` · ${row.soak.medianFps} fps`}`
    : null;
  const fetched = row.fetchedKb === null ? null : `${row.fetchedKb} kB`;
  return `| ${cell(taken)} | ${cell(`${row.appVersion} (${row.buildSha})`)} | ${cell(row.device)} | ${cell(load)} | ${cell(bench)} | ${cell(soak)} | ${cell(fetched)} | ${cell(row.source)} |`;
}

export interface IngestOutcome {
  rows: EvidenceRow[];
  rejected: { source: string; reason: string }[];
}

export function ingestReports(files: { source: string; json: unknown }[]): IngestOutcome {
  const rows: EvidenceRow[] = [];
  const rejected: { source: string; reason: string }[] = [];
  for (const file of files) {
    const result = parseEvidence(file.json, file.source);
    if (result.ok) rows.push(result.row);
    else rejected.push({ source: result.source, reason: result.reason });
  }
  return { rows, rejected };
}

/** The block the script appends: header once, then one row per accepted file. */
export function renderEvidenceBlock(outcome: IngestOutcome, includeHeader = true): string {
  const lines: string[] = [];
  if (includeHeader) lines.push(EVIDENCE_TABLE_HEADER);
  for (const row of outcome.rows) lines.push(renderEvidenceRow(row));
  for (const rejection of outcome.rejected) {
    lines.push(
      `<!-- rejected ${rejection.source}: ${rejection.reason} — nothing was recorded for it -->`,
    );
  }
  return lines.join('\n');
}
