import { execSync } from 'node:child_process';

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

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
  define: { __BUILD_SHA__: JSON.stringify(shortSha()) },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    // Physics/game tests stay in node; React tests opt into jsdom with a
    // `// @vitest-environment jsdom` docblock (§8 UI shell).
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
