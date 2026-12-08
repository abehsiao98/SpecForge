# 前端技術規格：Next.js

> 本文件是 `apps/frontend/nextjs-web` 的技術細節與資料夾結構。
> 本專案無驗證／授權（no auth）。
> 語法以 Context7 查到的最新文件為準。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **Next.js (App Router)** |
| UI / Styling | **TailwindCSS + Shadcn UI** |
| State Management | **Zustand** |
| Validation | **Zod**——Route Handler request body 驗證；型別以 `z.infer` 推導 |
| Client-Side Fetching | **TanStack Query**——僅 Client Component（Server Component 用 @hey-api/client-next） |
| API Client | **@hey-api/openapi-ts + @hey-api/client-next**——plugin `'@hey-api/client-next'`（獨立套件）；精確版號 |
| PWA | **Serwist**——精確版號 |
| Linter / Formatter | **Biome + ESLint**——Biome 排版、ESLint 架構糾察 |
| Architecture Guard | **eslint-plugin-boundaries** |
| E2E / BDD Testing | **playwright-bdd**（Playwright + Gherkin feature） |
| TS Loader | **tsx** |
| TypeScript | **typescript** |
| React | **react + react-dom** |

### 版本解析策略

template 用 `${PLACEHOLDER}`，`/init` scaffold 時以 `npm view <pkg>@<major> version` 取得最新穩定版填入。

---

## 資料夾結構

```text
apps/frontend/nextjs-web/
├── app/
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ui/                         # Shadcn UI
│   └── features/                   # 功能性組件
├── lib/
│   └── api/                        # @hey-api/openapi-ts 產出 — 禁止手動修改；tsconfig 排除此目錄的 type-check
│       ├── sdk.gen.ts              # 型別安全 API client
│       ├── types.gen.ts            # Request/Response 型別
│       └── client.gen.ts           # client instance
├── store/                          # Zustand stores
├── e2e/
│   ├── steps/                      # playwright-bdd step definitions
│   └── fixtures.ts                 # createBdd 的 test fixtures
├── openapi-ts.config.ts            # plugins: ['@hey-api/client-next']
├── playwright.config.ts            # defineBddConfig：features + steps
├── next.config.ts
├── package.json
└── tsconfig.json                   # 排除 lib/api/ 的 type-check
```

### `openapi-ts.config.ts` 鐵板模板

```ts
import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../specs/truth/contracts/openapi.yaml',
  output: { path: 'lib/api/', clean: true },
  plugins: ['@hey-api/client-next'],
})
```

### `playwright.config.ts`（playwright-bdd）

```ts
import { defineConfig } from '@playwright/test'
import { defineBddConfig } from 'playwright-bdd'

const testDir = defineBddConfig({
  features: '../../specs/truth/features/frontend/**/*.feature',
  steps: 'e2e/steps/**/*.ts',
})

export default defineConfig({ testDir })
```

執行流程：先 `bddgen` 由 feature 產生 Playwright 測試，再 `playwright test`。

### 聚焦執行

用 Playwright 的 grep 過濾 playwright-bdd 產生的測試（測試標題 = Feature / Scenario 標題）：

```bash
npx bddgen && npx playwright test --grep "<Scenario 名稱或 Feature 標題>"
```

### tsconfig 特殊設定

`@hey-api/client-next` 生成的程式碼與 `exactOptionalPropertyTypes: true` 不相容。解法：tsconfig `exclude` 加入 `lib/api/`，排除 generated code 的 type-check。

```jsonc
{
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["DOM", "DOM.Iterable", "ES2024"],
    "jsx": "preserve",
    "noEmit": true,
    "plugins": [{ "name": "next" }]
  },
  "include": ["**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules", "lib/api"]
}
```

### `process.env` 存取規範

`noPropertyAccessFromIndexSignature` 要求環境變數必須用 bracket notation：

```ts
// ❌ TypeScript error
const url = process.env.NEXT_PUBLIC_API_BASE_URL

// ✅
const url = process.env['NEXT_PUBLIC_API_BASE_URL']
```

### E2E 架構要點

- 每個 scenario 由 Playwright 提供獨立的 `BrowserContext` + `Page`（隔離 cookie/state）
- step definitions 以 `createBdd(test)` 取得 `Given` / `When` / `Then`，共享狀態走 fixtures
- **Base URL**：`NEXT_PUBLIC_API_BASE_URL` 必須與 Next.js dev server 不同 port，否則 `page.route` glob 會攔截頁面導覽

---

## 資安守護

> 跨 boundary 共用規範見 [security.md](./security.md)；以下為 nextjs-web 特有實作。

### scaffold template 已內建

| 守護項 | 實作位置 | 說明 |
|:---|:---|:---|
| **安全標頭** | `next.config.ts` — `headers()` | X-Content-Type-Options、X-Frame-Options、Referrer-Policy、Permissions-Policy、X-DNS-Prefetch-Control、X-Permitted-Cross-Domain-Policies |
| **poweredByHeader 關閉** | `next.config.ts` | `poweredByHeader: false`——隱藏 `X-Powered-By: Next.js` |

### `/build` 產出時必須遵守

- **禁止**原生 `fetch()`——必須用 `serverFetch`（Server Component 專用）/ `clientFetch`（Client Component 專用）（security.md G-1）
- Server-side fetch base URL 必須來自 `NEXT_PUBLIC_API_BASE_URL`，**禁止**拼接 user input（security.md G-3）
- Route Handler 必須用 Zod validate request body

---

## 技術風險

| 項目 | 風險說明與緩解措施 |
| :--- | :--- |
| **`exactOptionalPropertyTypes` vs @hey-api/client-next** | 生成的 client 碼 optional property 未加 `\| undefined`，與此 tsconfig 選項衝突。**解法**：tsconfig exclude `lib/api/`。 |
| **PWA Cache Strategy** | Serwist 必須將 App Router 的 RSC Payload（`_next/data`）排除快取，否則使用者會看到過期的 Server Component 內容 |
| **@hey-api/openapi-ts 版本鎖定** | pre-v1，每個 minor 可能含 breaking changes；`package.json` 必須精確版號 |
| **E2E API Host 分離** | `NEXT_PUBLIC_API_BASE_URL` 必須與 Next.js dev server host 不同 port |
