// Brings a product project's acceptance tests (packages/acceptance/src/) up to this repo's, for when they
// were wrong: the one part of a built project that is ever updated (docs/decisions.md, "stack 與版本").
// Run it only after the real run passed. It replaces that folder and touches nothing else, actions.ts
// included, and leaves the commit to whoever runs it.
//
//   node scripts/update-acceptance.ts <product project>

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { deriveNames, filesUnder, fill, projectValues, STACKS } from '../skills/new-project/scripts/new-project.ts'

const FOLDER = 'packages/acceptance/src'
const FROM = join(STACKS, 'shared', 'acceptance', 'skeleton', FOLDER)

// The paths it wrote or deleted.
export const updateAcceptance = (project: string): readonly string[] => {
  const to = join(project, FOLDER)
  if (!existsSync(to)) throw new Error(`${project} 沒有 ${FOLDER}：不是有通用測試碼的產品專案`)
  const { name } = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8')) as { name: string }
  const values = projectValues(deriveNames(name, name))
  const files = filesUnder(FROM)
  const gone = filesUnder(to).filter((path) => !files.includes(path))
  const changed = files.filter((path) => {
    const text = fill(readFileSync(join(FROM, path), 'utf8'), values)
    const target = join(to, path)
    if (existsSync(target) && readFileSync(target, 'utf8') === text) return false
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, text)
    return true
  })
  for (const path of gone) rmSync(join(to, path))
  return [...changed, ...gone.map((path) => `${path}（刪掉）`)]
}

if (import.meta.main) {
  const [project] = process.argv.slice(2)
  if (project === undefined) {
    console.error('用法：node scripts/update-acceptance.ts <產品專案的資料夾>')
    process.exit(1)
  }
  const paths = updateAcceptance(project)
  console.log(paths.length === 0 ? '已經是最新的，沒有改任何檔案' : `更新了 ${FOLDER}：\n${paths.map((path) => `- ${path}`).join('\n')}`)
}
