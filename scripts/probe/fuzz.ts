// Random requests made from the contract (Schemathesis, in Docker), sent to a running core: none may
// bring a 500, none outside the contract may be taken, none inside it refused, and every answer must be
// one the contract has. The seed is fixed, so the data is the same each time, but for what comes from the
// core's own answers, such as an id.

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const IMAGE = 'schemathesis/schemathesis:4.36.5'
const CONTRACT = 'contract.json'
const SETTINGS = 'schemathesis.toml'
// Left alone it takes 404 and 409 as a refusal too, and an update made at random nearly always gets one.
const REFUSED = '[checks.negative_data_rejection]\nexpected-statuses = [400, 415]\n'
// PUT /probe-items/total is also a PUT of /probe-items/{id}, so a core may say it allows it.
const BESIDE = '[[operations]]\ninclude-path = "/probe-items/total"\nchecks.allow_header_conformance.enabled = false\n'

// Text with a NUL is refused by rule, not by the contract, so it gets a run of its own that looks only for a 500.
const RUNS: readonly (readonly string[])[] = [
  ['--generation-allow-x00', 'false'],
  ['--generation-allow-x00', 'true', '--checks', 'not_a_server_error', '--phases', 'fuzzing'],
]

// The cores take a time only in UTC (techstack.md) and from the year 100, which the contract's date-time does not say.
export const withTimes = (node: unknown): unknown => {
  if (Array.isArray(node)) return node.map(withTimes)
  if (typeof node !== 'object' || node === null) return node
  const copy = Object.fromEntries(Object.entries(node).map(([key, value]) => [key, withTimes(value)]))
  return copy['format'] === 'date-time' ? { ...copy, pattern: '^(?!00).*Z$' } : copy
}

// What a run found, or undefined: its failures, or all it said when it did not get to testing.
export const fuzzProblem = (status: number | null, output: string): string | undefined => {
  if (status === 0) return undefined
  const [, failures] = /^=+ (?:FAILURES|ERRORS) =+$([\s\S]*)/m.exec(output) ?? []
  return (failures ?? output).trim()
}

type Ran = { readonly status: number | null; readonly output: string }

// Not spawnSync: the caller reads what the core logs, and a core whose log is not read stops answering.
const docker = (args: readonly string[]): Promise<Ran> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    const child = spawn('docker', args, { stdio: ['ignore', 'pipe', 'pipe'] })
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => chunks.push(chunk))
    child.on('error', reject)
    child.on('close', (status) => resolve({ status, output: Buffer.concat(chunks).toString('utf8') }))
  })

// port: where the core serves on this computer. token: sent with every request. log gets all that each run said.
export const fuzz = async (contract: unknown, port: string, token: string, log: (text: string) => void): Promise<readonly string[]> => {
  const dir = mkdtempSync(join(tmpdir(), 'specforge-fuzz-'))
  try {
    writeFileSync(join(dir, CONTRACT), JSON.stringify(withTimes(contract)))
    writeFileSync(join(dir, SETTINGS), `${REFUSED}${BESIDE}`)
    const problems: string[] = []
    for (const options of RUNS) {
      const args = [
        ...['run', '--rm', '-v', `${dir}:/fuzz:ro`, IMAGE, '--config-file', `/fuzz/${SETTINGS}`, 'run', `/fuzz/${CONTRACT}`],
        ...['--url', `http://host.docker.internal:${port}`, '--seed', '1', '--generation-database', 'none', '--header', `Authorization: Bearer ${token}`],
        ...['--continue-on-failure', '--no-color', '--coverage-no-report', ...options],
      ]
      const { status, output } = await docker(args)
      log(output)
      const problem = fuzzProblem(status, output)
      if (problem !== undefined) problems.push(problem)
    }
    return problems
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
