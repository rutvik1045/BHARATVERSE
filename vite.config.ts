import { execSync } from 'node:child_process';

import { readFileSync } from 'node:fs';

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

function appVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
      version?: string;
    };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function shortSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'local';
  }
}

// Bharatverse dev server.
// - host 0.0.0.0 so the sandbox live-preview proxy can reach it.
// - allowedHosts: true so proxied preview hosts (*.e2b.app) are accepted.
export default defineConfig({
  plugins: [react()],
  // §8.2: the menu footer shows the real build hash, not a hard-coded string.
  define: {
    __BUILD_SHA__: JSON.stringify(shortSha()),
    // One source of truth for the version the UI and the soak report print.
    __APP_VERSION__: JSON.stringify(appVersion()),
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    allowedHosts: true,
    // Build artifacts live in the repo root; watching them reloaded the page
    // mid-session when `build:share` ran next to a dev server.
    watch: { ignored: ['**/dist/**', '**/share/**'] },
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    // §15.1 / §17 10.1 — split the three heavy vendors so a content or UI change
    // does not invalidate the engine chunk in the browser cache.
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          // Rapier stays with the lazily imported game chunk (§15.1).
          if (id.includes('@dimforge/rapier3d-compat')) return undefined;
          const path = id.split('node_modules/')[1] ?? '';
          if (/^(three|@react-three)[/]/.test(path)) return 'vendor-three';
          return 'vendor-react';
        },
      },
    },
  },
  test: {
    // Physics/game tests stay in node; React tests opt into jsdom with a
    // `// @vitest-environment jsdom` docblock (§8 UI shell).
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
