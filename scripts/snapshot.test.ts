import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'

const SNAPSHOT = join(import.meta.dirname, '..', 'skills', 'refactor-product-code', 'scripts', 'snapshot.ts')
const root = mkdtempSync(join(tmpdir(), 'snapshot-'))
after(() => rmSync(root, { recursive: true, force: true }))

const run = (file: string, args: string[], cwd = root) => spawnSync(file, args, { cwd, encoding: 'utf8' })
const git = (...args: string[]): string => {
  const { status, stdout, stderr } = run('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false', ...args])
  assert.equal(status, 0, stderr)
  return stdout.trim()
}
const snapshot = (command: string, cwd = root) => run(process.execPath, [SNAPSHOT, command], cwd)
const write = (file: string, text: string): void => writeFileSync(join(root, file), text)
const read = (file: string): string => readFileSync(join(root, file), 'utf8')

test('restore puts back what the round wrote but never committed, and leaves what the user staged', () => {
  git('init', '--quiet')
  mkdirSync(join(root, 'src'))
  write('.gitignore', 'dist\n')
  write('src/old.ts', 'committed')
  write('src/gone.ts', 'committed')
  git('add', '--all')
  git('commit', '--quiet', '--message', 'init')
  assert.equal(snapshot('restore').status, 2, 'nothing was saved yet')

  write('src/old.ts', 'green')
  write('src/new 檔.ts', 'green')
  git('add', 'src/old.ts')
  const staged = git('diff', '--cached')
  assert.equal(snapshot('save').status, 0)
  assert.match(snapshot('changed').stdout, /沒有改到檔案/)

  write('src/old.ts', 'broken')
  write('src/new 檔.ts', 'broken')
  write('src/extra.ts', 'broken')
  write('dist', 'built')
  rmSync(join(root, 'src/gone.ts'))
  assert.deepEqual(snapshot('changed', join(root, 'src')).stdout.trim().split('\n').sort(), ['A src/extra.ts', 'D src/gone.ts', 'M src/new 檔.ts', 'M src/old.ts'])

  const { status, stdout, stderr } = snapshot('restore')
  assert.equal(status, 0, stderr)
  assert.deepEqual([read('src/old.ts'), read('src/new 檔.ts'), read('src/gone.ts')], ['green', 'green', 'committed'])
  assert.equal(existsSync(join(root, 'src/extra.ts')), false)
  assert.equal(read('dist'), 'built', 'git ignores it, so it is not ours')
  assert.equal(git('diff', '--cached'), staged)
  const tree = /git show ([0-9a-f]+):/.exec(stdout)?.[1]
  assert.equal(git('show', `${tree}:src/old.ts`), 'broken', 'what was undone can still be read')
})
