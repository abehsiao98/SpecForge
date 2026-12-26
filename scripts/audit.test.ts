import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const AUDIT = fileURLToPath(new URL('../skills/write-interface-gherkin/scripts/audit.ts', import.meta.url))
const ACCEPTANCE = 'specs/plans/001-coupon/acceptance/apply-coupon.feature'
const CORE = 'specs/truth/features/core/orders/apply-coupon.feature'
const WEB = 'specs/truth/features/web/orders/apply-coupon.feature'
const ORDERS_DSL = 'specs/truth/features/core/orders/dsl.md'

const good: Record<string, string> = {
  [ACCEPTANCE]: 'Feature: 使用折扣碼\n  Rule: 折扣碼可以折 100 元\n    Example: 訂單 500 元\n',
  [CORE]: 'Feature: 使用折扣碼\n  Rule: 折扣碼可以折 100 元\n    Example: 訂單 500 元\n      Given 訂單金額是 500 元\n      When 使用折扣碼 "SAVE100"\n      Then 訂單金額變成 400 元\n',
  [ORDERS_DSL]: '# core／orders 的 DSL\n\n## `訂單金額是 {amount} 元`\n\n- 做法：存一筆訂單\n\n## `使用折扣碼 "{code}"`\n\n- 做法：送出折扣碼\n\n## `訂單金額變成 {amount} 元`\n\n- 檢查：再讀一次訂單\n',
}

// Runs the audit in a project that differs from the good one only by the given files.
const audit = (changes: Record<string, string> = {}, round = '001-coupon'): { code: number | null; output: string } => {
  const root = mkdtempSync(join(tmpdir(), 'audit-'))
  try {
    for (const [file, text] of Object.entries({ ...good, ...changes })) {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      writeFileSync(join(root, file), text)
    }
    const { status, stdout, stderr } = spawnSync(process.execPath, [AUDIT, round], { cwd: root, encoding: 'utf8' })
    return { code: status, output: stdout + stderr }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const edited = (file: string, from: string, to: string): Record<string, string> => {
  assert.ok(good[file]?.includes(from), `${file} has no ${from}`)
  return { [file]: good[file].replace(from, () => to) }
}

const finds = (changes: Record<string, string>, message: RegExp): void => {
  const { code, output } = audit(changes)
  assert.match(output, message)
  assert.equal(code, 1)
}

test('passes when every sentence and every rule is matched', () => {
  const { code, output } = audit()
  assert.match(output, /通過：1 條驗收規則都有接住，3 步都對到 3 句 DSL/)
  assert.equal(code, 0)
})

test('reports a sentence the DSL lacks', () => {
  finds(edited(CORE, '使用折扣碼 "SAVE100"', '取消折扣碼 "SAVE100"'), /DSL 沒有這一句：取消折扣碼/)
})

test('reports a sentence that matches two of the DSL', () => {
  finds(edited(ORDERS_DSL, '## `使用折扣碼 "{code}"`', '## `使用折扣碼 "SAVE100"`\n\n## `使用折扣碼 "{code}"`'), /對到 2 句 DSL/)
})

test('reports a DSL sentence written twice on one end', () => {
  finds({ 'specs/truth/features/core/dsl.md': '## `使用折扣碼 "{code}"`\n' }, /同一句寫了 2 次/)
})

test('reports a DSL sentence no step uses', () => {
  finds(edited(ORDERS_DSL, '## `訂單金額是', '## `購物車是空的`\n\n## `訂單金額是'), /沒有任何一步用到這一句/)
})

test('reports an acceptance rule no end takes', () => {
  finds(edited(ACCEPTANCE, 'Feature: 使用折扣碼\n', 'Feature: 使用折扣碼\n  Rule: 折扣碼只能用一次\n'), /沒有任何一端接住這條規則：折扣碼只能用一次/)
})

test('reports a changed or dropped rule that is still there', () => {
  finds(edited(ACCEPTANCE, 'Rule: 折扣碼可以折 100 元', 'Rule: 折扣碼可以折 50 元\n    原本：折扣碼可以折 100 元'), /已經改掉、刪掉.*折扣碼可以折 100 元/)
  finds({ 'specs/plans/001-coupon/acceptance/global.feature': 'Feature: 全部\n  刪除：折扣碼可以折 100 元\n', [ACCEPTANCE]: 'Feature: 使用折扣碼\n' }, /已經改掉、刪掉.*折扣碼可以折 100 元/)
})

test('reports a rule no round asked for, such as one renamed within the round', () => {
  finds(edited(ACCEPTANCE, 'Rule: 折扣碼可以折 100 元', 'Rule: 折扣碼可以折 50 元'), /使用者沒審過這條規則.*折扣碼可以折 100 元/)
})

// Round 000 asked for the 100 rule. Round 001 is the one being checked.
const EARLIER = 'specs/plans/000-orders/acceptance/apply-coupon.feature'
const asked = good[ACCEPTANCE] ?? ''

test('keeps the rules of earlier rounds, and reports one that went missing', () => {
  assert.equal(audit({ [EARLIER]: asked, [ACCEPTANCE]: 'Feature: 使用折扣碼\n' }).code, 0)
  finds({ [EARLIER]: asked.replace('100 元', '50 元'), [ACCEPTANCE]: asked }, /沒有任何一端接住這條規則：折扣碼可以折 50 元/)
})

test('takes a rule back when a later round asks for it again', () => {
  const dropped = 'Feature: 使用折扣碼\n  刪除：折扣碼可以折 100 元\n'
  assert.equal(audit({ 'specs/plans/000-orders/acceptance/drop.feature': dropped }).code, 0)
  finds({ [EARLIER]: asked, [ACCEPTANCE]: dropped }, /已經改掉、刪掉.*折扣碼可以折 100 元/)
})

test('leaves out the rounds after the one it checks', () => {
  const waiting = 'Feature: 使用折扣碼\n  刪除：折扣碼可以折 100 元\n\n  Rule: 折扣碼可以折 50 元\n    Example: 訂單 500 元\n'
  assert.equal(audit({ 'specs/plans/002-half/acceptance/apply-coupon.feature': waiting }).code, 0)
})

test('reports a feature outside an end and a module', () => {
  finds({ 'specs/truth/features/core/loose.feature': 'Feature: 放錯\n' }, /放錯地方/)
})

test('reads a number only where the DSL has one', () => {
  finds(edited(CORE, '訂單金額變成 400 元', '訂單金額變成 很多 元'), /DSL 沒有這一句：訂單金額變成 很多 元/)
  const outline = good[CORE]?.replace('Example: 訂單 500 元', 'Scenario Outline: 折扣').replace('變成 400 元', '變成 <after> 元') ?? ''
  assert.equal(audit({ [CORE]: outline }).code, 0)
})

test('lets each end have sentences of its own, and ignores quoted blocks', () => {
  const web = {
    [WEB]: 'Feature: 使用折扣碼\n  Rule: 折扣碼可以折 100 元\n    Example: 輸入折扣碼\n      When 使用折扣碼 "SAVE100"\n        """\n        Then 這是資料\n        """\n',
    'specs/truth/features/web/orders/dsl.md': '## `使用折扣碼 "{code}"`\n\n- 做法：在畫面上輸入\n',
  }
  assert.equal(audit(web).code, 0)
})

test('cannot check a round that does not exist', () => {
  assert.equal(audit({}, '009-nothing').code, 2)
})
