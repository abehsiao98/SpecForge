import type { StackDefinition } from '../../registry.ts'

export default {
  title: 'Hono on Node 26',
  summary: 'TypeScript / Node 26；core 與 web 同一套工具鏈、共用契約型別與 Zod',
  slot: 'services/core',
  languages: ['typescript'],
  tools: [],
  fills: {
    CATALOG: `hono: 5.0.3
"@hono/node-server": 2.1.13
"@hono/standard-validator": 0.4.2
# drizzle-orm 與 drizzle-kit 沒有宣告彼此的相容範圍，要一起升級：drizzle-kit 寫的 migration 由 drizzle-orm 套用。
drizzle-orm: 0.45.4
drizzle-kit: 0.31.11
"@cucumber/cucumber": 13.3.0
"@testcontainers/postgresql": 12.2.3`,
    ALLOW_BUILDS: `cpu-features: false # 來自 @testcontainers/postgresql → dockerode → ssh2：可選的原生加速
esbuild: false # 來自 drizzle-kit（含其 @esbuild-kit/esm-loader）：平台 binary 由 optional 依賴提供
protobufjs: false # 來自 @testcontainers/postgresql → dockerode → @grpc/proto-loader：postinstall 只做版本檢查
ssh2: false # 來自 @testcontainers/postgresql → dockerode：只在經 SSH 連遠端 Docker 時用到，原生加速可選`,
  },
  // The Tier 1 pipeline, the row stamps, the migrations, the baseline steps, the test harness and the
  // lint, type and test settings.
  protected: [
    'src/app.ts',
    'src/server.ts',
    'src/config.ts',
    'src/infrastructure/db/client.ts',
    'src/infrastructure/db/conflicts.ts',
    'src/infrastructure/db/migrate.ts',
    'src/infrastructure/db/paging.ts',
    'src/infrastructure/db/rows.ts',
    'src/infrastructure/db/transaction.ts',
    // Written by `just migration`; a hand edit (a value for the rows already there) is the user's call.
    'drizzle/**',
    // Where migrations go and how names are cased: the migration check reads it too.
    'drizzle.config.ts',
    'src/infrastructure/http/**',
    'src/infrastructure/routing/**',
    'src/infrastructure/time/**',
    'tests/smoke/**',
    'tests/acceptance-host.ts',
    'tests/support/hooks.ts',
    'tests/support/database.ts',
    'tests/support/clock.steps.ts',
    'tests/support/contract-routes.ts',
    'cucumber.json',
    'eslint.rules.ts',
  ],
  test: 'pnpm --filter core test:bdd',
  acceptance: 'node services/core/tests/acceptance-host.ts',
  dev: 'pnpm --filter core dev',
  migration: {
    add: 'pnpm --filter core exec drizzle-kit generate --name {{name}}',
    // drizzle/meta/ holds drizzle-kit's journal and snapshots.
    files: ['drizzle/*.sql'],
    risks: [
      { pattern: /\bDROP TABLE\b/i, means: '刪除資料表：表裡的資料一起刪掉' },
      { pattern: /\bDROP COLUMN\b/i, means: '刪除欄位：欄位裡的資料一起刪掉' },
      { pattern: /\bRENAME (TO|COLUMN)\b/i, means: '改資料表或欄位的名稱：還用舊名稱的查詢會失敗' },
      { pattern: /\bSET DATA TYPE\b/i, means: '改欄位的型別：舊資料可能轉不過去' },
      { pattern: /\bSET NOT NULL\b/i, means: '選填欄位改成必填：舊資料裡沒有值的要先補值' },
      // Each statement ends at its semicolon; with a DEFAULT in it, the old rows take that value.
      {
        pattern: /\bADD COLUMN\b(?![^;]*\bDEFAULT\b)[^;]*\bNOT NULL\b/i,
        means: '既有的資料表加必填欄位：舊資料要補值，否則套用時失敗',
      },
      {
        pattern: /\bADD COLUMN\b(?=[^;]*\bDEFAULT\b)[^;]*\bNOT NULL\b/i,
        means: '既有的資料表加必填欄位：舊資料都填入預設值，確認這個值對它們是對的',
      },
      // A table this migration creates has no rows yet: (?<!…) skips the keys of one created above (its
      // unique constraints are inside its CREATE TABLE).
      {
        pattern:
          /\bADD CONSTRAINT "[^"]+" UNIQUE\b|\bCREATE UNIQUE INDEX "[^"]+" ON ((?:"[^"]+"\.)?"[^"]+")(?<!CREATE TABLE \1[\s\S]*)/i,
        means: '既有的資料表加唯一鍵：舊資料不能有重複的值，否則套用時失敗',
      },
      {
        pattern: /\bALTER TABLE ((?:"[^"]+"\.)?"[^"]+") ADD CONSTRAINT "[^"]+" FOREIGN KEY\b(?<!CREATE TABLE \1[\s\S]*)/i,
        means: '既有的資料表加外鍵：舊資料參照的資料都要存在，否則套用時失敗',
      },
    ],
  },
  testServer: {
    run: 'pnpm --filter core start',
    env: {
      // In development the core applies the migrations when it starts.
      NODE_ENV: 'development',
      PORT: '5100',
      DATABASE_URL: 'postgres://postgres:dev-only-postgres-password@localhost:5433/{{PROJECT_DB_NAME}}',
      CORS_ORIGIN: 'http://localhost:3100',
      // The tests send far more in a second than a person does.
      RATE_LIMIT_PER_SECOND: '1000000',
    },
  },
  install: [],
  verify: [
    { run: 'pnpm --filter core lint' },
    { run: 'pnpm --filter core typecheck' },
    {
      run: 'pnpm --filter core test:bdd',
      count: { pattern: /(\d+) scenarios? \(\d+ passed\)/, sample: '6 scenarios (6 passed)' },
    },
    { run: 'just accept core' },
  ],
  techstack: {
    end: '**`core`**（`services/core`）',
    section: `### 後端（\`services/core\`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | 依功能切片，切片只依賴共用層與契約生成物；路由由 \`src/features/<Feature>/<Action>/route.ts\` 自動註冊 |
| 執行環境 | \`Hono\` on \`Node\`（直接執行 TS、\`@hono/node-server\`） | 後端執行環境與路由 |
| Request 驗證 | \`@hono/standard-validator\` + \`packages/contracts\` 生成的 Zod | API 邊界的格式與必填驗證 |
| 錯誤格式 | ProblemDetails（RFC 9457） | 領域錯誤 union 與 \`onError\`／\`notFound\` 轉成標準錯誤回應；資料衝突回 409 |
| 限流 | 骨架內建（\`infrastructure/http/rate-limit.ts\`） | 全域固定時間窗（單一實例、in-process） |
| 日誌 | \`console\`（每行一個 JSON） | 每個請求一行，帶追蹤編號；未預期錯誤帶 stack |
| 時間 | \`deps.clock\`（\`now()\`、\`today()\`） | 業務時區的「今天」；features、domain 讀系統時間由 lint 擋 |`,
    data: [
      '| 主鍵產生 | `randomUUIDv7()`（`node:crypto` 內建） | UUID v7，應用層產生 |',
      '| ORM | `Drizzle ORM` + `pg`（`drizzle-kit`） | 資料存取與 schema |',
    ],
    tests: [
      '| 基線測試（後端） | `cucumber-js` + `@testcontainers/postgresql` + `app.request()` | 只跑 `specs/baseline/core/`：資安、時鐘、資料慣例 |',
      '| 架構守門（後端） | `eslint-plugin-boundaries` | VSA 切片隔離 |',
      '| Lint / Format（後端） | `ESLint` + `Biome` | 程式碼規則與排版 |',
    ],
    toolchain: [],
  },
} satisfies StackDefinition
