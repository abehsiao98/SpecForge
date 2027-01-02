import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import { changedLines, type Ranges, readReport, type Survivor } from './mutants.ts'

// Breaks the core's code in one small place at a time and runs a feature's examples on each: one that
// stays green is a place where the product could be wrong and no test would tell. The core's own tool
// breaks the code (ACCEPTANCE_MUTATION, see stacks/registry.ts); what to break, for how long, and what
// it found are the same for every core.

const zPoint = z.object({ line: z.number(), column: z.number() })
const zMutant = z.object({
  id: z.string(),
  mutatorName: z.string(),
  replacement: z.string().default(''),
  status: z.string(),
  location: z.object({ start: zPoint, end: zPoint }),
})
const zReport = z.object({
  files: z.record(z.string(), z.object({ source: z.string(), mutants: z.array(zMutant) })),
})

// How long one feature may take. What the code does is broken first, its texts only in the time left.
const LIMIT = 5 * 60 * 1000
// What a tool may need before it breaks anything.
const READY = 90 * 1000
const KINDS = ['code', 'text'] as const
const WORKERS = Math.min(6, Math.max(1, Math.floor(availableParallelism() / 2)))

type Options = {
  readonly root: string
  readonly git: (...args: readonly string[]) => string
  readonly say: (text: string) => void
  readonly since: string
  readonly feature: string
  // The files of this feature: what another one alone uses would only look unseen.
  readonly files: readonly string[]
  // How the examples run on one broken core: the arguments for node.
  readonly test: readonly string[]
}

const isInside = (path: string, files: readonly string[]): boolean =>
  files.some((file) => path === file || path.startsWith(`${file}/`))

export const mutate = (options: Options): number => {
  const { root, git, say, feature } = options
  const began = Date.now()
  const command = process.env['ACCEPTANCE_MUTATION'] ?? ''
  const pathspec = (process.env['ACCEPTANCE_MUTATED'] ?? '').split(' ')
  const changed: Ranges = {
    // With the lines around them: what spans several lines is broken only when all of them are given. The
    // rest undoes what a user's own git settings would do to the output.
    ...changedLines(
      git(
        'diff',
        '--unified=3',
        '--no-color',
        '--no-ext-diff',
        '--src-prefix=a/',
        '--dst-prefix=b/',
        options.since,
        '--',
        ...pathspec,
      ),
    ),
    ...Object.fromEntries(
      git('ls-files', '--others', '--exclude-standard', '--', ...pathspec)
        .split('\n')
        .filter((path) => path !== '')
        .map((path) => [path, [[1, readFileSync(join(root, path), 'utf8').split('\n').length]]]),
    ),
  }
  const files = options.files.map((file) => file.replaceAll('\\', '/').replace(/\/$/, ''))
  const unknown = files.filter(
    (file) => !Object.keys(changed).some((path) => isInside(path, [file])),
  )
  if (unknown.length > 0) {
    say(`這一輪沒有改過：${unknown.join('、')}。改過的有：${Object.keys(changed).join('、')}`)
    return 2
  }
  const chosen = Object.entries(changed).filter(([path]) => isInside(path, files))
  const left = Object.keys(changed).filter((path) => !isInside(path, files))

  const work = mkdtempSync(join(tmpdir(), 'mutation-'))
  const all = { caught: 0, survivors: [] as Survivor[], notRun: [] as Survivor[] }
  const unbuilt = new Set<string>()
  const broken = new Set<string>()
  const skipped: string[] = []
  try {
    for (const kind of KINDS) {
      if (kind === 'text' && Date.now() - began > LIMIT - READY) {
        skipped.push('改壞文字的都沒跑')
        continue
      }
      const report = join(work, `${kind}.json`)
      const late = join(work, kind)
      mkdirSync(late)
      const { status, stdout, stderr } = spawnSync(command, {
        cwd: root,
        shell: true,
        encoding: 'utf8',
        maxBuffer: 64_000_000,
        env: {
          ...process.env,
          MUTATION_FILES: JSON.stringify(Object.fromEntries(chosen)),
          MUTATION_KIND: kind,
          MUTATION_TEST: JSON.stringify(options.test),
          MUTATION_WORKERS: String(WORKERS),
          MUTATION_REPORT: report,
          MUTATION_LATE: late,
          MUTATION_END: String(began + LIMIT),
        },
      })
      if (status !== 0 || !existsSync(report)) {
        say(`突變測試沒跑成功：\n${`${stdout}${stderr}`.slice(-4000)}`)
        return 2
      }
      const found = readReport(
        zReport.parse(JSON.parse(readFileSync(report, 'utf8'))),
        new Set(readdirSync(late)),
        chosen.map(([path]) => path),
      )
      all.caught += found.caught
      all.survivors.push(...found.survivors)
      all.notRun.push(...found.notRun)
      for (const place of found.unbuilt) unbuilt.add(place)
      for (const path of found.files) broken.add(path)
    }
  } finally {
    rmSync(work, { recursive: true, force: true })
  }

  const list = (ones: readonly Survivor[]): readonly string[] =>
    ones.map(({ place, from, to }) => `- ${place}\n  原本：${from}\n  改成：${to}`)
  const seconds = Math.round((Date.now() - began) / 1000)
  say(
    `${feature}：改壞 ${all.caught + all.survivors.length} 處，${all.survivors.length} 處沒有測試變紅，${seconds} 秒`,
  )
  for (const line of list(all.survivors)) say(line)
  if (all.notRun.length + skipped.length > 0) {
    say(
      `時間到了沒跑完：${[...skipped, ...(all.notRun.length > 0 ? [`${all.notRun.length} 處`] : [])].join('，')}`,
    )
    for (const line of list(all.notRun)) say(line)
  }
  if (unbuilt.size > 0) say(`改壞之後編譯不過、沒辦法試的：${[...unbuilt].join('、')}`)
  const whole = chosen.map(([path]) => path).filter((path) => !broken.has(path))
  if (whole.length > 0) say(`沒有地方可以改壞的檔案：${whole.join('、')}`)
  if (left.length > 0) say(`這一輪改過、這次沒有要改壞的檔案：${left.join('、')}`)
  return 0
}

// The broken place this run is for; none on the tool's first run, on the code as it is.
const mutant = (): string | undefined =>
  process.env['MUTANT'] ?? process.env['__STRYKER_ACTIVE_MUTANT__']

// Says that nothing was learned about it. Without this, a run that ends green would count as unseen.
export const leaveNotRun = (): void => {
  const [late, id] = [process.env['MUTATION_LATE'], mutant()]
  if (late !== undefined && id !== undefined) writeFileSync(join(late, id), '')
}

export const isLate = (): boolean =>
  mutant() !== undefined &&
  Date.now() > Number(process.env['MUTATION_END'] ?? Number.POSITIVE_INFINITY)
