# 前端技術規格：Next.js

> 本文件是 `apps/web` 的技術細節與資料夾結構。
> 本專案無驗證／授權（no auth）。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **Next.js (App Router)** |
| UI / Styling | **TailwindCSS + Shadcn UI** |
| State Management | **Zustand**——只放好幾個頁面共用的畫面狀態（見「狀態放哪裡」） |
| Validation | **Zod**——表單等契約以外的輸入；型別以 `z.infer` 推導 |
| Client-Side Fetching | **TanStack Query**——查詢的設定由契約產生（`xxxOptions()`），經 `lib/api.ts` 使用 |
| API Client | **`@{{PROJECT_NAME}}/contracts`**（共用套件）——由 `@hey-api/openapi-ts` + `plugins: ['@hey-api/client-fetch']` 從契約生成；client 已內建打包不需另裝；web 只消費、不自生，一律經 `lib/api.ts` 使用 |
| Linter / Formatter | **Biome + ESLint**——Biome 排版、ESLint 架構糾察 |
| Architecture Guard | **eslint-plugin-boundaries** |
| React 規則 | **eslint-plugin-react-hooks** + Biome 的 `react`、`next` 規則——`biome.json` 要寫明開啟：版本寫 `catalog:`，Biome 自己認不出用了 React |
| E2E / BDD Testing | **playwright-bdd**（Playwright + Gherkin feature） |
| TypeScript | **typescript** |
| React | **react + react-dom** |

---

## 資料夾結構

```text
apps/web/
├── app/
│   ├── layout.tsx
│   ├── providers.tsx               # TanStack Query 的 QueryClient
│   ├── page.tsx
│   └── backend-status/page.tsx     # 從瀏覽器呼叫 core：web smoke 用它驗整條路
├── components/
│   ├── ui/                         # shadcn 產生：lint 只放過它宣告函式和型別的寫法，其他紅的改到過
│   └── features/                   # 功能性組件
├── hooks/                          # 自己的 hook；shadcn 產生的 use-mobile.ts 同 components/ui/
├── lib/
│   ├── api.ts                      # 呼叫後端的唯一入口：設定契約 client 的後端位址，再匯出全部
│   └── config.ts                   # 設定：後端位址（Zod 驗證）與業務時區；唯一讀環境變數的檔案
├── store/                          # Zustand stores
├── e2e/
│   ├── steps/                      # playwright-bdd step definitions
│   ├── fixtures.ts                 # createBdd 的 test fixtures；契約 client 指向測試 core
│   ├── hooks.ts                    # 每個 scenario 前清空測試資料庫
│   └── teardown.ts                 # 測試跑完移除測試資料庫
├── .env.development                # just dev 時的後端位址
├── playwright.config.ts            # defineBddConfig；測試自己起 core 與 web
├── next.config.ts
├── instrumentation.ts              # 伺服器啟動時載入 lib/config.ts：設定錯了 next dev 一啟動就停下
├── eslint.config.mjs               # 只有一行：export { default } from './eslint.rules.ts'
├── eslint.rules.ts                 # ESLint 規則本體（G-1：禁 fetch 等自己發請求的方式、只經 lib/api.ts 呼叫後端；boundaries 分層）
├── package.json                    # "type": "module"；依賴 @{{PROJECT_NAME}}/contracts（workspace）
└── tsconfig.json                   # 排除 .features-gen 的 type-check
```

> 契約 client 不在 `apps/web` 內：由 `packages/contracts` 生成，web 以 workspace 依賴 `@{{PROJECT_NAME}}/contracts` 消費。
>
> ESLint 設定為何拆兩個檔：ESLint 讀 `.ts` 設定需要 `jiti` 或實驗旗標，兩者都不用；`eslint.config.mjs` 只 re-export，規則寫在 `eslint.rules.ts`，由 Node 原生載入（type stripping，所以只能寫可擦除的 TS）。`package.json` 的 `"type": "module"` 讓 Node 直接把它當 ESM 載入，少一次重新解析、也不會每次 lint 都印 `MODULE_TYPELESS_PACKAGE_JSON` 警告。`eslint.rules.ts` 刻意不標 `Linter.Config[]`：typescript-eslint 的設定型別在 `exactOptionalPropertyTypes` 下對不上 ESLint 的；設定形狀由 ESLint 載入時自行驗證。

---

### 狀態放哪裡

每一份狀態只放一個地方，不複製到別處：

| 狀態 | 放哪裡 |
| :--- | :--- |
| 後端來的資料 | TanStack Query：`useQuery(getItemOptions({ path: { id } }))`，不存進 `useState` 或 Zustand |
| 分頁、篩選、排序 | 網址 |
| 只有一個元件用的 | `useState` |
| 好幾個頁面共用的畫面狀態 | Zustand（`store/`） |
| 從別的狀態算得出來的 | 不存，render 時直接算 |

- **`'use client'` 只放在需要互動的最小元件**：頁面和版面維持 Server Component，要傳給瀏覽器的 JavaScript 才少。
- 換一筆資料就要重設的元件，給它不同的 `key`，不用 effect 清狀態。
- 頁面和元件用 `useEffect` 由 lint 擋。真的要接 React 以外的東西（例如瀏覽器的 API），在 `hooks/` 寫一個 hook；在裡面取資料一樣由 lint 擋。
- 程式只放 `app/`、`components/`、`hooks/`、`lib/`、`store/`（lint 擋）。`components/ui/` 不引用功能元件，`hooks/` 不引用元件。
- 元件只負責顯示與操作。要算的寫成 `lib/` 的純函式；業務規則由 core 判斷。

---

### 重要設定與地雷

以下都已在骨架實作。設定值以 `apps/web` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **契約 client 由 `packages/contracts` 生成並編譯**（web 不自生）：`@{{PROJECT_NAME}}/contracts` 的 `generate` = `openapi-ts`（`openapi-ts.config.ts`：input `../../specs/truth/contracts/openapi.yaml`、output `generated/`、`clean: true`、`module.extension: '.js'`〔相對 specifier 帶 `.js`，`dist` 才能被 Node 直接 import〕；plugins `@hey-api/typescript`、`@hey-api/sdk`、`@hey-api/client-fetch`〔`includeInEntry: true`：client 也匯出，`lib/api.ts` 才設定得到它〕、`zod`〔`requests: true`〕）**接著** `tsc -p tsconfig.build.json` 把 `generated/` 編譯成 `dist/`（`.js` + `.d.ts`）。三個入口：`@{{PROJECT_NAME}}/contracts`（型別＋sdk＋client）、`@{{PROJECT_NAME}}/contracts/react-query`（TanStack Query 的 options 與 key）與 `@{{PROJECT_NAME}}/contracts/zod`（Zod schema，例如 request body 的 `z<OperationId>Body`）；`zod` 是 contracts 的 dependency。`generated/` 與 `dist/` 皆 gitignore、禁止手改；web `package.json` 以 workspace 依賴 `@{{PROJECT_NAME}}/contracts`、消費其 `dist`，契約一改就跑 `just generate` 重產；`pnpm install`（根目錄的 `postinstall`）與 `just check` 也會跑，新 clone 不必另外產生。
- **playwright-bdd 設定**（`playwright.config.ts`）：`defineBddConfig` 的 `steps` 必須包含 `e2e/fixtures.ts`——bddgen 從它取得 `createBdd` 的自訂 `test`，漏列會報「Can't guess test instance」；`e2e/hooks.ts` 也要列，hook 才會註冊；`features` 指向 `../../specs/truth/features/web/**` 與資安基線 `../../specs/baseline/web/**`，兩者都在 `apps/web` 之外，所以 `featuresRoot` 設為 `../../specs`（產生的測試才留在 `.features-gen` 底下）。流程：先 `bddgen` 由 feature 產生 Playwright 測試，再 `playwright test`。
- **為何 `packages/contracts` 要編譯**（而非像 `packages/shared` 直接匯出 `.ts`）：web 以 sibling workspace 依賴 import 它，TS 會把被 import 的 `.ts` 併進 web 的嚴格 program 且**無法** `exclude`（放在 web 裡的生成碼才排除得掉）。hey-api 捆進的 client-fetch runtime（`generated/core/*.gen.ts`）不符 web 的 `exactOptionalPropertyTypes` → 直接 import 源碼會讓 `web typecheck` 紅。故 contracts 用 `tsc -p tsconfig.build.json`（`noCheck`：生成的程式不檢查，型別仍照嚴格設定寫出，`useQuery` 才收得下產生的 options）編成 `dist/` 的 `.d.ts`+`.js`；web 對 client 的**用法**仍照型別檢查。`tsconfig.json`（extends 嚴格 base）只用來**引導 openapi-ts 輸出風格**（`import type`、乾淨 optional），不做獨立 typecheck。web `tsconfig.json` 的 `exclude` 仍含 playwright-bdd 產測試的 `.features-gen`。
- **之後才裝的 UI 套件**：Tailwind、shadcn 與它加元件時裝的基礎依賴，版本都已在 catalog，用 `pnpm --filter web add <名稱>` 加。shadcn 要先有 Tailwind（照 Tailwind 的 Next.js 指南：`tailwindcss`、`@tailwindcss/postcss`、`postcss.config.mjs`、`app/globals.css` 的 `@import 'tailwindcss'`，`app/layout.tsx` 引入它）；再把 `shadcn` 加為 devDependency，第一次跑 `pnpm --filter web exec shadcn init --defaults --base radix --no-monorepo`（不會停下來問；`@/*` 別名與 Biome 讀 Tailwind 的 CSS 骨架已設好），之後用 `pnpm --filter web exec shadcn add <元件>`，不用 `npx shadcn@latest`。加完跑 `pnpm --filter web exec biome check --write .`，把產生的檔案排成專案的格式。它會順便用 pnpm 裝元件的依賴，沒列的也會直接加進 catalog：裝完看 `pnpm-workspace.yaml`，多了沒列過的套件就先問使用者要不要留。
- **設定只在 `lib/config.ts` 讀**：它用 Zod 驗證，值不合法時 `next dev` 一啟動就停下（`instrumentation.ts` 在伺服器啟動時載入它），`next build` 在產生頁面時停下，都說明原因；其他檔案讀 `process.env` 由 lint 擋（根目錄的工具設定檔除外）。不從 `next.config.ts` 載入：`just check` 的 `next typegen` 也載入它，卻不讀 `.env.development`。要加設定就加在 `lib/config.ts`（受保護）。`NEXT_PUBLIC_` 的值在 `next build` 時就寫進程式：部署時在 build 的環境設好，`next start` 時才改沒有用。它要寫全名、用 bracket notation（`process.env['NEXT_PUBLIC_API_BASE_URL']`）：Next 只替換寫出全名的地方，`noPropertyAccessFromIndexSignature` 擋 dot access。
- **web 測試打真的 core**：`playwright.config.ts` 起兩個伺服器：`just core-for-tests`（core 在 port 5100，資料庫是每次重建的 `db-test`）與 port 3100 的 `next dev`（`NEXT_PUBLIC_API_BASE_URL` 指向 5100；輸出目錄 `.next/e2e`，因為 Next 不讓同一個輸出目錄跑兩個 dev server，`just dev` 可能開著）。瀏覽器與 Next 伺服器的時區都是 UTC，刻意和業務時區不同：用錯時區的程式在這裡就紅。`e2e/hooks.ts` 在每個 scenario 前清空所有表（migration 歷史除外），所以只用一個 worker；跑完由 `e2e/teardown.ts` 移除 `db-test`，因為每個專案的測試資料庫都用 port 5433。`typecheck` 先跑 `next typegen`：`next-env.d.ts` 由 Next 產生、不進版控。
#### 聚焦執行

用 Playwright 的 `--grep` 過濾 playwright-bdd 產生的測試（測試標題 = Feature／Scenario 標題）：

```bash
pnpm --filter web exec bddgen && pnpm --filter web exec playwright test --grep "<Scenario 名稱或 Feature 標題>"
```

#### E2E 架構要點

- 每個 scenario 由 Playwright 提供獨立的 `BrowserContext` + `Page`（隔離 cookie／state）。
- step definitions 以 `createBdd(test)` 取得 `Given`／`When`／`Then`，共享狀態走 `e2e/fixtures.ts`。
- 不攔截、不假造後端回應：scenario 驗的是畫面與真的 core 合起來的行為。前置資料經 core 的 API 建立（step 直接 import `@{{PROJECT_NAME}}/contracts` 的函式：`e2e/fixtures.ts` 已把 client 指向測試 core），不直接寫資料庫。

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

### `/build-product` 產出時必須遵守

- **禁止**原生 `fetch()`；呼叫後端只用 `lib/api.ts` 匯出的函式，Server、Client Component 都一樣（security.md G-1）
- 後端位址只在 `lib/api.ts` 設定（取自 `lib/config.ts`）：呼叫時不另帶 `baseUrl`，也不拼接 user input；送往其他主機的呼叫會被 `lib/api.ts` 拒絕（security.md G-3）
- 只寫 TypeScript：`next.config.ts` 的 `pageExtensions` 只認 `.tsx`／`.ts`，lint 與型別檢查也只讀它們
- 時間依業務時區（`lib/config.ts` 的 `BUSINESS_TIME_ZONE`，techstack.md）顯示與解讀，不用瀏覽器或伺服器的時區。跟時間有關的業務規則（到期、營業時段等）由 core 判斷：web 的測試調不到 core 的時鐘
- 不寫 Route Handler 和 Server Actions（lint 擋）：瀏覽器和 web 伺服器都直接呼叫 core
- `page.tsx`、`layout.tsx` 這類 Next.js 規定要 default export 的檔案用 `export default`；其他檔案用 named export
