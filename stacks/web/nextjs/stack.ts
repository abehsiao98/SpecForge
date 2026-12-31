import type { StackDefinition } from '../../registry.ts'

export default {
  title: 'Next.js App Router (playwright-bdd)',
  summary: 'Next.js 16 App Router；畫面以 playwright-bdd 驗收',
  slot: 'apps/web',
  languages: ['typescript'],
  tools: [],
  fills: {
    CATALOG: `next: 16.5.2
react: 19.3.1
react-dom: 19.3.1
"@types/react": 19.3.4
"@types/react-dom": 19.3.0
zustand: 5.1.0
eslint-plugin-react-hooks: 7.1.1
"@playwright/test": 1.66.0
playwright-bdd: 9.2.1
# 以下是 /build-product 依功能才裝的套件（含 shadcn 加元件時裝的基礎依賴），版本和其餘一樣寫死在這裡。
tailwindcss: 4.3.5
"@tailwindcss/postcss": 4.3.5
shadcn: 4.24.1
radix-ui: 1.9.0
class-variance-authority: 0.7.1
cn: 0.5.2
lucide-react: 1.93.0
tw-animate-css: 1.5.0`,
    ALLOW_BUILDS: 'sharp: true',
  },
  // The security headers, the settings, the one way to call the backend, the baseline steps and the page they call
  // the core from, the test database's reset and teardown, and the lint, type and test settings.
  protected: [
    'next.config.ts',
    'lib/api.ts',
    'lib/config.ts',
    'instrumentation.ts',
    'e2e/steps/smoke.steps.ts',
    'app/backend-status/**',
    'e2e/hooks.ts',
    'e2e/teardown.ts',
    'playwright.config.ts',
    'eslint.rules.ts',
  ],
  // shadcn's init and add install packages through pnpm, however shadcn itself is run.
  packageCommands: ['npx *shadcn*', 'pnpm *shadcn*'],
  ignore: ['.next', '.features-gen', 'test-results', 'playwright-report'],
  test: 'pnpm --filter web test:bdd',
  dev: 'pnpm --filter web dev',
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
| Web 框架 | \`Next.js\`（App Router） | webapp；頁面可在伺服器端產生，之後要做 SEO 不必換框架 |
| UI | \`Tailwind CSS\` + \`shadcn/ui\` | 樣式與元件；由 \`/build-product\` 按功能安裝 |
| Client 狀態 | \`Zustand\` | client 端 UI 狀態 |
| 伺服器資料 | \`TanStack Query\` | Client Component 的資料抓取與快取；由 \`/build-product\` 按功能安裝 |
| API client | \`@hey-api/openapi-ts\`（client plugin：\`@hey-api/client-fetch\`，內建） | 消費 \`packages/contracts\` 由 \`specs/truth/contracts/openapi.yaml\` 生成的型別安全 client（web／mobile 共用） |
| 呼叫後端 | \`lib/api.ts\`（契約生成的 client） | 禁止原生 \`fetch()\`；後端位址只在這裡由 \`NEXT_PUBLIC_API_BASE_URL\` 設定 |`,
    data: [],
    tests: [
      '| 前端 BDD techstack | `playwright-bdd`（`Playwright` + Gherkin） | web E2E：`bddgen` 由 `specs/truth/features/web/` Gherkin 產生測試後以 `playwright test` 執行，操作畫面、打真的 core（測試資料庫在每個 scenario 前清空） |',
      '| 架構守門（web） | `eslint-plugin-boundaries` | 切片與層級隔離 |',
      '| Lint / Format（web） | `ESLint` + `Biome` | 型別安全規則與排版 |',
    ],
    toolchain: [],
  },
} satisfies StackDefinition
