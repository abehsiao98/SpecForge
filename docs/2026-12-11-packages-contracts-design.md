# `packages/contracts` brick 設計（SpecForge）

- 日期：2026-12-11
- 狀態：**已核准（2026-12-11）**
- 來源：superpowers:brainstorming。母設計 `docs/2026-12-08-multi-stack-design.md` 決定 **C**（單一權威契約＝核心 OpenAPI，兩 BFF 消費其生成 client）與 **H**（過線形狀單一來源＝契約 codegen，不手寫、不放 `packages/shared`），reviewer 答 #4。使用者 2026-12-11 於兩方案中選 **A**。

> **實作後修訂（2026-12-11，final review 後）**：原設計把生成輸出當「源碼直出」（比照 `packages/shared` 匯出 `.ts`、不編譯）。fresh-subagent review＋實測發現：web 以 sibling 依賴 import 生成碼時，hey-api 捆入的 client-fetch runtime 不符 web 的 `exactOptionalPropertyTypes`，且被 import 的 `.ts` 無法被 web `exclude` →`/build` 的 web typecheck 會紅。**定案改為**：`packages/contracts` 以 `tsc -p tsconfig.build.json`（放寬 pedantic flag）**編譯成 `dist/`（`.js`+`.d.ts`）**，web 消費 `dist`（`skipLibCheck` 跳過生成 `.d.ts`）。故下文「生成輸出／`exports`／不編譯」等處以此為準：`exports` 指 `dist`、`generate` = `openapi-ts` + `tsc` build、devDeps 含 `@{{PROJECT_NAME}}/tsconfig` + `typescript`、新增 `tsconfig.build.json`。consume path 已於 throwaway 以非空契約＋真實 import 驗綠。

## 意圖與為什麼

把「由核心 OpenAPI 生成的 TS typed client」從 web 內部（現在各自生在 `apps/web/lib/api/`）抽成一個**全端共用**的 workspace 套件 `packages/contracts`，讓 web（以及之後的 mobile／dual-BFF）用**同一份** typed client 打核心，而不是各端各自重生、各自 drift。這是 Hono／Expo 之前該先鋪好的地基：Expo mobile 會直接消費同一個 `@<專案>/contracts`。

## 目標

- 新增 frame 套件 `packages/contracts`：由 `specs/truth/contracts/openapi.yaml` 經 openapi-ts 生成 **types ＋ 執行環境中性的 `@hey-api/client-fetch`** client，匯出為 `@{{PROJECT_NAME}}/contracts`。
- web 改**消費** `@{{PROJECT_NAME}}/contracts`，不再自生 client。
- 契約一改 → 重生 → 全端 `tsc` 立即反映（擋 drift）。
- 全程 Docker-free 可建可驗。

## 非目標 / 反目標

- **不**插入 BFF、**不**加 mobile、**不**動 dual-BFF（都是後續 brick）。
- **不**選 client-fetch 以外的 flavor（Next 專屬 client-next 本案移除；RSC 快取取捨已與使用者確認，起手骨架零影響、可逆）。
- **不**手寫 client、**不**把生成的 DTO 放進 `packages/shared`（決定 H）。
- **不**改 web 既有原始碼邏輯（目前骨架沒有任何地方 import `lib/api`，所以抽出近乎零原始碼 ripple）。
- **不**動 core（.NET 的 NSwag codegen 是核心自己的事，與此無關）。

## 約束

- 版本一律 init 時解析、精確版號（`{{OPENAPI_TS_VERSION}}`；client-fetch 自 openapi-ts bundle，不另立套件／placeholder——沿用 B3 的認識）。
- 生成輸出為 build 產物：gitignored、不手改、init 時生成（比照 web 現行 `lib/api`）。
- 檔名／目錄 ASCII。

## 方案（考慮過的）

- **A（選定）**：`contracts` 吐 types＋中性 `client-fetch` client，全端共用一份生成 client。少手寫、少出錯、跨 runtime（Next server／Node／Expo RN 皆有 Fetch API）；契合「少維護＝生成優於手寫」。
- **B（不選）**：`contracts` 只吐 types，各 app 手寫 fetch。更輕的依賴但把維護成本轉成每個 endpoint 的手寫呼叫，且 web 要拆掉既有生成 client 走回頭路。
- **現況（不續用）**：client 生在 web 內部、Next 專屬，無法被 mobile 共用——正是本 brick 要解的。

## 設計（怎麼做）

**新套件 `packages/contracts/`（放 frame，比照 `packages/shared`／`eslint-config`／`tsconfig` 這些 frame-TS 套件；v1 web 必選，故 frame 內合理）：**
- `package.json`：`"name": "@{{PROJECT_NAME}}/contracts"`、`private`、`"generate": "openapi-ts"`、devDep `@hey-api/openapi-ts@{{OPENAPI_TS_VERSION}}`、`exports`/`types` 指向生成 barrel（TS source 直出、無 build，比照 `packages/shared`）。
- `openapi-ts.config.ts`：`input: '../../specs/truth/contracts/openapi.yaml'`、`output: { path: '<生成目錄>', clean: true }`、`plugins: ['@hey-api/client-fetch']`（預設一併生成 types＋sdk）。
- `tsconfig.json`：extends `@{{PROJECT_NAME}}/tsconfig`。
- 生成目錄 gitignored（root `.gitignore` 或 package-local）。

**web 改動（stack skeleton）：**
- `package.json`：移除 `"generate"` script 與 `@hey-api/openapi-ts` devDep；dependencies 加 `"@{{PROJECT_NAME}}/contracts": "workspace:*"`。
- 刪 `openapi-ts.config.ts`。
- 清掉 `lib/api` 相關 ignore：`biome.json`（`!**/lib/api`）、`eslint.config.mjs`（`lib/api/**`）、`tsconfig.json`（exclude `lib/api`）。
- 原始碼無需改（沒有 import `lib/api`）；未來 web 碼從 `@{{PROJECT_NAME}}/contracts` import，走 web 既有 server-only／fetch 紀律。

**init SOP（`skills/init/SKILL.md`）：**
- Step 5 安裝依賴：`pnpm install` 後、web smoke 前，加一步生成契約 client：`pnpm --filter "@{{PROJECT_NAME}}/contracts" run generate`（web typecheck/smoke 依賴它先存在）。
- `{{OPENAPI_TS_VERSION}}` 仍由 web 的 `PLACEHOLDERS.md` 解析（沿用「frame-TS 套件的版本 placeholder 由 web stack 清單解析」既有模式）；web `PLACEHOLDERS.md` 保留該列、`package.json` 不再出現該 placeholder（移到 contracts）。

## 留給實作者 / plan 階段細節

- 生成目錄實名（`src/` vs `generated/`）與 openapi-ts 生成 barrel 檔名／exports 精確值 → 動工前以 Context7 對 openapi-ts 0.99 確認預設 plugin 行為。
- 生成目錄 gitignore 放 root 還是 package-local。
- 要不要給 contracts 一個 `typecheck`（對生成碼 `tsc --noEmit`）納入驗證。

## 驗證（Docker-free）

重新實例化一份 throwaway（frame＋contracts＋web，解析 placeholder）→ `pnpm install` → `pnpm --filter "@…/contracts" generate` → web `lint`＋`typecheck`＋`test:bdd` 全綠，證明抽出後 web 仍綠、契約 client 生成並被解析得到。core 不受影響。
