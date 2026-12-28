import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const ROOT = join(import.meta.dirname, '..')
const SOP = join(ROOT, 'skill-form-sop')
const SHARED = join(ROOT, 'shared-rules')
const UPGRADE = join(ROOT, '.claude', 'skills', 'upgrade-stacks')
const MENU = ['build', 'init', 'specify']

const skills = readdirSync(join(ROOT, 'skills')).map((name) => {
  const dir = join(ROOT, 'skills', name)
  return { name, dir, text: readFileSync(join(dir, 'SKILL.md'), 'utf8') }
})
const having = (line: string): string[] => skills.filter(({ text }) => text.includes(`\n${line}\n`)).map(({ name }) => name)

// The format's own checker also sees that every rule, template and skill a step names is there.
for (const { name, dir } of [...skills, { name: 'upgrade-stacks', dir: UPGRADE }, { name: 'skill-form-sop', dir: SOP }]) {
  test(`${name} keeps the skill format`, () => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [join(SOP, 'scripts', 'check.ts'), dir], { encoding: 'utf8' })
    assert.equal(status, 0, stdout + stderr)
  })
}

test("the user's / menu has only init, specify and build; init builds a project, so only the user starts it", () => {
  const others = skills.map(({ name }) => name).filter((name) => !MENU.includes(name))
  assert.deepEqual(having('user-invocable: false'), others)
  assert.deepEqual(having('disable-model-invocation: true'), ['init'])
})

test('every copy of the constitution is the one in skill-form-sop', () => {
  const law = join('rules', 'shared', 'constitution.md')
  for (const copy of [join(SHARED, 'constitution.md'), join(UPGRADE, law)]) {
    assert.equal(readFileSync(copy, 'utf8'), readFileSync(join(SOP, law), 'utf8'), copy)
  }
})

test('every file in shared-rules/ is loaded by a skill', () => {
  const files = existsSync(SHARED) ? readdirSync(SHARED) : []
  assert.deepEqual(files.filter((file) => !skills.some(({ text }) => text.includes(`/shared-rules/${file}`))), [])
})

test('file and directory names are ASCII', () => {
  const { stdout } = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
  assert.deepEqual(stdout.split('\0').filter((path) => /[^\x00-\x7F]/.test(path)), [])
})
