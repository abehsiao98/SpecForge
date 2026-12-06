# 前端技術規格：Next.js

> 本文件是 `apps/frontend/nextjs-web` 的技術細節與資料夾結構。
---

## 技術棧

| 類別 | 選型 | 版本約束 |
| :--- | :--- | :---: |
| Framework | **Next.js (App Router)** | 16.x |
| UI / Styling | **TailwindCSS + Shadcn UI** | Tailwind 4.x |
| State Management | **Zustand** | 5.x |
| Client-Side Fetching | **TanStack Query**——僅 Client Component（Server Component 用 @hey-api/client-next） | 5.x |
| API Client | **@hey-api/openapi-ts + @hey-api/client-next**——plugin `'@hey-api/client-next'`（獨立套件）；精確版號 | openapi-ts 0.9x / client-next 0.x |
| Auth | **httpOnly Cookie（自實作）** | — |
| JWT 驗證（Edge） | **jose**——**嚴禁 `jwt-decode`** | 6.x |
| PWA | **Serwist**——精確版號 | 9.x |
| Linter / Formatter | **Biome + ESLint**——Biome 排版、ESLint 架構糾察 | ESLint 9.x |
| Architecture Guard | **eslint-plugin-boundaries** | 6.x |
| Component Testing | **Storybook v10**——ESM-only；import `storybook`（非 `@storybook/test`）；adapter `@storybook/nextjs-vite` | 10.x |
| E2E Testing | **Playwright + @cucumber/cucumber + MSW Node** | Playwright 1.x / Cucumber 13.x / MSW 2.x |
| TS Loader | **tsx** | 4.x |
| TypeScript | **typescript** | 5.x |
| React | **react + react-dom** | 19.x |

### 版本解析策略

同 node-api：template 用 `${PLACEHOLDER}`，`/init` scaffold 時以 `npm view <pkg>@<major> version` 取得最新穩定版填入。

---

## 資料夾結構

```text
apps/frontend/nextjs-web/
├── .aibdd/
│   └── arguments.yml               # specsRoot → packages/specs-truth/frontend/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   │   └── page.tsx            # 'use client' — 登入表單
│   │   └── layout.tsx
│   ├── api/
│   │   └── auth/
│   │       ├── login/
│   │       │   └── route.ts        # POST：proxy 後端，轉發 Set-Cookie
│   │       └── logout/
│   │           └── route.ts        # POST：清除 cookie
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ui/                         # Shadcn UI + stories colocated
│   │   ├── button.tsx
│   │   └── button.stories.tsx
│   └── features/                   # 功能性組件
├── lib/
│   ├── api/                        # @hey-api/openapi-ts 產出 — 禁止手動修改；tsconfig 排除此目錄的 type-check
│   │   ├── sdk.gen.ts              # 型別安全 API client（registerUser / loginUser 等）
│   │   ├── types.gen.ts            # Request/Response 型別
│   │   └── client.gen.ts           # client instance
│   └── session.ts                  # 讀取 cookie JWT claims；Server Component 用 cookies() 轉 Bearer header
├── middleware.ts                   # 路由保護：jose jwtVerify（⚠️ Next.js 16 標記此 convention 為 deprecated，建議改用 proxy）
├── store/                          # Zustand stores
├── e2e/
│   ├── steps/                      # @cucumber/cucumber step definitions
│   └── support/
│       ├── world.ts                # CustomWorld：封裝 browser/context/page
│       └── hooks.ts                # BeforeAll（launch browser）/ Before（new context + page）/ After / AfterAll
├── .storybook/
│   ├── main.ts                     # framework: '@storybook/nextjs-vite'；stories glob
│   └── preview.ts                  # parameters / addons
├── openapi-ts.config.ts            # plugins: ['@hey-api/client-next']
├── next.config.ts
├── cucumber.config.ts              # requireModule: ['tsx']
├── package.json
└── tsconfig.json                   # 排除 lib/api/ 的 type-check
```

### `openapi-ts.config.ts` 鐵板模板

```ts
import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../../packages/contracts/openapi/service.api.yml',
  output: { path: 'lib/api/', clean: true },
  plugins: ['@hey-api/client-next'],
})
```

### `cucumber.config.ts` 鐵板模板

> nextjs-web 無 `"type": "module"`；使用 `requireModule: ['tsx']` 做 TS 轉譯。

```ts
export default {
  paths: ['../../../packages/specs-truth/frontend/packages/**/*.feature'],
  requireModule: ['tsx'],
  import: ['e2e/steps/**/*.ts', 'e2e/support/**/*.ts'],
  format: ['json:e2e/reports/cucumber-report.json'],
} as const
```

### `.storybook/main.ts` 鐵板模板

> Storybook 10 ESM-only；framework adapter 為 `@storybook/nextjs-vite`（非 `@storybook/nextjs`）。

```ts
import type { StorybookConfig } from '@storybook/nextjs-vite'

const config: StorybookConfig = {
  stories: ['../components/**/*.stories.@(ts|tsx)', '../stories/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  framework: '@storybook/nextjs-vite',
}

export default config
```

### tsconfig 特殊設定

`@hey-api/client-next` 生成的程式碼與 `exactOptionalPropertyTypes: true` 不相容（optional property 缺少 `| undefined`）。解法：tsconfig `exclude` 加入 `lib/api/`，排除 generated code 的 type-check。

```jsonc
{
  "extends": "@ica/tsconfig/base.json",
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

Template code 和產品碼一律使用 bracket notation。

### E2E 架構要點

- **Custom World** 封裝 `browser` / `context` / `page`，step definitions 透過 `this` 共享
- **Before hook** 每個 scenario 建立新 `BrowserContext` + `Page`（隔離 cookie/state）
- **MSW Node**（規劃中）：攔截 Next.js server 進程的 API call（`page.route()` 只能攔截瀏覽器端，無法攔截 RSC serverFetch）
- **Base URL**：`NEXT_PUBLIC_API_BASE_URL` 必須與 Next.js dev server 不同 port

---

## 資安守護

> 跨 boundary 共用規範見 [security.md](./security.md)；以下為 nextjs-web 特有實作。

### scaffold template 已內建

| 守護項 | 實作位置 | 說明 |
|:---|:---|:---|
| **安全標頭** | `next.config.ts` — `headers()` | X-Content-Type-Options、X-Frame-Options、Referrer-Policy、Permissions-Policy、X-DNS-Prefetch-Control、X-Permitted-Cross-Domain-Policies |
| **poweredByHeader 關閉** | `next.config.ts` | `poweredByHeader: false`——隱藏 `X-Powered-By: Next.js` |
| **Open Redirect 防禦** | `middleware.ts` | `request.nextUrl.clone()` 建構 redirect URL，不直接拼接 `request.url` |
| **JWT Issuer/Audience 驗證** | `middleware.ts` — `jwtVerify()` | 傳入 `issuer` + `audience` 選項，與後端對齊 |
| **JWT_SECRET fail-fast** | `middleware.ts` 模組頂層 | 生產環境未設 → `throw Error`；secret 預計算 `TextEncoder().encode()` 在模組頂層執行一次 |

### `/green` 產出時必須遵守

- **禁止**原生 `fetch()`——必須用 `serverFetch` / `clientFetch`（security.md G-2）
- **禁止** `jwt-decode`（security.md G-3、CWE-347）
- Server-side fetch base URL 必須來自 `NEXT_PUBLIC_API_BASE_URL`，**禁止**拼接 user input（security.md G-5）
- Route Handler（`/api/auth/login` 等）必須用 Zod validate request body

### 環境變數（前端 middleware 用）

| 變數 | 預設值 | 說明 |
|:---|:---|:---|
| `JWT_SECRET` | dev fallback | 必須與後端同一份密鑰 |
| `JWT_ISSUER` | `{{PROJECT_NAME}}-api` | 與後端對齊 |
| `JWT_AUDIENCE` | `{{PROJECT_NAME}}-client` | 與後端對齊 |

---

## 技術風險

| 項目                              | 風險說明與緩解措施                                                                                                                                     |
| :-------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js 16 middleware deprecated** | `middleware.ts` convention 已標記 deprecated（warning: "use proxy instead"）。功能仍正常但未來版本可能移除。中期需評估遷移至 `proxy` convention；短期維持 middleware 可用 |
| **`exactOptionalPropertyTypes` vs @hey-api/client-next** | 生成的 client 碼（`client.gen.ts`）的 optional property 未加 `| undefined`，與此 tsconfig 選項衝突。**解法**：tsconfig exclude `lib/api/`。此為 generated code issue，不影響手寫碼品質 |
| **PWA Cache Strategy**            | Serwist 必須將 App Router 的 RSC Payload（`_next/data`）排除快取，否則使用者會看到過期的 Server Component 內容 |
| **Storybook v10 ESM-only**        | CJS builds 已移除；`packages/shared-utils/` 必須聲明 `"type": "module"`（已做）；Server Components 仍需 mock 成 Client Components；import path 為 `storybook`（非 `@storybook/test`）|
| **@hey-api/openapi-ts 版本鎖定**  | pre-v1，每個 minor 可能含 breaking changes；`package.json` 必須精確版號；前端 plugin 為 `'@hey-api/client-next'`（獨立套件，非內建） |
| **雙端 Fetch 架構防禦**           | 禁止原生 `fetch`；`serverFetch`（RSC 專用，`cookies()` + Bearer 轉發 + `cache: 'no-store'`）vs `clientFetch`（RCC 專用，`credentials: 'include'`）；ESLint 門禁強制 |
| **E2E API Host 分離**             | `NEXT_PUBLIC_API_BASE_URL` 必須與 Next.js dev server host 不同 port，否則 `page.route` glob 會攔截頁面導覽 |
| **RSC Token 洩漏**                | `cookies()` 在 RSC 中觸發動態渲染；`fetch` 若未加 `cache: 'no-store'` 在併發場景下可能快取含 Token 的回應；`serverFetch` 強制 no-store 防禦 |
