#!/usr/bin/env node
// §15.1 / §15.2 — static per-zone budget report from shipped content. This is not
// a GPU profile: it counts what the data guarantees (instanced draw calls,
// triangles, unique materials, point lights, texture bundle size) and fails when
// a zone breaks the PC budget. Frame timing still needs a real browser.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const zones = JSON.parse(readFileSync(join(ROOT, 'src/content/zones.json'), 'utf8')).zones;
const manifest = JSON.parse(readFileSync(join(ROOT, 'src/content/manifest.json'), 'utf8'));

const BUDGET = {
  drawCalls: 150,
  triangles: 800_000,
  materials: 120,
  pointLights: 3,
};

const rows = [];
let failed = false;

for (const zone of zones) {
  const materials = new Set(zone.props.map((prop) => prop.material));
  const aetherLights = zone.props.filter((prop) => prop.material === 'aether').length;
  const bundle = manifest.bundles.find((entry) => entry.id === zone.bundle);
  const textures = bundle ? bundle.assets.filter((asset) => asset.type === 'texture').length : 0;
  const row = {
    zone: zone.id,
    props: zone.props.length,
    // One InstancedMesh per material (§15.1: draw calls scale with materials).
    drawCalls: materials.size,
    triangles: zone.props.length * 12,
    materials: materials.size,
    pointLights: Math.min(aetherLights, BUDGET.pointLights),
    bundleTextures: textures,
  };
  const breaches = [];
  if (row.drawCalls > BUDGET.drawCalls)
    breaches.push(`draw calls ${row.drawCalls} > ${BUDGET.drawCalls}`);
  if (row.triangles > BUDGET.triangles)
    breaches.push(`triangles ${row.triangles} > ${BUDGET.triangles}`);
  if (row.materials > BUDGET.materials)
    breaches.push(`materials ${row.materials} > ${BUDGET.materials}`);
  if (aetherLights > BUDGET.pointLights)
    breaches.push(`aether lights ${aetherLights} > ${BUDGET.pointLights}`);
  if (breaches.length) failed = true;
  rows.push({ ...row, breaches });
}

const header = [
  'zone',
  'props',
  'draw calls',
  'triangles',
  'materials',
  'aether lights',
  'bundle textures',
];
console.log(header.join('\t'));
for (const row of rows) {
  console.log(
    [
      row.zone,
      row.props,
      row.drawCalls,
      row.triangles,
      row.materials,
      row.pointLights,
      row.bundleTextures,
    ].join('\t'),
  );
  for (const breach of row.breaches) console.error(`  BREACH ${row.zone}: ${breach}`);
}

console.log(
  `\nBudgets (§15.1 PC): ≤${BUDGET.drawCalls} draw calls, ≤${BUDGET.triangles / 1000}k triangles, ≤${BUDGET.materials} materials, ≤${BUDGET.pointLights} point lights.`,
);
console.log(failed ? 'RESULT: budget breach' : 'RESULT: all zones within the static budget');
if (failed) process.exit(1);
