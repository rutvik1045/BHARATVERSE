import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Bharatverse dev server.
// - host 0.0.0.0 so the sandbox live-preview proxy can reach it.
// - allowedHosts: true so proxied preview hosts (*.e2b.app) are accepted.
export default defineConfig({
  plugins: [react()],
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
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
