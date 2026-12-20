# 精簡 G 實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL：用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐 task 執行；步驟用 `- [ ]` 追蹤。

**Goal：** 把每個系統都會用到的固定做法寫進 stack 模板，用測試或 lint 把關（`重構計畫.md` §3.6）。

**Architecture：** 分段做。每段：改 stack 模組 → `node scripts/real-run.ts` 兩個 core＋web 全綠 → 派 subagent 審查 → commit。各段開工時才展開細部 task。已完成的段不留細部：成果在模板與規範裡，細部與探測紀錄在 git 歷史（這份文件的 `56407e4` 版有第 1～4 段，`dbb5f4b` 版有第 5 段）。

**Tech Stack：** Node 26 直跑 TypeScript（`node --test`）、Docker、just；stack 模組 `stacks/`。

**Spec：** 設計文件 `docs/2026-12-12-slim-and-real-design.md` 的 G ⑤（第 7 段）；`docs/重構計畫.md` §3.6、§7（登入）。

## Global Constraints

- 只依 `docs/` 的定案做；需求問題用選擇題問使用者（背景＋推薦），技術問題自己決定。
- 檔名 ASCII；script 一律 TS、Node 直跑。
- 版本一律寫精確版號；新增套件動手前先列給使用者確認。
- 模板註解只在「不寫會被改壞」的地方留一行原因。
- 規則搬進模板（lint、測試、骨架）後，同時從 stack 規範刪掉。
- 每段的閘門：靜態（`node --test "scripts/*.test.ts" "skills/gherkin-and-dsl/scripts/*.test.ts"`、`node scripts/check-skills.ts`、`node scripts/check-registry.ts`）＋ `node scripts/real-run.ts` 全綠 → subagent 審查 → commit 到本機 `main` → push（使用者 2026-12-18 決定：每段 commit 後直接 push）。

## 路線

| 段 | 內容 | 要新增的套件 | 狀態 |
| --- | --- | --- | --- |
| ⓪ | `scripts/real-run.ts` | 無 | 完成 `debabbb` |
| 1 | 規範瘦身＋lint 補強 | 無 | 完成 `5e2de7f` |
| 2 | ① 錯誤、追蹤與維運 | 無 | 完成 `614aa58` |
| 3 | ② 設定與時間 | `Microsoft.Extensions.TimeProvider.Testing`、`Microsoft.CodeAnalysis.BannedApiAnalyzers` | 完成 `b646835` |
| 4 | ③ 資料存取 | `EFCore.NamingConventions` | 完成 `7b9d3c6`、`56407e4` |
| 5 | ④ 契約慣例＋real-run 的固定探測 | 無 | 完成 `58e966a`、`93a8c47`（Task 5.8）、`dbb5f4b`（Task 5.9）；剩下的見下 |
| 6 | 登入預留：core 只驗 JWT Bearer，測試用對稱 dev key 簽假 token；401／403 的固定出口。endpoint 若預設要驗章，real-run 的探測要跟著帶 dev token | .NET 的 `Microsoft.AspNetCore.Authentication.JwtBearer` | |
| 7 | ⑤ web（設計文件 G ⑤） | `@tanstack/react-form`（TanStack Form）；TanStack Query 已在 catalog | |

表中的套件使用者 2026-12-18 已一次確認；實作時發現用不到的就不加，並回報。第 6 段在第 7 段之前：web 要用登入的 401／403 出口。

## 接著做（照順序）

### 1. Task 5.8 驗證時另外發現的兩件（修法待使用者決定，動手前列給使用者確認）

- [ ] 參數用 `content` 而不是 `schema` 寫，契約 lint 照過；.NET 的 `Contract.ParametersOf` 讀不到 `schema` 就丟例外：那個 endpoint 每個請求都回 500，架構測試也以例外失敗，而不是說明。
- [ ] `rule/integer-format` 的 `where` 少了 `defined: true`：沒寫 `type` 的 schema（`{}`、只寫 `enum`、`nullable` 加 `allOf` 的引用）都報「整數要寫 format」，訊息誤導。可為 null 的引用怎麼寫，techstack.md 的慣例也沒寫：照 Redocly 要求補上 `type` 之後，物件的引用能過，列舉的引用（`type: string`）被文字長度的規則擋。

### 2. 資料庫的列舉存契約的值（第 5 段審查第 8 項，使用者 2026-12-19 選擇另外做）

- [ ] .NET 的 `DataConventions` 把列舉存成 C# 名稱（`Active`），DBML 與 Hono 都是契約的值（`active`）；照 DBML 在 migration 補值的資料，`Where(status == Active)` 查不到。改存 `ContractEnums` 的字串；只在資料庫用的列舉，值照 DBML 寫。單獨改、單獨審。

### 3. 第 6 段、4. 第 7 段

開工時才展開細部 task（見路線）。

## 接受不修

審查發現、決定不修的，之後審查不必再提：

### B ③ 的審查（2026-12-13）

- 用動態 `import()` 引用契約套件，lint 擋不到；但這樣拿到的 client 沒有位址，呼叫不會成功。
- `next build` 會清掉 `.next/e2e`，只在測試進行中同時 build 才有影響。

### 第 4 段的審查

- 一個名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填（命名照規範就不會發生）。
- 必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
- Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線兩個 core 共用，這些是各自的防呆。
- 拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（probe 的外鍵由 SQL 建）：它只在之後產生的 migration 看得到，模板在那行留了一行原因。

### G0–G4 的審查（使用者 2026-12-19 同意）

- migration 報告的風險樣式比對的是 EF Core 與 drizzle-kit 現在產出的寫法：升級後寫法若變了，報告會悄悄少列，沒有檢查會紅。它只是第二道提醒，第一道是動手前給使用者確認資料變更（`docs/重構計畫.md` §5）。
