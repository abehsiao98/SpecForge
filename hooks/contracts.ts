#!/usr/bin/env node
// SpecForge PostToolUse hook: after an edit under specs/truth/contracts/, run the project's
// `just lint-contracts` and, when the contract passes, `just generate`, so the code made from it
// follows at once. A failure is fed back to Claude (exit 2) to fix. hooks.json already limits it to
// the contracts folder. Run directly by Node (type stripping): erasable syntax only.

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

const run = (recipe: string, failure: string): void => {
  // A project made before the recipe existed, or no just on this machine: a notice, not an error in
  // the contract.
  const shown = spawnSync(`just --show ${recipe}`, { cwd: root, encoding: 'utf8', shell: true })
  if (shown.status !== 0) {
    process.stderr.write(`[specforge] no \`just ${recipe}\` recipe here (or no just): it did not run.\n`)
    process.exit(1)
  }
  const result = spawnSync(`just ${recipe}`, { cwd: root, encoding: 'utf8', shell: true })
  if (result.error !== undefined || result.status === null) {
    // The tooling could not run: say so without blocking the edit (exit 0 would be silent).
    process.stderr.write(`[specforge] could not run \`just ${recipe}\` (${result.error?.message ?? 'spawn failed'}).\n`)
    process.exit(1)
  }
  if (result.status === 0) return
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim()
  process.stderr.write(`[specforge] \`just ${recipe}\` failed. ${failure}\n\n${output}\n`)
  process.exit(2)
}

run('lint-contracts', 'Fix the contract before continuing:')
run('generate', 'The code made from the contract is stale until it passes:')
