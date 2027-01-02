// What `just mutate` breaks, and how it reads what the core's tool found.

export type Range = readonly [first: number, last: number]
export type Ranges = Readonly<Record<string, readonly Range[]>>

// What both tools write (mutation-testing-report-schema).
type Point = { readonly line: number; readonly column: number }
type Mutant = {
  readonly id: string
  readonly mutatorName: string
  readonly replacement: string
  readonly status: string
  readonly location: { readonly start: Point; readonly end: Point }
}
export type Report = {
  readonly files: Readonly<
    Record<string, { readonly source: string; readonly mutants: readonly Mutant[] }>
  >
}

export type Survivor = { readonly place: string; readonly from: string; readonly to: string }
export type Found = {
  readonly caught: number
  readonly survivors: readonly Survivor[]
  readonly notRun: readonly Survivor[]
  // Broken so that it no longer builds: nothing was learned there.
  readonly unbuilt: readonly string[]
  // The files with a place to break.
  readonly files: readonly string[]
}

// The lines a `git diff` shows, by file.
export const changedLines = (diff: string): Ranges => {
  const files: Record<string, Range[]> = {}
  let path = ''
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) path = line.replace(/^\+\+\+ (?:b\/)?/, '').trimEnd()
    const [, first, count = '1'] = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line) ?? []
    if (first === undefined || count === '0') continue
    files[path] = [...(files[path] ?? []), [Number(first), Number(first) + Number(count) - 1]]
  }
  return files
}

const shown = (text: string): string => {
  const line = text.replaceAll(/\s+/g, ' ').trim()
  return line.length > 160 ? `${line.slice(0, 160)}…` : line
}

const textAt = (source: string, { start, end }: Mutant['location']): string => {
  const lines = source.split(/\r?\n/).slice(start.line - 1, end.line)
  const last = lines.length - 1
  return lines
    .map((line, i) =>
      line.slice(i === 0 ? start.column - 1 : 0, i === last ? end.column - 1 : undefined),
    )
    .join('\n')
}

// Out of time, a mutant's run ends green at once and leaves its id in `late`.
// `files` are from the project root; a tool may write them from the core's folder, or whole.
export const readReport = (
  report: Report,
  late: ReadonlySet<string>,
  files: readonly string[],
): Found => {
  const found = {
    caught: 0,
    survivors: [] as Survivor[],
    notRun: [] as Survivor[],
    unbuilt: [] as string[],
    files: [] as string[],
  }
  for (const [written, { source, mutants }] of Object.entries(report.files)) {
    const named = `/${written.replaceAll('\\', '/')}`
    const path = files.find((file) => `/${file}`.endsWith(named) || named.endsWith(`/${file}`))
    // .NET's report also lists the files it left alone.
    if (path === undefined) continue
    if (mutants.some(({ status }) => status !== 'Ignored')) found.files.push(path)
    for (const mutant of mutants) {
      const { status, location, replacement, mutatorName } = mutant
      const one = {
        place: `${path}:${location.start.line}`,
        from: shown(textAt(source, location)),
        to: shown(replacement) || `（${mutatorName}）`,
      }
      if (late.has(mutant.id)) found.notRun.push(one)
      else if (status === 'Survived' || status === 'NoCoverage') found.survivors.push(one)
      else if (status === 'Killed' || status === 'Timeout') found.caught += 1
      else if (status !== 'Ignored') found.unbuilt.push(one.place)
    }
  }
  return found
}
