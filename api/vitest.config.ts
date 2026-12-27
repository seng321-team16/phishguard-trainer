import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // prisma/: the seed data has its own validation test (T-15).
    include: ['src/**/*.test.ts', 'test/**/*.test.ts', 'prisma/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // lcov paths relative to the repository root, so that SonarQube can match them.
      reporter: ['text', ['lcov', { projectRoot: '..' }], 'json-summary'],
      // Sprint 3 gate: the build fails if api line coverage drops below 80%.
      thresholds: { lines: 80 },
      // One coverage/ folder at the repository root, one sub-folder per workspace.
      reportsDirectory: '../coverage/api',
      include: ['src/**/*.ts'],
      // server.ts only binds the port; it is covered by the E2E tests.
      exclude: ['src/**/*.test.ts', 'src/server.ts'],
    },
  },
});
