import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { AstBuilder, compile, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin'
import { IdGenerator } from '@cucumber/messages'

export type Kind = 'Given' | 'When' | 'Then'
export type Sentence = {
  readonly text: string
  readonly kind: Kind
  // The step's table, one record per row under the header.
  readonly table: readonly Readonly<Record<string, string>>[]
  readonly columns: readonly string[]
  readonly hasDocString: boolean
}
export type Example = {
  readonly feature: string
  readonly name: string
  readonly sentences: readonly Sentence[]
}

const KINDS: Readonly<Record<string, Kind>> = { Context: 'Given', Action: 'When', Outcome: 'Then' }

export const examplesIn = (file: string, text: string): readonly Example[] => {
  const id = IdGenerator.incrementing()
  const parser = new Parser(new AstBuilder(id), new GherkinClassicTokenMatcher())
  const document = parser.parse(text)
  // Two rules may each have an example of the same title.
  const rules = new Map(
    (document.feature?.children ?? []).flatMap(({ rule }) =>
      (rule?.children ?? []).flatMap(({ scenario }) =>
        scenario === undefined ? [] : [[scenario.id, `${rule?.name ?? ''}：`] as const],
      ),
    ),
  )
  return compile(document, file, id).map((pickle) => ({
    // todo-creation.feature is the reviewed one, todo-creation.ai.feature holds the AI's examples of it.
    feature: file.replace(/(\.ai)?\.feature$/, ''),
    name: `${file}：${rules.get(pickle.astNodeIds[0] ?? '') ?? ''}${pickle.name}`,
    sentences: pickle.steps.map((step) => {
      const kind = KINDS[step.type ?? '']
      if (kind === undefined)
        throw new Error(`${file}：看不出「${step.text}」是 Given、When 還是 Then`)
      const [header, ...rows] = (step.argument?.dataTable?.rows ?? []).map((row) =>
        row.cells.map((cell) => cell.value),
      )
      const table = rows.map((row) =>
        Object.fromEntries((header ?? []).map((name, i) => [name, row[i] ?? ''])),
      )
      return {
        text: step.text,
        kind,
        table,
        columns: header ?? [],
        hasDocString: step.argument?.docString !== undefined,
      }
    }),
  }))
}

export const readExamples = (dir: string): readonly Example[] =>
  (existsSync(dir) ? readdirSync(dir) : [])
    .filter((file) => file.endsWith('.feature'))
    .toSorted()
    .flatMap((file) => examplesIn(file, readFileSync(join(dir, file), 'utf8')))
