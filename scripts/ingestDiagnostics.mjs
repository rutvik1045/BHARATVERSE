// §23.9 — `npm run evidence:ingest -- <file.json ...> [--write]`
//
// Reads diagnostics/soak JSON the game downloaded, validates each one and prints
// (or appends to `docs/test-reports/DEVICE-EVIDENCE.md`) the table row it
// deserves. The logic lives in `src/game/perf/ingest.ts` and is unit-tested;
// this file only does I/O.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

import { ingestReports, renderEvidenceBlock } from '../src/game/perf/ingest.ts';

const EVIDENCE_REPORT = resolve('docs/test-reports/DEVICE-EVIDENCE.md');
const HEADER_MARKER = '<!-- evidence-rows -->';

function usage() {
  console.error(
    [
      'Usage: npm run evidence:ingest -- <report.json ...> [--write]',
      '',
      '  <report.json>  diagnostics or soak JSON downloaded from the game (F3 overlay)',
      '  --write        append the accepted rows to docs/test-reports/DEVICE-EVIDENCE.md',
      '',
      'Nothing is written without --write, and a rejected file never becomes a row.',
    ].join('\n'),
  );
}

const args = process.argv.slice(2);
const write = args.includes('--write');
const paths = args.filter((arg) => !arg.startsWith('--'));

if (paths.length === 0 || args.includes('--help')) {
  usage();
  process.exit(paths.length === 0 ? 2 : 0);
}

const files = [];
for (const path of paths) {
  const source = basename(path);
  try {
    files.push({ source, json: JSON.parse(readFileSync(path, 'utf8')) });
  } catch (error) {
    files.push({
      source,
      json: null,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// A file that is not JSON at all is rejected here rather than inside the parser,
// so the reason reads like the problem ("Unexpected token") instead of "not an object",
// and it is rejected exactly once.
const outcome = ingestReports(files.filter((file) => !file.error));
for (const file of files) {
  if (file.error)
    outcome.rejected.push({ source: file.source, reason: `unreadable: ${file.error}` });
}

const accepted = outcome.rows.length;
const rejected = outcome.rejected.length;
const block = renderEvidenceBlock(outcome, accepted > 0);

if (accepted > 0) console.log(block);
for (const rejection of outcome.rejected) {
  console.error(`rejected ${rejection.source}: ${rejection.reason}`);
}

if (write && accepted > 0) {
  let markdown;
  try {
    markdown = readFileSync(EVIDENCE_REPORT, 'utf8');
  } catch {
    markdown = `# Device evidence\n\n${HEADER_MARKER}\n`;
  }
  const rows = renderEvidenceBlock(outcome, !markdown.includes('| Taken |'));
  const next = markdown.includes(HEADER_MARKER)
    ? markdown.replace(HEADER_MARKER, `${HEADER_MARKER}\n${rows}`)
    : `${markdown.trimEnd()}\n\n${rows}\n`;
  writeFileSync(EVIDENCE_REPORT, `${next.trimEnd()}\n`);
  console.log(`\n${accepted} row(s) appended to ${EVIDENCE_REPORT}`);
}

console.log(
  `\n${accepted} accepted · ${rejected} rejected${write ? '' : ' · dry run (pass --write to record)'}`,
);
process.exit(accepted === 0 ? 1 : 0);
