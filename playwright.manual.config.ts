import { defineConfig, devices } from '@playwright/test';

// Screenshots for docs/manual.md: `npm run manual:shots`. Not part of the test runs.
// The Mac app's screens come from the local build on a fresh, empty data folder holding only the sample
// sessions in fixtures/flightscope; the browser viewer's come from the public build.
const shot = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };

export default defineConfig({
  testDir: 'tools/manual-shots',
  testMatch: '*.shots.ts',
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  use: { reducedMotion: 'reduce', colorScheme: 'light' },
  projects: [
    { name: 'local', testMatch: 'local.shots.ts', use: { ...shot, baseURL: 'http://127.0.0.1:8797/' } },
    { name: 'public', testMatch: 'public.shots.ts', use: { ...shot, baseURL: 'http://localhost:4173/fsa-e2e/' } },
  ],
  webServer: [
    {
      command:
        'npm run build:local && MYGOLFVIZ_TOKEN=e2e MYGOLFVIZ_DATA_DIR=$(mktemp -d) uv run --project apps/api mygolfviz-api --port 8797 --static-dir apps/web/dist-local',
      url: 'http://127.0.0.1:8797/api/v1/health',
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'npm run build:e2e && npm run preview:e2e',
      url: 'http://localhost:4173/fsa-e2e/',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
