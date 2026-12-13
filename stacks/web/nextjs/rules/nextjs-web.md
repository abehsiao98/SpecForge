# 前端技術規格：Next.js

> 本文件是 `apps/web` 的技術細節與資料夾結構。
> 本專案無驗證／授權（no auth）。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **Next.js (App Router)** |
| UI / Styling | **TailwindCSS + Shadcn UI** |
| State Management | **Zustand** |
| Validation | **Zod**——Route Handler request body 驗證；型別以 `z.infer` 推導 |
| Client-Side Fetching | **TanStack Query**——僅 Client Component（Server Component 直接用 `@{{PROJECT_NAME}}/contracts` 生成的 client） |
| API Client | **`@{{PROJECT_NAME}}/contracts`**（frame 共用套件）——由 `@hey-api/openapi-ts` + `plugins: ['@hey-api/client-fetch']` 從契約生成；client 已內建打包不需另裝；web 只消費、不自生 |
| Linter / Formatter | **Biome + ESLint**——Biome 排版、ESLint 架構糾察 |
| Architecture Guard | **eslint-plugin-boundaries** |
| E2E / BDD Testing | **playwright-bdd**（Playwright + Gherkin feature） |
| TypeScript | **typescript** |
| React | **react + react-dom** |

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
│   ├── client-fetch.ts             # clientFetch 包裝（Client Component；禁原生 fetch）
│   └── server-fetch.ts             # serverFetch 包裝（Server Component）
├── store/                          # Zustand stores
├── e2e/
│   ├── steps/                      # playwright-bdd step definitions
│   └── fixtures.ts                 # createBdd 的 test fixtures
├── playwright.config.ts            # defineBddConfig：features + steps
├── next.config.ts
├── eslint.config.mjs               # 只有一行：export { default } from './eslint.rules.ts'
├── eslint.rules.ts                 # ESLint 規則本體（G-1 fetch 禁令、boundaries 分層、RSC／Client import 限制）
├── package.json                    # "type": "module"；依賴 @{{PROJECT_NAME}}/contracts（workspace）
└── tsconfig.json                   # 排除 .features-gen 的 type-check
```

> 契約 client 不在 `apps/web` 內：由 frame 的 `packages/contracts` 生成，web 以 workspace 依賴 `@{{PROJECT_NAME}}/contracts` 消費。
>
> ESLint 設定為何拆兩個檔（§7）：ESLint 讀 `.ts` 設定需要 `jiti` 或實驗旗標，兩者都不用；`eslint.config.mjs` 只 re-export，規則寫在 `eslint.rules.ts`，由 Node 原生載入（type stripping，所以只能寫可擦除的 TS）。`package.json` 的 `"type": "module"` 讓 Node 直接把它當 ESM 載入，少一次重新解析、也不會每次 lint 都印 `MODULE_TYPELESS_PACKAGE_JSON` 警告。`eslint.rules.ts` 刻意不標 `Linter.Config[]`：typescript-eslint 的設定型別在 `exactOptionalPropertyTypes` 下對不上 ESLint 的；設定形狀由 ESLint 載入時自行驗證。

---

### 重要設定與地雷

以下都已在骨架實作。設定值以 `apps/web` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **契約 client 由 `packages/contracts` 生成並編譯**（web 不自生）：frame 的 `@{{PROJECT_NAME}}/contracts` 的 `generate` = `openapi-ts`（`openapi-ts.config.ts`：input `../../specs/truth/contracts/openapi.yaml`、output `generated/`、`clean: true`、`module.extension: '.js'`〔相對 specifier 帶 `.js`，`dist` 才能被 Node 直接 import〕；plugins `@hey-api/typescript`、`@hey-api/sdk`、`@hey-api/client-fetch`、`zod`〔`requests: true`〕）**接著** `tsc -p tsconfig.build.json` 把 `generated/` 編譯成 `dist/`（`.js` + `.d.ts`）。兩個入口：`@{{PROJECT_NAME}}/contracts`（型別＋sdk＋client）與 `@{{PROJECT_NAME}}/contracts/zod`（Zod schema，例如 request body 的 `z<OperationId>Body`）；`zod` 是 contracts 的 dependency。`generated/` 與 `dist/` 皆 gitignore、禁止手改；web `package.json` 以 workspace 依賴 `@{{PROJECT_NAME}}/contracts`、消費其 `dist`，init 在 web typecheck／smoke 前先跑一次 generate。
- **playwright-bdd 設定**（`playwright.config.ts`）：`defineBddConfig` 的 `steps` 必須包含 `e2e/fixtures.ts`——bddgen 從它取得 `createBdd` 的自訂 `test`，漏列會報「Can't guess test instance」；`features` 指向 `../../specs/truth/features/web/**` 與資安基線 `../../specs/baseline/web/**`，兩者都在 `apps/web` 之外，所以 `featuresRoot` 設為 `../../specs`（產生的測試才留在 `.features-gen` 底下）。流程：先 `bddgen` 由 feature 產生 Playwright 測試，再 `playwright test`。
- **為何 `packages/contracts` 要編譯**（而非像 `packages/shared` 直接匯出 `.ts`）：web 以 sibling workspace 依賴 import 它，TS 會把被 import 的 `.ts` 併進 web 的嚴格 program 且**無法** `exclude`（不像舊的 in-web `lib/api` 可排除）。hey-api 捆進的 client-fetch runtime（`generated/core/*.gen.ts`）不符 web 的 `exactOptionalPropertyTypes` → 直接 import 源碼會讓 `web typecheck` 紅。故 contracts 用 `tsc -p tsconfig.build.json`（放寬 `exactOptionalPropertyTypes` 等 pedantic flag）編成 `dist/` 的 `.d.ts`+`.js`；web 消費 `dist`，`skipLibCheck` 會跳過生成的 `.d.ts`、runtime `.js` 不被 typecheck，但 web 對 client 的**用法**仍照型別檢查。`tsconfig.json`（extends 嚴格 base）只用來**引導 openapi-ts 輸出風格**（`import type`、乾淨 optional），不做獨立 typecheck。web `tsconfig.json` 的 `exclude` 仍含 playwright-bdd 產測試的 `.features-gen`。
- **之後才裝的 UI 套件**：Tailwind、TanStack Query、shadcn 與它加元件時裝的基礎依賴，版本都已在 catalog，用 `pnpm --filter web add <名稱>` 加。shadcn 元件先把 `shadcn` 加為 devDependency，再用 `pnpm --filter web exec shadcn add <元件>`，不用 `npx shadcn@latest`。它會順便用 pnpm 裝元件的依賴，沒列的也會直接加進 catalog：裝完看 `pnpm-workspace.yaml`，多了沒列過的套件就先問使用者要不要留。
- **環境變數用 bracket notation**：`noPropertyAccessFromIndexSignature` 擋掉 dot access，一律 `process.env['NEXT_PUBLIC_API_BASE_URL']`，不可寫成 `process.env.NEXT_PUBLIC_API_BASE_URL`。
#### 聚焦執行

用 Playwright 的 `--grep` 過濾 playwright-bdd 產生的測試（測試標題 = Feature／Scenario 標題）：

```bash
pnpm --filter web exec bddgen && pnpm --filter web exec playwright test --grep "<Scenario 名稱或 Feature 標題>"
```

#### E2E 架構要點

- 每個 scenario 由 Playwright 提供獨立的 `BrowserContext` + `Page`（隔離 cookie／state）。
- step definitions 以 `createBdd(test)` 取得 `Given`／`When`／`Then`，共享狀態走 `e2e/fixtures.ts`。
- **Base URL**：`NEXT_PUBLIC_API_BASE_URL` 必須與 Next.js dev server 不同 port，否則 `page.route` glob 會攔截頁面導覽。

---

## 資安守護

> 共用的資安規範見 security.md；以下是這個 stack 的做法。

### scaffold template 已內建

| 守護項 | 實作位置 | 說明 |
|:---|:---|:---|
| **安全標頭** | `next.config.ts` — `headers()` | X-Content-Type-Options、X-Frame-Options、Referrer-Policy、Permissions-Policy、X-DNS-Prefetch-Control、X-Permitted-Cross-Domain-Policies |
| **poweredByHeader 關閉** | `next.config.ts` | `poweredByHeader: false`——隱藏 `X-Powered-By: Next.js` |
| **CSP** | `next.config.ts` | 只預設與內容無關的指令（security.md §4），不碰 script／style 的載入，對 Next 的 inline runtime 安全。要收嚴（`script-src`／`style-src` + nonce）時，整份 CSP 搬進 `middleware.ts` 逐請求注入 nonce（Next 原生支援） |
| **HSTS** | 反向代理 | 不由 Next 送出 |

### `/build` 產出時必須遵守

- **禁止**原生 `fetch()`——必須用 `serverFetch`（Server Component 專用）/ `clientFetch`（Client Component 專用）（security.md G-1）
- Server-side fetch base URL 必須來自 `NEXT_PUBLIC_API_BASE_URL`，**禁止**拼接 user input（security.md G-3）
- Route Handler 必須用 Zod validate request body
