import { spawn } from 'node:child_process'

// The web as packages/acceptance tests it: a dev server of its own, calling the tests' core.
const { ACCEPTANCE_PORT: port, ACCEPTANCE_API: api } = process.env
if (port === undefined || api === undefined) throw new Error('Run just accept web')

spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--port', port], {
  stdio: 'inherit',
  // Its own build directory: Next refuses a second dev server on one.
  env: { ...process.env, NEXT_PUBLIC_API_BASE_URL: api, NEXT_DIST_DIR: '.next/acceptance' },
})
