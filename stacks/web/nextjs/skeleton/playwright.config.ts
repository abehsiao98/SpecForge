import { defineConfig, devices } from '@playwright/test'
import { defineBddConfig } from 'playwright-bdd'

const testDir = defineBddConfig({
  featuresRoot: '../../specs',
  features: [
    '../../specs/truth/features/web/**/*.feature',
    '../../specs/baseline/web/**/*.feature',
  ],
  steps: ['e2e/fixtures.ts', 'e2e/hooks.ts', 'e2e/steps/**/*.ts'],
})

// A core and a web of their own, on other ports than `just dev`, which may be running.
const CORE = 'http://localhost:5100'
const WEB = 'http://localhost:3100'

export default defineConfig({
  testDir,
  globalTeardown: './e2e/teardown.ts',
  // Every scenario empties the test database, so no two may run at once.
  workers: 1,
  // Not the business's time zone: a time shown or read in the browser's or the server's fails here too.
  use: { baseURL: WEB, timezoneId: 'UTC' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    { command: 'just core-for-tests', url: `${CORE}/health`, timeout: 180_000 },
    {
      command: 'pnpm exec next dev --port 3100',
      url: WEB,
      // Its own build directory: Next refuses a second dev server on one.
      env: { NEXT_PUBLIC_API_BASE_URL: CORE, NEXT_DIST_DIR: '.next/e2e', TZ: 'UTC' },
    },
  ],
})
