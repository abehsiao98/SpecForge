import type { StackDefinition } from '../../registry.ts'

export default {
  title: 'Next.js App Router',
  summary: 'Next.js 16 App Router；用真的瀏覽器驗收',
  slot: 'apps/web',
  languages: ['typescript'],
  tools: [],
  fills: {
    CATALOG: `next: 16.5.3
react: 19.3.1
react-dom: 19.3.1
"@types/react": 19.3.4
"@types/react-dom": 19.3.0
zustand: 5.1.1
eslint-plugin-react-hooks: 7.1.1
playwright-bdd: 9.2.1
tailwindcss: 4.3.5
"@tailwindcss/postcss": 4.3.5
shadcn: 4.24.1
radix-ui: 1.10.1
class-variance-authority: 0.7.1
cn: 0.5.2
lucide-react: 1.98.0
tw-animate-css: 1.5.0
recharts: 3.11.3
"@tanstack/react-form": 1.33.6
babel-plugin-react-compiler: 1.0.0`,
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
    'e2e/acceptance-host.ts',
    'e2e/check-build.ts',
    'e2e/hooks.ts',
    'e2e/teardown.ts',
    'e2e/under-test.ts',
    'playwright.config.ts',
    'eslint.rules.ts',
  ],
  // shadcn's init and add install packages through pnpm, however shadcn itself is run.
  packageCommands: ['npx *shadcn*', 'pnpm *shadcn*'],
  ignore: ['.next', '.features-gen', 'test-results', 'playwright-report'],
  test: 'pnpm --filter web test:bdd',
  acceptance: 'pnpm --filter web acceptance',
  dev: 'pnpm --filter web dev',
  install: ['pnpm --filter web exec playwright install chromium'],
  verify: [
    { run: 'pnpm --filter web lint' },
    { run: 'pnpm --filter web typecheck' },
    { run: 'pnpm --filter web check:build' },
    { run: 'pnpm --filter web test:bdd', count: { pattern: /(\d+) passed/, sample: '  3 passed (4.1s)' } },
    { run: 'just accept web' },
  ],
  techstack: {
    end: '**`web`**（`apps/web`）',
    section: `### 前端（\`apps/web\`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Web 框架 | \`Next.js\`（App Router） | webapp；頁面可在伺服器端產生，之後要做 SEO 不必換框架 |
| UI | \`Tailwind CSS\` + \`shadcn/ui\` | 樣式與元件，常用的元件已經在專案裡 |
| 圖表 | \`Recharts\` | 畫圖表，經 \`shadcn/ui\` 的圖表元件用 |
| Client 狀態 | \`Zustand\` | client 端 UI 狀態 |
| 伺服器資料 | \`TanStack Query\` | 取資料與快取；公開的頁面由伺服器先取一次 |
| 表單 | \`TanStack Form\` | 欄位的值和錯誤，用契約的 Zod schema 檢查 |
| API client | \`@hey-api/openapi-ts\`（client plugin：\`@hey-api/client-fetch\`，內建） | 消費 \`packages/contracts\` 由 \`specs/truth/contracts/openapi.yaml\` 生成的型別安全 client（web／mobile 共用） |
| 呼叫後端 | \`lib/api.ts\`（契約生成的 client） | 禁止原生 \`fetch()\`；後端位址只在這裡由 \`NEXT_PUBLIC_API_BASE_URL\` 設定 |`,
    data: [],
    tests: [
      '| 基線測試（web） | `playwright-bdd` | 只跑 `specs/baseline/web/`：從瀏覽器連得到真的 core |',
      '| 架構守門（web） | `eslint-plugin-boundaries` | 切片與層級隔離 |',
      '| Lint / Format（web） | `ESLint` + `Biome` | 型別安全規則與排版 |',
    ],
    toolchain: [],
  },
} satisfies StackDefinition
