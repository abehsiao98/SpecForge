import type { StackDefinition } from '../../../../scripts/stacks.ts'

export default {
  title: 'Next.js App Router (playwright-bdd)',
  summary: 'Next.js 16 App Router；畫面以 playwright-bdd 驗收',
  slot: 'apps/web',
  tools: [],
  test: 'pnpm --filter web test:bdd',
  install: ['pnpm --filter web exec playwright install chromium'],
  verify: [
    { run: 'pnpm --filter web lint' },
    { run: 'pnpm --filter web typecheck' },
    { run: 'pnpm --filter web test:bdd', count: { pattern: /(\d+) passed/, sample: '  3 passed (4.1s)' } },
  ],
  techstack: {
    bdd: 'web：**playwright-bdd**',
    end: '**`web`**（`apps/web`）',
    features: '`specs/truth/features/web/` 由 web playwright-bdd 執行',
    section: `### 前端（\`apps/web\`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Web 框架 | \`Next.js 16\`（App Router） | 需要 SEO 的 webapp |
| UI | \`Tailwind CSS 4\` + \`shadcn/ui\` | 樣式與元件；由 \`/build\` 按功能安裝 |
| Client 狀態 | \`Zustand 5\` | client 端 UI 狀態 |
| 伺服器資料 | \`TanStack Query 5\` | Client Component 的資料抓取與快取；由 \`/build\` 按功能安裝 |
| API client | \`@hey-api/openapi-ts\`（client plugin：\`@hey-api/client-fetch\`，內建） | 消費 \`packages/contracts\` 由 \`specs/truth/contracts/openapi.yaml\` 生成的型別安全 client（web／mobile 共用） |
| 呼叫後端 | \`serverFetch\` / \`clientFetch\`（\`lib/\`） | 禁止原生 \`fetch()\`；base URL 只來自 \`NEXT_PUBLIC_API_BASE_URL\` |`,
    data: [],
    tests: [
      '| 前端 BDD techstack | `playwright-bdd`（`Playwright` + Gherkin） | web E2E：`bddgen` 由 `specs/truth/features/web/` Gherkin 產生測試後以 `playwright test` 執行，操作畫面並對到後端權威狀態 |',
      '| 架構守門（web） | `eslint-plugin-boundaries` | 切片與層級隔離 |',
      '| Lint / Format（web） | `ESLint` + `Biome` | 型別安全規則與排版 |',
    ],
    toolchain: [],
  },
} satisfies StackDefinition
