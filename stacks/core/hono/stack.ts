import type { StackDefinition } from '../../registry.ts'

export default {
  title: 'Hono on Node 26 (cucumber-js)',
  summary: 'TypeScript / Node 26；core 與 web 同一套工具鏈、共用契約型別與 Zod；不需 .NET SDK',
  slot: 'services/core',
  tools: [],
  fills: {
    CATALOG: `hono: ^5.0.0
"@hono/node-server": ^2.0.0
"@hono/standard-validator": ^0.4.0
# drizzle-orm 與 drizzle-kit 沒有宣告彼此的相容範圍，要一起升級：drizzle-kit 寫的 migration 由 drizzle-orm 套用。
drizzle-orm: ^0.45.0
drizzle-kit: ^0.31.0
"@cucumber/cucumber": ^13.0.0
"@testcontainers/postgresql": ^12.0.0`,
    ALLOW_BUILDS: `cpu-features: false # 來自 @testcontainers/postgresql → dockerode → ssh2：可選的原生加速
esbuild: false # 來自 drizzle-kit（含其 @esbuild-kit/esm-loader）：平台 binary 由 optional 依賴提供
protobufjs: false # 來自 @testcontainers/postgresql → dockerode → @grpc/proto-loader：postinstall 只做版本檢查
ssh2: false # 來自 @testcontainers/postgresql → dockerode：只在經 SSH 連遠端 Docker 時用到，原生加速可選`,
  },
  // The Tier 1 pipeline, the baseline steps, the test harness and the lint, type and test settings.
  protected: [
    'src/app.ts',
    'src/server.ts',
    'src/config.ts',
    'src/infrastructure/db/migrate.ts',
    // Where migrations go and how names are cased: the migration check reads it too.
    'drizzle.config.ts',
    'src/infrastructure/http/**',
    'src/infrastructure/routing/**',
    'tests/smoke/**',
    'tests/support/hooks.ts',
    'tests/support/database.ts',
    'cucumber.json',
    'eslint.rules.ts',
  ],
  test: 'pnpm --filter core test:bdd',
  dev: 'pnpm --filter core dev',
  migration: 'pnpm --filter core exec drizzle-kit generate --name {{name}}',
  testServer: {
    run: 'pnpm --filter core start',
    env: {
      // In development the core applies the migrations when it starts.
      NODE_ENV: 'development',
      PORT: '5100',
      DATABASE_URL: 'postgres://postgres:dev-only-postgres-password@localhost:5433/{{PROJECT_DB_NAME}}',
      CORS_ORIGIN: 'http://localhost:3100',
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
  ],
  techstack: {
    bdd: '核心 `core`：**cucumber-js**（Node 直接執行 TS + Testcontainers）',
    end: '**`core`**（`services/core`）',
    features: '`specs/truth/features/core/` 由後端 cucumber-js 執行',
    section: `### 後端（\`services/core\`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | 依功能切片，切片只依賴共用層與契約生成物；路由由 \`src/features/<Feature>/<Action>/route.ts\` 自動註冊 |
| 執行環境 | \`Hono\` on \`Node\`（直接執行 TS、\`@hono/node-server\`） | 後端執行環境與路由 |
| Request 驗證 | \`@hono/standard-validator\` + \`packages/contracts\` 生成的 Zod | API 邊界的格式與必填驗證 |
| 錯誤格式 | ProblemDetails（RFC 9457） | 領域錯誤 union 與 \`onError\`／\`notFound\` 轉成標準錯誤回應 |
| 限流 | 骨架內建（\`infrastructure/http/rate-limit.ts\`） | 全域固定時間窗（單一實例、in-process） |
| 日誌 | \`console\` | 未預期錯誤寫到標準錯誤輸出 |`,
    data: [
      '| 主鍵產生 | `randomUUIDv7()`（`node:crypto` 內建） | UUID v7，應用層產生 |',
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
