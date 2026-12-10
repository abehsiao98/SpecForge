# 前端技術規格：Next.js

> 本文件是 `apps/web` 的技術細節與資料夾結構。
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
| API Client | **`@hey-api/openapi-ts`**——client 由 `plugins: ['@hey-api/client-next']` 產生；v0.73 起 client 已內建打包，**不需**獨立安裝 `@hey-api/client-next`；openapi-ts 用精確版號（pre-v1） |
| Linter / Formatter | **Biome + ESLint**——Biome 排版、ESLint 架構糾察 |
| Architecture Guard | **eslint-plugin-boundaries** |
| E2E / BDD Testing | **playwright-bdd**（Playwright + Gherkin feature） |
| TypeScript | **typescript** |
| React | **react + react-dom** |

### 版本解析策略

template 用 `${PLACEHOLDER}`，`/specforge:init` scaffold 時以 `npm view <pkg>@<major> version` 取得最新穩定版填入。

---

## 資料夾結構

```text
apps/web/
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

---

### 重要設定與地雷

以下都已在骨架實作。設定值以 `apps/web` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **API client codegen**（`openapi-ts.config.ts`）：input `../../specs/truth/contracts/openapi.yaml`、output `lib/api/`（`clean: true`）、plugin `@hey-api/client-next`。產出的 `lib/api/*.gen.ts` 屬合約層，禁止手改。
- **playwright-bdd 設定**（`playwright.config.ts`）：`defineBddConfig` 的 `steps` 必須包含 `e2e/fixtures.ts`——bddgen 從它取得 `createBdd` 的自訂 `test`，漏列會報「Can't guess test instance」；`features` 指向 `../../specs/truth/features/web/**` 與 `e2e/smoke/**`。流程：先 `bddgen` 由 feature 產生 Playwright 測試，再 `playwright test`。
- **tsconfig 排除 generated code**（`tsconfig.json`）：`@hey-api/client-next` 產出的 optional property 未加 `| undefined`，與 `exactOptionalPropertyTypes` 衝突，`exclude` 必須含 `lib/api/`（playwright-bdd 產測試的 `.features-gen` 同理排除）。
- **環境變數用 bracket notation**：`noPropertyAccessFromIndexSignature` 擋掉 dot access，一律 `process.env['NEXT_PUBLIC_API_BASE_URL']`，不可寫成 `process.env.NEXT_PUBLIC_API_BASE_URL`。
- **`@hey-api/openapi-ts` 版本鎖定**：pre-v1，每個 minor 可能含 breaking change；`package.json` 必須精確版號、不加 `^`／`~`。

#### 聚焦執行

用 Playwright 的 `--grep` 過濾 playwright-bdd 產生的測試（測試標題 = Feature／Scenario 標題）：

```bash
npx bddgen && npx playwright test --grep "<Scenario 名稱或 Feature 標題>"
```

#### E2E 架構要點

- 每個 scenario 由 Playwright 提供獨立的 `BrowserContext` + `Page`（隔離 cookie／state）。
- step definitions 以 `createBdd(test)` 取得 `Given`／`When`／`Then`，共享狀態走 `e2e/fixtures.ts`。
- **Base URL**：`NEXT_PUBLIC_API_BASE_URL` 必須與 Next.js dev server 不同 port，否則 `page.route` glob 會攔截頁面導覽。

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
