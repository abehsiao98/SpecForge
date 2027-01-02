import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// The web as packages/acceptance tests it: a dev server of its own, calling the tests' core.
const { ACCEPTANCE_PORT: port, ACCEPTANCE_API: api, ACCEPTANCE_GATE: gate } = process.env
if (port === undefined || api === undefined || gate === undefined)
  throw new Error('Run just accept web')

spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--port', port], {
  stdio: 'inherit',
  // Its own build directory: Next refuses a second dev server on one.
  env: {
    ...process.env,
    NEXT_PUBLIC_API_BASE_URL: api,
    NEXT_DIST_DIR: '.next/acceptance',
    NODE_OPTIONS: `${process.env['NODE_OPTIONS'] ?? ''} --import=${pathToFileURL(join(import.meta.dirname, 'under-test.ts')).href}`,
  },
})
