import type { StackDefinition } from '../../../../scripts/stacks.ts'

export default {
  title: 'Hono on Node 26 (cucumber-js)',
  summary: 'TypeScript / Node 26；core 與 web 同一套工具鏈、共用契約型別與 Zod；不需 .NET SDK',
  slot: 'services/core',
  tools: [],
  test: 'pnpm --filter core test:bdd',
  install: [],
  verify: [
    { run: 'pnpm --filter core lint' },
    { run: 'pnpm --filter core typecheck' },
    {
      run: 'pnpm --filter core test:bdd',
      count: { pattern: /(\d+) scenarios? \(\d+ passed\)/, sample: '6 scenarios (6 passed)' },
    },
  ],
  techstack: {
    bdd: '核心 `core`：**cucumber-js**（Node 直接執行 TS + Testcontainers）',
    end: '**`core`**（`services/core`）',
    features: '`specs/truth/features/core/` 由後端 cucumber-js 執行',
    section: `### 後端（\`services/core\`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | 依功能切片，切片只依賴共用層與契約生成物；路由由 \`src/features/<Feature>/<Action>/route.ts\` 自動註冊 |
| 執行環境 | \`Hono\` on \`Node 26\`（直接執行 TS、\`@hono/node-server\`） | 後端執行環境與路由 |
| Request 驗證 | \`@hono/standard-validator\` + \`packages/contracts\` 生成的 Zod | API 邊界的格式與必填驗證 |
| 錯誤格式 | ProblemDetails（RFC 9457） | 領域錯誤 union 與 \`onError\`／\`notFound\` 轉成標準錯誤回應 |
| 限流 | 骨架內建（\`infrastructure/http/rate-limit.ts\`） | 全域固定時間窗（單一實例、in-process） |
| 日誌 | \`console\` | 未預期錯誤寫到標準錯誤輸出 |`,
    data: [
      '| 主鍵產生 | `randomUUIDv7()`（`node:crypto`，Node 26 內建） | UUID v7，應用層產生 |',
      '| ORM | `Drizzle ORM` + `pg`（`drizzle-kit`） | 資料存取與 schema |',
    ],
    tests: [
      '| 後端 BDD techstack | `cucumber-js` + `@testcontainers/postgresql` + `app.request()` | 後端 E2E：跑 `specs/truth/features/core/` Gherkin，程式內打 API 並驗 DB 權威狀態 |',
      '| 架構守門（後端） | `eslint-plugin-boundaries` | VSA 切片隔離 |',
      '| Lint / Format（後端） | `ESLint` + `Biome` | 程式碼規則與排版 |',
    ],
    toolchain: [],
  },
} satisfies StackDefinition
