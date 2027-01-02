// The sample feature the real run gives a product project (project/, on the probe of scripts/probe/), and
// the ways to get it wrong on purpose. `just check` must pass with the sample as it is; after each
// group of edits below, `just` must be red and say every one of `says`. A group holds edits
// that show in different examples, so one run tells them all.

import { execFile } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const BINDINGS = 'specs/truth/features/bindings.yaml'
const RUN = 'packages/acceptance/src/run.ts'
const API = 'packages/acceptance/src/api.ts'
const BROWSER = 'packages/acceptance/src/browser.ts'
const FEATURE = 'specs/truth/features/probe-items.feature'
const MORE = 'specs/truth/features/probe-items.ai.feature'
const HONO = 'services/core/src/features/ProbeItems'
const DOTNET = 'services/core/Api/Features/ProbeItems'
const PAGE = 'apps/web/components/features/probe/probe-items.tsx'
const FIELD = 'apps/web/components/ui/field.tsx'
const QUERY = 'apps/web/lib/probe-list.ts'
const CLOCK = 'apps/web/e2e/under-test.ts'
const DETAIL = 'apps/web/components/features/probe/probe-item.tsx'

type Edit = { readonly path: string; readonly from: string; readonly to: string }
type Group = {
  readonly what: string
  // Of one core's own code; the others are the same for every core.
  readonly core?: 'hono' | 'dotnet'
  readonly run: string
  readonly edits: readonly Edit[]
  readonly says: readonly RegExp[]
}

const HONO_LIST = `${HONO}/List/route.ts`
const HONO_ANSWER = '    return answer({ items: items.map(toContract), total })'
const DOTNET_LIST = `${DOTNET}/ListProbeItems/ListProbeItemsEndpoint.cs`
const DOTNET_ANSWER = '        return TypedResults.Ok(new ProbeItemPage'
const EF: Edit = { path: DOTNET_LIST, from: 'using Microsoft.AspNetCore.Http.HttpResults;', to: 'using Microsoft.AspNetCore.Http.HttpResults;\nusing Microsoft.EntityFrameworkCore;' }
const ASKED_TOO_MUCH = [/listProbeItems：probe_items 變多，同一句就查了 \d+ 次/, /新增有三行的\n\s+createProbeItem 一次就把同一句查了 3 次/]
const READ_TOO_MUCH = [/listProbeItems：只要 1 筆，probe_items 變多，卻多讀回 \d+ 筆/]
const NO_INDEX = [/probe_items 的排序 name 沒有索引/, /probe_items 的篩選 points 沒有索引/]

export const GROUPS: readonly Group[] = [
  {
    what: '一筆一筆查資料庫',
    core: 'hono',
    run: 'accept core',
    edits: [
      { path: HONO_LIST, from: HONO_ANSWER, to: `    await Promise.all(items.map(({ id }) => db.select().from(probeItems).where(eq(probeItems.id, id))))\n${HONO_ANSWER}` },
      { path: `${HONO}/Create/route.ts`, from: "    assertDefined(row, 'The insert returned no row')", to: "    assertDefined(row, 'The insert returned no row')\n    await Promise.all(body.lines.map(() => db.$count(probeItems)))" },
    ],
    says: ASKED_TOO_MUCH,
  },
  {
    what: '整張表讀進程式才篩選',
    core: 'hono',
    run: 'accept core',
    edits: [{ path: HONO_LIST, from: HONO_ANSWER, to: `    await db.select().from(probeItems)\n${HONO_ANSWER}` }],
    says: READ_TOO_MUCH,
  },
  {
    what: '照沒有索引的欄位排序、篩選',
    core: 'hono',
    run: 'accept core',
    edits: [
      { path: HONO_LIST, from: 'desc(probeItems.updatedAt)', to: 'desc(probeItems.name)' },
      { path: `${HONO}/Total/route.ts`, from: 'db.$count(probeItems)', to: 'db.$count(probeItems, sql`${probeItems.points} >= 0`)' },
      { path: `${HONO}/Total/route.ts`, from: "import { probeItems }", to: "import { sql } from 'drizzle-orm'\nimport { probeItems }" },
    ],
    says: NO_INDEX,
  },
  {
    what: '不管要幾筆，全部都回',
    core: 'hono',
    run: 'accept core',
    edits: [{ path: HONO_LIST, from: 'readPage(db, probeItems, query, {', to: 'readPage(db, probeItems, { limit: 1000, offset: 0 }, {' }],
    says: [/listProbeItems：limit=1 卻回了 \d+ 筆/],
  },
  {
    what: '不管第幾頁，都回第一頁',
    core: 'hono',
    run: 'accept core',
    edits: [{ path: HONO_LIST, from: 'readPage(db, probeItems, query, {', to: 'readPage(db, probeItems, { ...query, offset: 0 }, {' }],
    says: [/listProbeItems：offset=1 拿到的不是從第 2 筆開始/],
  },
  {
    what: '同時送出的請求一送就失敗，還是有報告',
    core: 'hono',
    run: 'accept core',
    edits: [{ path: `${HONO}/Update/route.ts`, from: '    const { version, remindAt, ...fields } = body\n', to: "    if (body.status === 'archived') throw new Error('壞了')\n    const { version, remindAt, ...fields } = body\n" }],
    says: [/產品沒做到］.*兩個人同時封存同一筆\n.*回 500，契約沒有寫這個狀態碼/],
  },
  {
    what: '不管要幾筆，全部都回',
    core: 'dotnet',
    run: 'accept core',
    edits: [EF, { path: DOTNET_LIST, from: 'await paging.ReadAsync(sorted, ct)', to: '(await sorted.ToListAsync(ct), (await paging.ReadAsync(sorted, ct)).Total)' }],
    says: [/listProbeItems：limit=1 卻回了 \d+ 筆/],
  },
  {
    what: '一筆一筆查資料庫',
    core: 'dotnet',
    run: 'accept core',
    edits: [
      EF,
      { path: DOTNET_LIST, from: DOTNET_ANSWER, to: `        foreach (var row in items)\n        {\n            await db.Set<ProbeItemRow>().FirstAsync(x => x.Id == row.Id, ct);\n        }\n\n${DOTNET_ANSWER}` },
      { path: `${DOTNET}/CreateProbeItem/CreateProbeItemEndpoint.cs`, from: EF.from, to: EF.to },
      { path: `${DOTNET}/CreateProbeItem/CreateProbeItemEndpoint.cs`, from: '        return TypedResults.Created(', to: '        foreach (var line in request.Lines)\n        {\n            await db.Set<ProbeItemRow>().CountAsync(x => x.Name == line.Name, ct);\n        }\n\n        return TypedResults.Created(' },
    ],
    says: ASKED_TOO_MUCH,
  },
  {
    what: '整張表讀進程式才篩選',
    core: 'dotnet',
    run: 'accept core',
    edits: [EF, { path: DOTNET_LIST, from: DOTNET_ANSWER, to: `        await db.Set<ProbeItemRow>().ToListAsync(ct);\n${DOTNET_ANSWER}` }],
    says: READ_TOO_MUCH,
  },
  {
    what: '照沒有索引的欄位排序、篩選',
    core: 'dotnet',
    run: 'accept core',
    edits: [
      { path: DOTNET_LIST, from: 'rows.OrderByDescending(row => row.UpdatedAt)', to: 'rows.OrderByDescending(row => row.Name)' },
      { path: `${DOTNET}/TotalProbeItems/TotalProbeItemsEndpoint.cs`, from: 'CountAsync(ct)', to: 'CountAsync(row => row.Points >= 0, ct)' },
    ],
    says: NO_INDEX,
  },
  {
    what: '一個查詢讀兩個集合，資料重複相乘',
    core: 'dotnet',
    run: 'accept core',
    edits: [
      EF,
      { path: DOTNET_LIST, from: DOTNET_ANSWER, to: `        try\n        {\n            await db.Set<ProbeItemRow>().Select(x => new { x.Id, Same = db.Set<ProbeItemRow>().Where(y => y.Name == x.Name).ToList(), Like = db.Set<ProbeItemRow>().Where(y => y.Status == x.Status).ToList() }).ToListAsync(ct);\n        }\n        catch (InvalidOperationException error) when (error.Message.Contains("MultipleCollectionIncludeWarning", StringComparison.Ordinal))\n        {\n            total = -1;\n        }\n\n${DOTNET_ANSWER}` },
      { path: BINDINGS, from: "core: { row: { name: '{name}' } }", to: "core: { response: { total: 1 }, row: { name: '{name}' } }" },
    ],
    says: [/只看啟用中的\n\s+response 應該是 \{"total":1\}.*"total":-1/],
  },
  {
    what: '新的例子還沒做就過了',
    // The commit before the sample went in: every example is new, and the product already does them.
    run: 'accept-red core HEAD~1',
    edits: [],
    says: [/還沒做就過了：.*封存只改狀態：封存一筆/],
  },
  {
    what: '綁定沒有檢查句子說的名稱',
    run: 'accept check',
    edits: [{ path: BINDINGS, from: "core: { status: 200, response: { name: '{name}' } }", to: 'core: { status: 200 }' }, { path: BINDINGS, from: "web: { value: { 名稱: '{name}' } }\n  - step: 項目改名成", to: "web: { value: { 名稱: 甲 } }\n  - step: 項目改名成" }],
    says: [/「打開的是項目 "\{name\}"」的 \{name\} 沒有用到/],
  },
  {
    what: '表格的一列和產品不一樣',
    run: 'accept core',
    edits: [{ path: MORE, from: '        | 乙   | 已封存 |\n        | 甲   | 啟用中 |', to: '        | 乙   | 啟用中 |\n        | 甲   | 啟用中 |' }],
    says: [/產品沒做到］.*每一筆的狀態\n\s+row 應該是/],
  },
  {
    what: '表格有一欄、句子下面有多行文字沒有人讀；Given 呼叫 API',
    run: 'accept check',
    edits: [
      { path: BINDINGS, from: "core: { row: { name: '{名稱}', status: '{狀態:state}' } }\n    web: { within: '{名稱}', see: '{狀態}' }", to: "core: { row: { name: '{名稱}' } }\n    web: { see: '{名稱}' }" },
      { path: MORE, from: '      When 小明看一共有幾筆\n', to: '      When 小明看一共有幾筆\n        """\n        只算啟用中的\n        """\n' },
      { path: BINDINGS, from: '    empty: [probe_items]\n', to: '    empty: [probe_items]\n    core: { call: listProbeItems }\n' },
    ],
    says: [/「清單有這些項目」的表格欄 狀態 沒有用到/, /「小明看一共有幾筆」下面的多行文字沒有人讀/, /是 Given，不能寫 core/],
  },
  {
    what: '只驗有被拒絕，沒驗是哪一個欄位的錯；同名的列舉有好幾種，沒寫明是哪一個值；表格有的欄在 each 外面',
    run: 'accept check',
    edits: [
      { path: BINDINGS, from: "core: { status: 400, field: { quantity: '{message}' } }", to: 'core: { status: 400 }' },
      { path: BINDINGS, from: "name: '項目{#}', status: active,", to: "name: '項目{#}'," },
      { path: BINDINGS, from: "response: { name: '{name}', lineNames: [{ each: '{行}' }] }", to: "response: { name: '{name}{行}', lineNames: [{ each: '{行}' }] }" },
    ],
    says: [/說會被拒絕的，core 要寫 field/, /契約有好幾種不同的 status，probe_items 的 status 要寫明/, /的表格欄有的在 each 裡、有的在外面/],
  },
  {
    what: '看的人沒有自己的畫面；沒有一端做或驗的句子；檢查的值指到沒有的欄位，或少了欄位；可能不會發生的沒有人驗',
    run: 'accept check',
    edits: [
      { path: FEATURE, from: 'Then 小明看得到項目 "甲"', to: 'Then 小美看得到項目 "甲"' },
      { path: BINDINGS, from: "web: { value: { 狀態: '{state}', 顯示說明: true }, list: { 項目: ['數量 {quantity}'] } }", to: 'web: { skip: 不驗 }' },
      { path: BINDINGS, from: 'core: { call: totalProbeItems }', to: 'core: { skip: 不做 }' },
      { path: BINDINGS, from: '只能新增一行 }\n    changes: [+probe_items]', to: '只能新增一行 }\n    changes: [+probe_items?]' },
      { path: BINDINGS, from: "core: { row: { name: '{name}' } }", to: "core: { row: { id: 'probe_items[name={name}]' } }" },
      { path: BINDINGS, from: "response: { id: 'probe_items[name={name}].id'", to: "response: { id: 'probe_items[name={name}].nope'" },
    ],
    says: [/小美還沒有畫面/, /「表單的狀態還是啟用中.*」：沒有一端驗這一句/, /「小明看一共有幾筆」：沒有一端從頭做到尾/, /「probe_items\[name=甲\]」少了欄位/, /「小明新增項目 "甲"，有這幾行.*」：changes 有加 \? 的/, /資料模型的 probe_items 沒有欄位 nope/],
  },
  {
    what: '綁定說會新增、會改、會刪的，沒有發生；時間差一小時',
    run: 'accept core',
    edits: [
      { path: BINDINGS, from: '{ click: 新增 }] }\n    changes: [+probe_items]', to: '{ click: 新增 }] }\n    changes: [+probe_items, +probe_items]' },
      { path: BINDINGS, from: '只能新增一行 }\n    changes: [+probe_items]', to: '只能新增一行 }\n    changes: [{ each: +probe_items }]' },
      { path: BINDINGS, from: "'probe_items[name={name}].updated_at?'", to: "'probe_items[name={name}].note'" },
      { path: BINDINGS, from: "同時送出只在 core 測 }\n    changes: ['probe_items[name={name}].status']", to: "同時送出只在 core 測 }\n    changes: ['-probe_items[name={name}]']" },
      { path: BINDINGS, from: "remindAt: 'local({day} 18:00)'", to: "remindAt: 'local({day} 19:00)'" },
    ],
    says: [/產品沒做到］.*新增一筆\n.*多了 1 筆，例子說的是 2 筆/, /產品沒做到］.*新增有三行的\n.*多了 1 筆，例子說的是 3 筆/, /產品沒做到］.*封存一筆\n.*的 note，值還是一樣/, /產品沒做到］.*兩個人同時封存同一筆\n.*例子說會刪掉，還在/, /產品沒做到］.*提醒時間照業務時區\n\s+response 應該是/],
  },
  {
    what: '那一列不在，也說看不到；清單的名稱只有一部分一樣；單選選到別的；網頁的伺服器印真的今天',
    run: 'accept web',
    edits: [
      { path: BINDINGS, from: "web: { notSee: '{name}' }", to: "web: { within: '{name}', notSee: '{name}' }" },
      { path: MORE, from: '清單由上到下是 "甲 2 瓶"、"甲"', to: '清單由上到下是 "甲"、"甲"' },
      { path: PAGE, from: 'next: () => EMPTY', to: "next: () => ({ ...EMPTY, status: 'archived' })" },
      { path: CLOCK, from: 'asked.getStore() ?? ', to: '' },
    ],
    says: [/產品沒做到］.*只看啟用中的\n\s+notSee/, /產品沒做到］.*名稱像的項目照順序排\n\s+list 應該是/, /產品沒做到］.*新增之後表單不變\n\s+value 應該是/, /產品沒做到］.*印得出今天\n.*畫面出錯/],
  },
  {
    what: '改到例子沒說的資料；動作失敗了，例子卻沒說會失敗',
    run: 'accept core',
    edits: [
      { path: BINDINGS, from: "封存「{name}」' }] }\n    changes: ['probe_items[name={name}].status', 'probe_items[name={name}].updated_at?']", to: "封存「{name}」' }] }" },
      { path: BINDINGS, from: '    rejected: true\n', to: '' },
    ],
    says: [/封存一筆\n\s+例子沒說會改到 probe_items/, /產品沒做到］.*數量是 1001/],
  },
  {
    what: '測試碼漏做檢查；「看不到」寫成永遠通過',
    run: 'accept core',
    edits: [
      { path: RUN, from: "if (['call',", to: "if (['row', 'call'," },
      { path: API, from: 'noRow: () =>', to: 'noRow: () => true ||' },
    ],
    says: [/測試漏做檢查］.*封存一筆\n\s+少做了檢查/, /數量是 1001\n.*的 noRow 換成錯的值 .*還是通過/],
  },
  {
    what: '提示在畫面外；篩選沒有作用；網頁自己出錯；說看不到，其實分成兩段印在畫面上',
    run: 'accept web',
    edits: [
      { path: FIELD, from: 'role="alert"', to: "role=\"alert\"\n      style={{ position: 'absolute', top: 5000 }}" },
      { path: BINDINGS, from: "web: { within: '{name}', see: '數量 {quantity}' }", to: "web: { within: '{name}', notSee: '數量 {quantity}' }" },
      { path: PAGE, from: '<span>數量 {item.quantity}</span>', to: '<span className="flex"><i>數量 </i><i>{item.quantity}</i></span>' },
      { path: QUERY, from: 'status === undefined ? {} : { status }', to: '{}' },
      { path: PAGE, from: 'onClick={onArchive}', to: "onClick={() => {\n        onArchive()\n        throw new Error('網頁自己出錯')\n      }}" },
    ],
    says: [/產品沒做到］.*數量是 1001/, /產品沒做到］.*只看啟用中的/, /產品沒做到］.*封存一筆\n.*網頁自己出錯/, /產品沒做到］.*新增一筆\n\s+notSee/],
  },
  {
    what: '連不上 core 時，畫面上沒有提示；少了雛形有的按鈕',
    run: 'accept web',
    edits: [{ path: PAGE, from: 'query={list}', to: 'query={{ ...list, error: null }}' }, { path: DETAIL, from: 'query={item}', to: 'query={{ ...item, error: null }}' }, { path: PAGE, from: '重新整理（', to: '更新（' }],
    says: [/連不上 listProbeItems 時，畫面沒有提示/, /連不上 getProbeItem 時，畫面沒有提示/, /雛形有「button 重新整理（…）」，成品沒有/],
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
// Looser bindings, and the place `just mutate` must then say no test sees: the list's order.
export const LOOSER: readonly Edit[] = [
  { path: BINDINGS, from: "    core: { list: { name: ['{first}', '{second}'] } }", to: '    core: { skip: 順序只看畫面 }' },
  { path: BINDINGS, from: "    core: { list: { name: ['{name}'] } }", to: '    core: { skip: 順序只看畫面 }' },
]
const MUTATED = {
  hono: { file: HONO_LIST, seen: /原本：query\.sort === 'oldest'\n\s+改成：true/, unseen: /原本：query\.sort === 'oldest'\n\s+改成：false/ },
  dotnet: { file: DOTNET_LIST, seen: /原本：rows\.OrderByDescending\n\s+改成：rows\.OrderBy\n/, unseen: /原本：rows\.OrderBy\n\s+改成：rows\.OrderByDescending\n/ },
}

// What `just mutate` got wrong on the sample, as it is and with the looser test. Nothing asks for the
// other order, so no test ever sees that one.
export const mutationMissed = async (dir: string): Promise<readonly string[]> => {
  const { file, seen, unseen } = MUTATED[existsSync(join(dir, 'services/core/package.json')) ? 'hono' : 'dotnet']
  const missed: string[] = []
  const look = async (what: string, isSeen: boolean): Promise<void> => {
    const { ok, output } = await just(dir, `mutate HEAD~1 probe-items ${file}`)
    const said = output.replaceAll('\r\n', '\n')
    if (!ok || !unseen.test(said) || seen.test(said) === isSeen) missed.push(`${what}：\n${output}`)
  }
  await look('測試原本的樣子，只有沒人要的那種排序抓不到', true)
  const path = join(dir, BINDINGS)
  const kept = readFileSync(path, 'utf8')
  try {
    writeFileSync(path, LOOSER.reduce((text, { from, to }) => text.replace(from, () => to), kept))
    await look('測試放鬆之後，排序反了也抓不到', false)
  } finally {
    writeFileSync(path, kept)
  }
  return missed
}

export const wrongMissed = async (dir: string): Promise<readonly string[]> => {
  const missed: string[] = []
  const own = existsSync(join(dir, 'services/core/package.json')) ? 'hono' : 'dotnet'
  for (const { what, run, edits, says } of GROUPS.filter(({ core }) => core === undefined || core === own)) {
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
