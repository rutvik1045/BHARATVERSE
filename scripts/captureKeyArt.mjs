#!/usr/bin/env node
// §17 12.3 — key art must be *real in-game frames*, never mock-ups. This script
// drives a headless browser over a local build and writes the shot list.
//
// NOT RUN in the build environment: there is no GPU and no Playwright browser
// bundle there. The script is committed so the owner can produce the set in one
// command on a machine with a GPU:
//
//   npm run build && npm run preview         # http://localhost:4173
//   npm install -D playwright && npx playwright install chromium
//   node scripts/captureKeyArt.mjs http://localhost:4173
//
// Every file it writes is a screenshot of this build; nothing is composited.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:4173';
const OUT = join(process.cwd(), 'docs/key-art');

const SHOTS = [
  {
    file: '01-menu.png',
    note: 'Main menu over the dusk backdrop',
    run: async (page) => {
      await page.waitForTimeout(2500); // let the backdrop settle and the sound unlock
    },
  },
  {
    file: '02-gate.png',
    note: 'River gate, a few steps from the spawn',
    run: async (page) => {
      await page.getByRole('button', { name: /New game/i }).click();
      await page.waitForTimeout(6000);
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1200);
      await page.keyboard.up('KeyW');
    },
  },
  {
    file: '03-market.png',
    note: 'Market at dusk',
    run: async (page) => {
      await page.getByRole('button', { name: /market/i }).click();
      await page.waitForTimeout(6000);
    },
  },
  {
    file: '04-combat.png',
    note: 'Combat arena mid-swing',
    run: async (page) => {
      await page.getByRole('button', { name: /combat arena/i }).click();
      await page.waitForTimeout(6000);
      await page.mouse.click(960, 540);
      await page.waitForTimeout(160);
    },
  },
  {
    file: '05-missions.png',
    note: 'Missions screen with real objective state',
    run: async (page) => {
      await page.keyboard.press('KeyJ');
      await page.waitForTimeout(400);
    },
  },
  {
    file: '06-settings-display.png',
    note: 'Settings → Display, showing the quality presets',
    run: async (page) => {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: /Settings/i }).click();
      await page.getByRole('tab', { name: /Display/i }).click();
      await page.waitForTimeout(300);
    },
  },
];

let playwright;
try {
  playwright = await import('playwright');
} catch {
  console.error('playwright is not installed. See the header of this file for the two commands.');
  process.exit(3);
}

mkdirSync(OUT, { recursive: true });
const browser = await playwright.chromium.launch();
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();
await page.goto(base, { waitUntil: 'networkidle' });

for (const shot of SHOTS) {
  await shot.run(page);
  const path = join(OUT, shot.file);
  await page.screenshot({ path });
  console.log(`${shot.file} — ${shot.note}`);
}

await browser.close();
console.log(`\n${SHOTS.length} frames written to docs/key-art/ (all from this build).`);
