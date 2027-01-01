// The sample feature the real run gives a product project (project/, on the probe of scripts/probe/), and
// the ways to get it wrong on purpose. `just check` must pass with the sample as it is; after each
// group of edits below, `just` must be red and say every one of `says`. A group holds edits
// that show in different examples, so one run tells them all.

import { execFile } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const BINDINGS = 'specs/truth/features/bindings.yaml'
const RUN = 'packages/acceptance/src/run.ts'
const API = 'packages/acceptance/src/api.ts'
const BROWSER = 'packages/acceptance/src/browser.ts'
const FEATURE = 'specs/truth/features/probe-items.feature'
const MORE = 'specs/truth/features/probe-items.ai.feature'
const PAGE = 'apps/web/components/features/probe/probe-items.tsx'

type Edit = { readonly path: string; readonly from: string; readonly to: string }
type Group = {
  readonly what: string
  readonly run: string
  readonly edits: readonly Edit[]
  readonly says: readonly RegExp[]
}

export const GROUPS: readonly Group[] = [
  {
    what: '新的例子還沒做就過了',
    // The commit before the sample went in: every example is new, and the product already does them.
    run: 'accept-red core HEAD~1',
    edits: [],
    says: [/還沒做就過了：\S*封存一筆/],
  },
  {
    what: '綁定沒有檢查句子說的名稱',
    run: 'accept check',
    edits: [{ path: BINDINGS, from: "core: { status: 200, response: { name: '{name}' } }", to: 'core: { status: 200 }' }],
    says: [/「打開的是項目 "\{name\}"」的 \{name\} 沒有用到/],
  },
  {
    what: '看的人沒有自己的畫面；沒有一端做或驗的句子；檢查的值指到沒有的欄位，或少了欄位',
    run: 'accept check',
    edits: [
      { path: FEATURE, from: 'Then 小明看得到項目 "甲"', to: 'Then 小美看得到項目 "甲"' },
      { path: BINDINGS, from: "web: { value: { 狀態: '{state}', 顯示說明: true }, list: { 項目: ['數量 {quantity}'] } }", to: 'web: { skip: 不驗 }' },
      { path: BINDINGS, from: 'core: { call: totalProbeItems }', to: 'core: { skip: 不做 }' },
      { path: BINDINGS, from: "core: { row: { name: '{name}' } }", to: "core: { row: { id: 'probe_items[name={name}]' } }" },
      { path: BINDINGS, from: "response: { id: 'probe_items[name={name}].id'", to: "response: { id: 'probe_items[name={name}].nope'" },
    ],
    says: [/小美還沒有畫面/, /「表單的狀態還是啟用中.*」：沒有一端驗這一句/, /「小明看一共有幾筆」：沒有一端從頭做到尾/, /「probe_items\[name=甲\]」少了欄位/, /資料模型的 probe_items 沒有欄位 nope/],
  },
  {
    what: '綁定說會新增、會改、會刪的，沒有發生；時間差一小時',
    run: 'accept core',
    edits: [
      { path: BINDINGS, from: 'changes: [+probe_items]', to: 'changes: [+probe_items, +probe_items]' },
      { path: BINDINGS, from: "'probe_items[name={name}].updated_at?'", to: "'probe_items[name={name}].note'" },
      { path: BINDINGS, from: "同時送出只在 core 測 }\n    changes: ['probe_items[name={name}].status']", to: "同時送出只在 core 測 }\n    changes: ['-probe_items[name={name}]']" },
      { path: BINDINGS, from: "remindAt: 'local({day} 18:00)'", to: "remindAt: 'local({day} 19:00)'" },
    ],
    says: [/產品沒做到］\S*新增一筆\n.*多了 1 筆，例子說的是 2 筆/, /產品沒做到］\S*封存一筆\n.*的 note，值還是一樣/, /產品沒做到］\S*兩個人同時封存同一筆\n.*例子說會刪掉，還在/, /產品沒做到］\S*提醒時間照業務時區\n\s+response 應該是/],
  },
  {
    what: '那一列不在，也說看不到；清單的名稱只有一部分一樣；單選選到別的',
    run: 'accept web',
    edits: [
      { path: BINDINGS, from: "web: { notSee: '{name}' }", to: "web: { within: '{name}', notSee: '{name}' }" },
      { path: MORE, from: '清單由上到下是 "甲 2 瓶"、"甲"', to: '清單由上到下是 "甲"、"甲"' },
      { path: PAGE, from: 'create.mutate({', to: 'setInitial(SHOWN.archived)\n    create.mutate({' },
    ],
    says: [/產品沒做到］\S*只看啟用中的\n\s+notSee/, /產品沒做到］\S*名稱像的項目照順序排\n\s+list 應該是/, /產品沒做到］\S*新增之後表單不變\n\s+value 應該是/],
  },
  {
    what: '改到例子沒說的資料；動作失敗了，例子卻沒說會失敗',
    run: 'accept core',
    edits: [
      { path: BINDINGS, from: "封存「{name}」' }] }\n    changes: ['probe_items[name={name}].status', 'probe_items[name={name}].updated_at?']", to: "封存「{name}」' }] }" },
      { path: BINDINGS, from: '    rejected: true\n', to: '' },
    ],
    says: [/封存一筆\n\s+例子沒說會改到 probe_items/, /產品沒做到］\S*數量是 1001/],
  },
  {
    what: '測試碼漏做檢查；「看不到」寫成永遠通過',
    run: 'accept core',
    edits: [
      { path: RUN, from: "if (['call',", to: "if (['row', 'call'," },
      { path: API, from: 'noRow: () =>', to: 'noRow: () => true ||' },
    ],
    says: [/測試漏做檢查］\S*封存一筆\n\s+少做了檢查/, /數量是 1001\n.*的 noRow 換成錯的值 .*還是通過/],
  },
  {
    what: '提示在畫面外；篩選沒有作用；網頁自己出錯',
    run: 'accept web',
    edits: [
      { path: PAGE, from: '<p role="alert">', to: "<p role=\"alert\" style={{ position: 'absolute', top: 5000 }}>" },
      { path: PAGE, from: 'status === undefined ? {} : { status }', to: '{}' },
      { path: PAGE, from: 'onClick={onArchive}', to: "onClick={() => {\n        onArchive()\n        throw new Error('網頁自己出錯')\n      }}" },
    ],
    says: [/產品沒做到］\S*數量是 1001/, /產品沒做到］\S*只看啟用中的/, /產品沒做到］\S*封存一筆\n.*網頁自己出錯/],
  },
  {
    what: '連不上 core 時，畫面上沒有提示；少了雛形有的按鈕',
    run: 'accept web',
    edits: [{ path: PAGE, from: "?? (list.isError ? '讀不到清單，請稍後再試' : undefined)", to: '' }, { path: PAGE, from: '重新整理（', to: '更新（' }],
    says: [/產品沒做到］每一端都做的檢查\n.*listProbeItems/, /雛形有「button 重新整理（…）」，成品沒有/],
  },
  {
    what: '網頁的「看不到」寫成永遠通過',
    run: 'accept web',
    edits: [{ path: BROWSER, from: 'notSee: async () =>', to: 'notSee: async () => true ||' }],
    says: [/的 notSee 換成錯的值 .*還是通過/],
  },
]

const just = (dir: string, run: string): Promise<{ readonly ok: boolean; readonly output: string }> =>
  new Promise((resolve) => {
    execFile('just', run.split(' '), { cwd: dir, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) =>
      resolve({ ok: error === null, output: `${stdout}${stderr}`.replaceAll('\r\n', '\n') }),
    )
  })

// What the acceptance tests let through, one line for each group that was not red for its reason.
export const wrongMissed = async (dir: string): Promise<readonly string[]> => {
  const missed: string[] = []
  for (const { what, run, edits, says } of GROUPS) {
    const kept = new Map(edits.map(({ path }) => [path, readFileSync(join(dir, path), 'utf8')]))
    try {
      for (const { path, from, to } of edits) {
        const text = readFileSync(join(dir, path), 'utf8')
        if (text.split(from).length !== 2) throw new Error(`${path} 裡要剛好有一處「${from}」`)
        writeFileSync(join(dir, path), text.replace(from, () => to))
      }
      const { ok, output } = await just(dir, run)
      const silent = says.filter((one) => !one.test(output))
      if (ok || silent.length > 0) missed.push(`${what}：沒有說 ${silent.map(String).join('、')}\n${output}`)
    } finally {
      for (const [path, text] of kept) writeFileSync(join(dir, path), text)
    }
  }
  return missed
}
