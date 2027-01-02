import { spawnSync } from 'node:child_process'

// Builds the web as it is deployed, for what only then goes wrong. Nothing answers at the address:
// a page that asks the core while it is built fails here, not where it is deployed.
const { status } = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], {
  stdio: 'inherit',
  // Its own build directory, beside those of `just dev` and the tests.
  env: {
    ...process.env,
    NEXT_PUBLIC_API_BASE_URL: 'http://localhost:5100',
    NEXT_DIST_DIR: '.next/check',
  },
})
process.exitCode = status ?? 1
