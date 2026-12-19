// §17 11.3 — the installable wrapper is only real if the shell files agree.
// These read the actual manifest, icons, HTML and service worker.
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const MANIFEST_PATH = join(ROOT, 'public/manifest.webmanifest');
const manifestText = readFileSync(MANIFEST_PATH, 'utf8');
const manifest = JSON.parse(manifestText) as {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  orientation: string;
  theme_color: string;
  background_color: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
};

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const sw = readFileSync(join(ROOT, 'public/sw.js'), 'utf8');

function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  const signature = bytes.subarray(0, 8).toString('hex');
  expect(signature, `${path} is a PNG`).toBe('89504e470d0a1a0a');
  // PNG signature (8) + length (4) + 'IHDR' (4) + width (4) + height (4).
  expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('PWA shell (§17 11.3)', () => {
  it('declares a fullscreen, landscape, installable app', () => {
    expect(manifest.name).toMatch(/Bharatverse/);
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.orientation).toBe('landscape');
    // Palette colours from §10.6, not defaults.
    expect(manifest.theme_color.toLowerCase()).toBe('#2b2320');
    expect(manifest.background_color.toLowerCase()).toBe('#140f0d');
  });

  it('ships both icon sizes plus a maskable icon that really exist', () => {
    const purpose = manifest.icons.map((icon) => icon.purpose);
    expect(purpose).toContain('any');
    expect(purpose).toContain('maskable');

    for (const icon of manifest.icons) {
      const path = join(ROOT, 'public', icon.src.replace(/^\//, ''));
      const stats = statSync(path);
      expect(stats.size, `${icon.src} has bytes`).toBeGreaterThan(500);
      const [w, h] = icon.sizes.split('x').map(Number);
      expect(pngSize(path)).toEqual({ width: w, height: h });
      expect(icon.type).toBe('image/png');
    }
  });

  it('links the manifest and the iOS metadata from index.html', () => {
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('viewport-fit=cover');
  });

  it('caches only same-origin, hashed assets and keeps navigations fresh', () => {
    expect(sw).toContain("'navigate'");
    expect(sw).toMatch(/url\.origin !== self\.location\.origin\) return;/);
    // No remote imports or CDN references in the worker.
    expect(sw).not.toMatch(/https?:\/\//);
    expect(sw).not.toContain('importScripts');
    // Cache name is versioned so a deploy can invalidate the old shell.
    expect(sw).toMatch(/const VERSION = 'bv-shell-v\d+'/);
  });

  it('registers the worker in production only', () => {
    const main = readFileSync(join(ROOT, 'src/main.tsx'), 'utf8');
    expect(main).toContain('import.meta.env.PROD');
    expect(main).toContain("serviceWorker.register('/sw.js')");
  });
});
