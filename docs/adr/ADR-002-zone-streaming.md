# ADR-002 — Zone bundles, not open-world streaming

- **Status:** Accepted
- **Date:** 13 Dec 2026
- **Phase:** 1
- **GDD refs:** §13.6, §13.9, §15.1, §22

## Context

Bharatverse is pitched as an open world, but the slice is one valley. Building chunked, LOD-driven streaming now would consume the entire 90-day plan and prove nothing about the game's feel. At the same time, hard-coding a single scene would make region two a rewrite.

## Decision

Split the world into **named zones** (`Z1_GATE`, `Z2_TOWN`, `Z3_RIVER`, plus the dev-only `Z_TEST_RANGE`). Each zone has:

- a **bundle id** in `src/content/manifest.json` listing its assets,
- a **prop list** in `src/content/zones.json` that generates both render meshes and Rapier colliders,
- a spawn point and lighting preset.

Entering a zone = fade + bundle load + spawn. Textures are cached across zones by asset id; materials are created per zone mount and disposed on unmount (§15.3). Physics worlds are per zone and freed on unmount.

The loader reports **loaded / total assets** — a real fraction, never a timer (§8.10).

## Consequences

- + Phase 4 can assemble the whole valley from data files without new code.
- + Asset counts per zone are visible in the manifest, so budget checks stay honest.
- + Zone switching proves the packaging path needed for later regions.
- − Loading is a hard boundary; no seamless walk between zones yet. Region two must either use portals or a streaming layer (Phase 4 audit point, R2).
- − Materials are rebuilt per zone; acceptable at four zones, revisited if material count grows past §15.1.

## Follow-ups

- Phase 4: measure zone transition time against the ≤3 s PC budget.
- Phase 10: asset-count and texture-memory validation per bundle in the boot check.
