import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const script = join(here, 'audit_feature_dsl_topology.ts')

const run = (fixture: string) => {
  const r = spawnSync(process.execPath, [script, '--root', join(here, 'fixtures', fixture)], {
    encoding: 'utf8',
  })
  if (r.error || r.status === null) {
    throw new Error(`audit spawn failed: ${r.error?.message ?? `signal ${r.signal}`}
stderr: ${r.stderr}`)
  }
  return { code: r.status, out: r.stdout, err: r.stderr }
}

test('dirty fixture: exit 1 with 7 errors and 2 warnings', () => {
  const { code, out } = run('backend')
  assert.equal(code, 1)
  assert.match(out, /Errors \(7\)/)
  assert.match(out, /Warnings \(2\)/)
  assert.ok(out.includes('介面根 DSL row `回應狀態碼為 201` 只被模組「orders」使用'))
  assert.ok(out.includes('介面根禁止直接放置 feature：root.feature'))
  assert.ok(out.includes('feature 必須恰位於一層功能模組：'))
  assert.ok(out.includes('含 feature 的模組缺少 dsl.md：ghost/dsl.md'))
  assert.ok(out.includes('的 DSL 句型欄必須是單一反引號句型'))
  assert.ok(out.includes('DSL 句型 `訂單已取消` 有多個權威位置：'))
  assert.ok(out.includes('匹配到 2 個 DSL rows：`回應狀態碼為 201`'))
  assert.ok(out.includes('找不到 DSL row：`我看到不存在的頁面`'))
  assert.ok(out.includes('介面根 DSL row `回應狀態碼為 {code}` 只被模組「orders」使用'))
  assert.ok(out.includes('結果：FAILED'))
})

test('escaped pipe phrase matches (no error for it)', () => {
  const { out } = run('backend')
  // the audit really ran (non-vacuous), and its unmatched-step check is live
  assert.ok(out.includes('結果：FAILED'))
  assert.ok(out.includes('找不到 DSL row：`我看到不存在的頁面`'))
  // the escaped-pipe step `輸入 a|b` (dsl row `輸入 a\|b`) matched: no not-found / ambiguity error mentions it
  assert.ok(!out.includes('輸入 a|b'), out)
  assert.ok(!out.includes('a\|b'), out)
})

test('clean fixture: exit 0 and PASSED', () => {
  const { code, out } = run('clean')
  assert.equal(code, 0)
  assert.ok(out.includes('結果：PASSED'))
  assert.ok(!out.includes('Errors ('))
})
