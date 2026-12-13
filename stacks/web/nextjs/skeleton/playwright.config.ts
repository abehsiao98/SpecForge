import { defineConfig, devices } from '@playwright/test'
import { defineBddConfig } from 'playwright-bdd'

const testDir = defineBddConfig({
  // The features live outside apps/web; the generated tests mirror their paths below specs/.
  featuresRoot: '../../specs',
  features: [
    '../../specs/truth/features/web/**/*.feature',
    '../../specs/baseline/web/**/*.feature',
  ],
  // fixtures.ts must be listed: bddgen imports the custom `test` from it ("Can't guess test instance" otherwise).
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
  use: { baseURL: WEB },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    { command: 'just core-for-tests', url: `${CORE}/health`, timeout: 180_000 },
    {
      command: 'pnpm exec next dev --port 3100',
      url: WEB,
      // Its own build directory: Next refuses a second dev server on one.
      env: { NEXT_PUBLIC_API_BASE_URL: CORE, NEXT_DIST_DIR: '.next/e2e' },
    },
  ],
})
