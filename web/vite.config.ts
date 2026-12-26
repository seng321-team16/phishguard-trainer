import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the browser talks to Vite only; Vite forwards /api to the API.
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // test/: cross-cutting tests that belong to no single component (T-14). Not test/visual,
    // which holds Playwright specs (*.spec.ts).
    include: ['src/**/*.test.{ts,tsx}', 'test/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      // lcov paths relative to the repository root, so that SonarQube can match them.
      reporter: ['text', ['lcov', { projectRoot: '..' }], 'json-summary'],
      // Sprint 3 gate: the build fails if web line coverage drops below 80%.
      thresholds: { lines: 80 },
      // One coverage/ folder at the repository root, one sub-folder per workspace.
      reportsDirectory: '../coverage/web',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.d.ts'],
    },
  },
});
