# 前端技術規格：Next.js

> 本文件是 `apps/web` 的技術細節與資料夾結構。
> 還沒有登入。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **Next.js (App Router)** |
| UI / Styling | **TailwindCSS + Shadcn UI** |
| State Management | **Zustand**——只放好幾個頁面共用的畫面狀態（見「狀態放哪裡」） |
| 表單 | **TanStack Form**——經 `components/form/` 用，照契約的 Zod schema 檢查（見「表單」） |
| Validation | **Zod**——契約產生的 schema，和契約以外的輸入；型別以 `z.infer` 推導 |
| Client-Side Fetching | **TanStack Query**——查詢的設定由契約產生（`xxxOptions()`），經 `lib/api.ts` 使用 |
| API Client | **`@{{PROJECT_NAME}}/contracts`**（共用套件）——由 `@hey-api/openapi-ts` + `plugins: ['@hey-api/client-fetch']` 從契約生成；client 已內建打包不需另裝；web 只消費、不自生，一律經 `lib/api.ts` 使用 |
| Linter / Formatter | **Biome + ESLint**——Biome 排版、ESLint 架構糾察 |
| Architecture Guard | **eslint-plugin-boundaries** |
| React 規則 | **eslint-plugin-react-hooks** + Biome 的 `react`、`next` 規則——`biome.json` 要寫明開啟：版本寫 `catalog:`，Biome 自己認不出用了 React |
| 功能的測試 | 通用測試碼（`just accept web`），用真的瀏覽器測；不在這裡寫測試 |
| 基線測試 | **playwright-bdd**，只跑 `specs/baseline/web/` |
| TypeScript | **typescript** |
| React | **react + react-dom** |

---

## 資料夾結構

```text
apps/web/
├── app/
│   ├── layout.tsx
│   ├── globals.css                 # Tailwind 與 shadcn 的顏色、圓角，淺色深色各一組
│   ├── providers.tsx               # TanStack Query 的 QueryClient
│   ├── page.tsx
│   ├── error.tsx、global-error.tsx  # 頁面出錯時；後者連 layout 都壞了才用
│   ├── not-found.tsx              # 找不到的頁面
│   └── backend-status/page.tsx     # 從瀏覽器呼叫 core：web smoke 用它驗整條路
├── components/
│   ├── ui/                         # shadcn 的元件，常用的都在：lint 只放過它宣告函式和型別的寫法，其他紅的改到過
│   ├── form/                       # 表單：useSaveForm、<SaveForm> 和每一種欄位
│   ├── prefetch.tsx                # 公開的頁面由伺服器先取資料
│   ├── query-view.tsx              # 顯示取回的資料、載入中和失敗
│   ├── problem-alert.tsx           # 失敗的提示和錯誤編號；401、403 也在這裡
│   ├── page-links.tsx              # 分頁的連結
│   ├── loading.tsx、error-page.tsx
│   └── features/                   # 功能性組件
├── hooks/                          # 自己的 hook；shadcn 產生的 use-mobile.ts 同 components/ui/
├── lib/
│   ├── api.ts                      # 呼叫後端的唯一入口：設定契約 client 的後端位址，再匯出全部
│   ├── problem.ts                  # 呼叫失敗的種類和給使用者看的字
│   ├── query-client.ts             # 快取多久、什麼時候重試
│   ├── paging.ts                   # 網址裡的分頁和篩選
│   ├── time.ts                     # 依業務時區顯示、輸入時間，和今天的日期
│   ├── form-body.ts                # 把表單的值變成契約要的 body 並檢查
│   └── config.ts                   # 設定：後端位址（Zod 驗證）與業務時區；唯一讀環境變數的檔案
├── store/                          # Zustand stores
├── e2e/
│   ├── steps/                      # 基線的步驟
│   ├── check-build.ts              # just check 用它做一次正式建置，輸出在 .next/check
│   ├── acceptance-host.ts          # 通用測試碼用它啟動 web
│   ├── under-test.ts               # 通用測試時，讓 web 的伺服器用例子的時間，打 core 的請求也讓測試看得到
│   ├── fixtures.ts                 # createBdd 的 test fixtures；契約 client 指向測試 core
│   ├── hooks.ts                    # 每個 scenario 前清空測試資料庫
│   └── teardown.ts                 # 測試跑完移除測試資料庫
├── .env.development                # just dev 時的後端位址
├── playwright.config.ts            # defineBddConfig；測試自己起 core 與 web
├── next.config.ts
├── components.json                 # shadcn 的設定
├── postcss.config.mjs              # 讓 Next 用 Tailwind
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
- 真的要接 React 以外的東西（例如瀏覽器的 API），在 `hooks/` 寫一個 hook。
- 不寫 `useMemo`、`useCallback`、`memo`：React Compiler（`next.config.ts`）會自己判斷哪些不用重算、重畫，手寫的由 lint 擋。
- 元件只負責顯示與操作。要算的寫成 `lib/` 的純函式；業務規則由 core 判斷。

---

### 取資料

- 頁面（`page.tsx`）是 Server Component：讀網址，用 `<Prefetch load={(client) => [client.query(listItemsOptions(...))]}>` 包住顯示的元件。元件裡用同一組 options 呼叫 `useQuery`，就不會再取一次。
- `<Prefetch>` 只用在不用登入就看得到的資料：伺服器沒有使用者的 token。要登入的只在元件裡 `useQuery`。
- 單筆不存在時 `<Prefetch>` 會回真的 404。網址裡的 id 先用 `choiceIn(z<OperationId>Path, await params)` 檢查，不合就 `notFound()`。
- 顯示用 `<QueryView query={...}>`：載入中、失敗和「再試一次」都由它顯示，裡面只寫有資料時的樣子。清單是空的要顯示什麼，照雛形自己寫。
- 改資料用 `useMutation(xxxMutation())`，失敗用 `<ProblemAlert error={...}>` 顯示；成功後用 `listItemsQueryKey()` 讓快取失效，不帶參數，每一頁和每一種篩選才會一起更新。
- 契約的函式失敗時會丟 `ApiError`，直接呼叫的也一樣。要分辨種類用 `problemOf(error).kind`（`lib/problem.ts`），不看狀態碼。
- 不加 `app/loading.tsx`：加了之後 Next 會先送出 200，找不到的頁面就不再是 404。

### 列表頁

- 分頁和篩選只放網址：`page.tsx` 用 `pageIn(page)` 和 `choiceIn(z<Enum>, status)` 讀出來，當成 props 傳給元件。元件不用 `useSearchParams`。
- 頁碼用 `<PageLinks>`，網址寫成 `` `/items${queryOf({ status, page })}` ``，`router.push` 也一樣。換篩選就回到第一頁。

### 表單

- 一律用 `components/form/`：`useSaveForm` 負責檢查、送出、顯示錯誤和重設，`<SaveForm>` 放送出的按鈕和整張表單的錯誤，欄位用 `<save.form.AppField name="...">` 加上 `field.TextField`、`LongTextField`、`NumberField`、`CheckField`、`RadioField`、`SelectField`。缺的種類加進 `fields.tsx`，每張表單共用。
- `values` 是欄位一開始的值，文字沒有值寫 `''`，數字寫 `undefined`；送出時，選填的空欄位不送，可以是 null 的送 null。
- 更新的表單：`values` 放整筆要送的欄位，連同讀到的 `version`；`next` 用回應的整筆算出新的值，接著再存才不會撞到自己剛存的版本。
- 時間的欄位用 `type="datetime-local"`：值用 `toLocalTime()` 轉出來，在 `convert` 用 `toMoment(values.at, item.at)` 轉回去，沒改過的才會原樣送回。只有日期的不換算。
- 存好之後要換頁或關對話框，寫在 `onSaved`，不用 effect。一頁有兩張表單時，`<SaveForm>` 各給一個 `label`。
- 可以不選的列舉：欄位加 `none="不指定"`，`values` 寫 `item.kind ?? ''`。
- 可以增減的多行：外層用 `<save.form.AppField name="lines" mode="array">`，加減用它的 `pushValue`、`removeValue`，每一行的欄位名稱是 `` `lines[${i}].name` ``。每一行在 `values` 加一個 `key` 當 React 的 key，送出時會自動去掉：原有的用序號，`values` 每次算出來才會一樣；`pushValue` 新加的用 `crypto.randomUUID()`。
- 畫面上沒有的欄位、或清單本身有錯時，顯示在整張表單的錯誤那裡。更新時遇到 409，`<SaveForm>` 會多一個「載入最新的內容」。

### 重要設定與地雷

以下都已在骨架實作。設定值以 `apps/web` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **契約 client 由 `packages/contracts` 生成並編譯**（web 不自生）：`@{{PROJECT_NAME}}/contracts` 的 `generate` = `openapi-ts`（`openapi-ts.config.ts`：input `../../specs/truth/contracts/openapi.yaml`、output `generated/`、`clean: true`、`module.extension: '.js'`〔相對 specifier 帶 `.js`，`dist` 才能被 Node 直接 import〕；plugins `@hey-api/typescript`、`@hey-api/sdk`、`@hey-api/client-fetch`〔`includeInEntry: true`：client 也匯出，`lib/api.ts` 才設定得到它〕、`zod`〔`requests: true`〕）**接著** `tsc -p tsconfig.build.json` 把 `generated/` 編譯成 `dist/`（`.js` + `.d.ts`）。web 用的三個入口：`@{{PROJECT_NAME}}/contracts`（型別＋sdk＋client）、`@{{PROJECT_NAME}}/contracts/react-query`（TanStack Query 的 options 與 key）與 `@{{PROJECT_NAME}}/contracts/zod`（Zod schema，例如 request body 的 `z<OperationId>Body`）；`zod` 是 contracts 的 dependency。`generated/` 與 `dist/` 皆 gitignore、禁止手改；web `package.json` 以 workspace 依賴 `@{{PROJECT_NAME}}/contracts`、消費其 `dist`，契約一改就跑 `just generate` 重產；`pnpm install`（根目錄的 `postinstall`）與 `just check` 也會跑，新 clone 不必另外產生。
- **playwright-bdd 設定**（`playwright.config.ts`）：`defineBddConfig` 的 `steps` 必須包含 `e2e/fixtures.ts`——bddgen 從它取得 `createBdd` 的自訂 `test`，漏列會報「Can't guess test instance」；`e2e/hooks.ts` 也要列，hook 才會註冊；`features` 指向基線 `../../specs/baseline/web/**`，在 `apps/web` 之外，所以 `featuresRoot` 設為 `../../specs`（產生的測試才留在 `.features-gen` 底下）。流程：先 `bddgen` 由 feature 產生 Playwright 測試，再 `playwright test`。
- **為何 `packages/contracts` 要編譯**（而非像 `packages/shared` 直接匯出 `.ts`）：web 以 sibling workspace 依賴 import 它，TS 會把被 import 的 `.ts` 併進 web 的嚴格 program 且**無法** `exclude`（放在 web 裡的生成碼才排除得掉）。hey-api 捆進的 client-fetch runtime（`generated/core/*.gen.ts`）不符 web 的 `exactOptionalPropertyTypes` → 直接 import 源碼會讓 `web typecheck` 紅。故 contracts 用 `tsc -p tsconfig.build.json`（`noCheck`：生成的程式不檢查，型別仍照嚴格設定寫出，`useQuery` 才收得下產生的 options）編成 `dist/` 的 `.d.ts`+`.js`；web 對 client 的**用法**仍照型別檢查。`tsconfig.json`（extends 嚴格 base）只用來**引導 openapi-ts 輸出風格**（`import type`、乾淨 optional），不做獨立 typecheck。web `tsconfig.json` 的 `exclude` 仍含 playwright-bdd 產測試的 `.features-gen`。
- **UI 元件**：Tailwind 和 shadcn 都設好了，`components/ui/` 已經有常用的元件，先用這些。沒有的才用 `yes n | pnpm --filter web exec shadcn add <元件>` 加，不用 `npx shadcn@latest`：它用到已經有的元件時會問要不要蓋掉，沒人回答就什麼都不加，卻還是回成功，所以一律答不要，加完確認檔案真的在；加完跑 `pnpm --filter web exec biome check --write .` 排版，把給人看的英文改成中文，再改到 lint 通過。它會順便用 pnpm 裝元件的依賴，沒列的也會直接加進 catalog：裝完看 `pnpm-workspace.yaml`，多了沒列過的套件就先問使用者要不要留。
- **已經有的元件不重新產生**：`components/ui/` 裡的都改過，不用 `shadcn add --overwrite`。圖表的顏色和名稱寫在 `<ChartContainer config>`，顏色用 `var(--chart-1)` 到 `var(--chart-5)`，資料列用 `var(--color-<key>)`；圓餅圖的 key 是每一塊的名稱。圖表本身要有 `aria-label`，例如 `<BarChart aria-label="每月數量">`；`<FieldError errors>` 只顯示第一個錯誤；`<Button>` 預設不送出表單，送出的那一個寫 `type="submit"`。
- **一個畫面有兩個以上的清單**：每個 `<ul>`、`<table>` 都加 `aria-label`，和雛形同名，測試靠它分辨。
- **圖片用 `next/image`**：它會縮成需要的大小、捲到才載入，並先留好位置，畫面才不會跳；`<img>` 由 lint 擋。寫 `width`、`height`，或用 `fill` 加 `sizes`（外層要有 `relative`）；一打開就看得到的最大那一張加 `preload`。
- **字型用系統內建的**：`next/font/google` 在建置時要連到 Google，它的西文字型也沒有中文。
- **設定只在 `lib/config.ts` 讀**：它用 Zod 驗證，值不合法時 `next dev` 一啟動就停下（`instrumentation.ts` 在伺服器啟動時載入它），`next build` 在產生頁面時停下，都說明原因；其他檔案讀 `process.env` 由 lint 擋（根目錄的工具設定檔除外）。不從 `next.config.ts` 載入：`just check` 的 `next typegen` 也載入它，卻不讀 `.env.development`。要加設定就加在 `lib/config.ts`（受保護）。`NEXT_PUBLIC_` 的值在 `next build` 時就寫進程式：部署時在 build 的環境設好，`next start` 時才改沒有用。它要寫全名、用 bracket notation（`process.env['NEXT_PUBLIC_API_BASE_URL']`）：Next 只替換寫出全名的地方，`noPropertyAccessFromIndexSignature` 擋 dot access。
- **基線測試打真的 core**：`playwright.config.ts` 起兩個伺服器：`just core-for-tests`（core 在 port 5100，資料庫是每次重建的 `db-test`）與 port 3100 的 `next dev`（`NEXT_PUBLIC_API_BASE_URL` 指向 5100；輸出目錄 `.next/e2e`，因為 Next 不讓同一個輸出目錄跑兩個 dev server，`just dev` 可能開著）。瀏覽器與 Next 伺服器的時區都是 UTC，刻意和業務時區不同：用錯時區的程式在這裡就紅。`e2e/hooks.ts` 在每個 scenario 前清空所有表（migration 歷史除外），所以只用一個 worker；跑完由 `e2e/teardown.ts` 移除 `db-test`，因為每個專案的測試資料庫都用 port 5433。`typecheck` 先跑 `next typegen`：`next-env.d.ts` 由 Next 產生、不進版控。
#### 聚焦執行

一個功能：`just accept web <功能>`，好幾個接在後面。每一題結束拍的照片在 `packages/acceptance/shots/`。基線：`just test-web`。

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

- 呼叫後端只用 `lib/api.ts` 匯出的函式，Server、Client Component 都一樣（security.md G-1）
- 後端位址只在 `lib/api.ts` 設定（取自 `lib/config.ts`）：呼叫時不另帶 `baseUrl`，也不拼接 user input；送往其他主機的呼叫會被 `lib/api.ts` 拒絕（security.md G-3）
- 提示不自己寫：送出前的檢查用 `@{{PROJECT_NAME}}/contracts/zod` 的 `z<OperationId>Body`，提示和 core 同一句；被拒絕時顯示 core 回的。表單和 `<ProblemAlert>` 已經照這樣做
- 只寫 TypeScript：`next.config.ts` 的 `pageExtensions` 只認 `.tsx`／`.ts`，lint 與型別檢查也只讀它們
- 時間一律用 `lib/time.ts` 依業務時區顯示與解讀（`showTime`、`toMoment`、`today`；畫面會印今天的頁面，`page.tsx` 先 `await connection()`，不然正式建置會失敗），不用瀏覽器或伺服器的時區。跟時間有關的業務規則（到期、營業時段等）由 core 判斷，測試用綁定的 `clock` 設定 core 的時間
- `page.tsx`、`layout.tsx` 這類 Next.js 規定要 default export 的檔案用 `export default`；其他檔案用 named export
