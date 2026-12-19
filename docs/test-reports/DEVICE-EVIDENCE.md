# Device evidence — hardware sittings

**Status: EMPTY.** This table fills itself from reports the game produces on a real machine
(`F3` → *Download diagnostics (JSON)*, or the 30-minute soak's report). Until a file exists, every
performance and transition claim in this repository stays labelled unmeasured — that is the point of
this page. It is the one place where a number can become evidence.

## How a row gets here

```bash
npm run build:share                       # or serve share/bharatverse-<version>/
# on the machine under test: open the build, press F3, Download diagnostics (JSON)
npm run evidence:ingest -- ~/Downloads/bharatverse-diagnostics-*.json          # dry run: prints the row
npm run evidence:ingest -- ~/Downloads/bharatverse-diagnostics-*.json --write  # records it
```

The ingester validates before it records: an unknown `kind`, a schema from another version, a missing
build stamp, or a file with no transitions, no benchmark and no soak is **rejected with a reason** and
leaves no row. A rejected file is never quietly folded into the table.

## What a row means

| Column         | Comes from                                     | Honest reading                                       |
| -------------- | ---------------------------------------------- | ---------------------------------------------------- |
| Zone load      | in-app timer: loading screen → first frame     | §13.6 targets 3 s per transition                     |
| Benchmark      | the 5 s Auto benchmark (§8.9)                  | a tier suggestion from real frames, not a UA guess   |
| Soak           | the 30-minute session (§19.8)                  | PASS/FAIL/incomplete from `soakVerdict`              |
| Fetched        | the browser's resource timings                 | what this session actually transferred               |

Rows are per session, not per device model: two rows from the same laptop on the same day are two data
points, and that is deliberate — the criterion is a *sitting*, not a machine.

## Rows

<!-- The ingester appends below this marker, newest row first; do not hand-edit rows. -->

<!-- evidence-rows -->

## What this page cannot do

- It cannot make a claim pass. A `PASS` line records that one session on one machine held the budget.
- It cannot substitute for ears, thumbs or taste: BUG-005 (mix), BUG-006 (touch-only missions) and §23 #3
  (feel rating) need a person, not a JSON.
- It cannot capture key art: `npm run art:keyart` still needs a GPU machine with Playwright installed.

See `docs/HARDWARE-SESSION.md` for the order to do all of this in.
