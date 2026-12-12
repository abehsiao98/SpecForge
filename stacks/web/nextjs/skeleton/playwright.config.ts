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
  steps: ['e2e/fixtures.ts', 'e2e/steps/**/*.ts'],
})

export default defineConfig({
  testDir,
  use: { baseURL: process.env['BASE_URL'] ?? 'http://localhost:3000' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev',
    url: process.env['BASE_URL'] ?? 'http://localhost:3000',
    reuseExistingServer: !process.env['CI'],
  },
})
