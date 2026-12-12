#!/usr/bin/env node
// SpecForge PostToolUse hook: after an edit under specs/truth/contracts/, run the project's
// `just lint-contracts` and, when it fails, feed the errors back to Claude (exit 2) so they are fixed
// at once. hooks.json already limits it to the contracts folder. Run directly by Node (type
// stripping): erasable syntax only.

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

type HookEvent = { tool_input?: { file_path?: unknown } }

const MARKER = 'specs/truth/contracts/'

const readStdin = (): Promise<string> =>
  new Promise((resolve) => {
    let raw = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (chunk: string) => {
      raw += chunk
    })
    process.stdin.on('end', () => resolve(raw))
    // With no stdin attached, do not hang.
    setTimeout(() => resolve(raw), 2000).unref()
  })

let event: HookEvent
try {
  event = JSON.parse((await readStdin()) || '{}') as HookEvent
} catch {
  process.exit(0)
}

const filePath = event.tool_input?.file_path
if (typeof filePath !== 'string') process.exit(0)

// The replace keeps the length, so the index maps back onto the original path.
const index = filePath.replace(/\\/g, '/').indexOf(MARKER)
if (index === -1) process.exit(0)
const root = filePath.slice(0, index) || '.'
if (!existsSync(path.join(root, 'justfile'))) process.exit(0)

// A project made before the recipe existed, or no just on this machine: the contract was not linted,
// which is a notice, not an error in the contract.
const recipe = spawnSync('just --show lint-contracts', { cwd: root, encoding: 'utf8', shell: true })
if (recipe.status !== 0) {
  process.stderr.write('[specforge] no `just lint-contracts` recipe here (or no just): the contract was not linted.\n')
  process.exit(1)
}

const result = spawnSync('just lint-contracts', { cwd: root, encoding: 'utf8', shell: true })
if (result.error !== undefined || result.status === null) {
  // The tooling could not run: say so without blocking the edit (exit 0 would be silent).
  process.stderr.write(`[specforge] could not run \`just lint-contracts\` (${result.error?.message ?? 'spawn failed'}).\n`)
  process.exit(1)
}
if (result.status === 0) process.exit(0)

const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim()
process.stderr.write(`[specforge] \`just lint-contracts\` failed. Fix the contract before continuing:\n\n${output}\n`)
process.exit(2)
