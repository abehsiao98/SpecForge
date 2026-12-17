# 精簡 G 實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL：用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐 task 執行；步驟用 `- [ ]` 追蹤。

**Goal：** 執行 `docs/2026-12-12-slim-and-real-design.md` §G（2026-12-17 精簡版）：把每個系統都會用到的固定做法寫進 stack 模板，用測試或 lint 把關。

**Architecture：** 分段做。每段：改 stack 模組 → `node scripts/real-run.ts` 兩個 core＋web 全綠 → 派 subagent 審查 → commit。⓪ 先做出 real-run，之後每段都用它驗。本文件寫全部路線與 ⓪ 的細部；其餘各段開工時才展開細部 task，因為各段要新增的套件得先給使用者確認，寫法也要等實機跑過才定得下來（設計文件 2026-12-17 進度）。

**Tech Stack：** Node 26 直跑 TypeScript（`node --test`）、Docker、just；stack 模組 `stacks/`。

**Spec：** `docs/2026-12-12-slim-and-real-design.md` §G（含 2026-12-17 進度的三個翻案、套件清單與規範瘦身）、§H（real-run 也是升級的驗證）；`docs/重構計畫.md` §3.6、§4.1、§7。

## Global Constraints

- 只依 `docs/` 的定案做；需求問題用選擇題問使用者（背景＋推薦），技術問題自己決定。
- 檔名 ASCII；script 一律 TS、Node 直跑。
- 版本一律寫精確版號；新增套件動手前先列給使用者確認。
- 模板註解只在「不寫會被改壞」的地方留一行原因。
- 規則搬進模板（lint、測試、骨架）後，同時從 stack 規範刪掉。
- 每段的閘門：靜態（`node --test "scripts/*.test.ts" "skills/gherkin-and-dsl/scripts/*.test.ts"`、`node scripts/check-skills.ts`、`node scripts/check-registry.ts`）＋ `node scripts/real-run.ts` 全綠 → subagent 審查 → commit 到本機 `main`；push 要使用者另外同意。

## 路線

| 段 | 內容（設計文件） | 要先給使用者確認的套件 |
| --- | --- | --- |
| ⓪ | `scripts/real-run.ts`（§G ⓪）；④ 的固定探測等 ④ 做好再加進來 | 無 |
| 1 | 規範瘦身＋lint 補強（2026-12-17 進度、§D）：先把該硬擋的升成 error，再砍 `typescript.md`、`csharp.md` 已被擋下的段落。排第一，後面各段的程式就照最終規則寫 | 無 |
| 2 | ① 錯誤、追蹤與維運 | 無（預期都用內建的） |
| 3 | ② 設定與時間；BannedApiAnalyzers 從這段開始用，§G 仍寫「架構測試擋」的條文一併對齊 | `Microsoft.Extensions.TimeProvider.Testing`、`Microsoft.CodeAnalysis.BannedApiAnalyzers` |
| 4 | ③ 資料存取（`version` 只給契約有 PUT 的表） | `EFCore.NamingConventions` |
| 5 | ④ 契約慣例（body 回歸自然語意）＋ real-run 的固定探測。探測檔要在 init 之後加進專案：先 commit 它，或在加之前就驗完 git，否則 git 檢查必紅 | 無 |
| 6 | 登入預留：core 只驗 JWT Bearer，測試用對稱 dev key 簽假 token；401／403 的固定出口。endpoint 若預設要驗章，第 5 段的探測要跟著帶 dev token | .NET 的 `Microsoft.AspNetCore.Authentication.JwtBearer` |
| 7 | ⑤ web | 表單套件（推薦 TanStack Form）；TanStack Query 已在 catalog |

順序的理由：①～⑤ 照設計文件的相依（③ 的時間欄位要 ② 的時鐘、③④ 的 409 要 ① 的錯誤格式、⑤ 要 ①②④ 與登入的出口）。

## Review Focus（⓪）

- Docker 沒在執行：一開始就停並說明，不要裝了幾分鐘才失敗。
- 某一步失敗：照樣 `docker compose down`，不把 5433／5100／3100 留給下一個 core 撞。
- 路徑長度：舊專案最長的檔案在專案內 212 字元，`%TEMP%\sfr\` 前綴 38 字元，Windows 上限 260，目錄名要 ≤ 4 字元。
- 第一個 core 失敗：第二個照跑，摘要兩個都列。
- 檢查留下沒進 `.gitignore` 的產物：`just check` 之後 git 不乾淨算失敗。init 是在檢查之後才 commit，所以內容固定的產物已經在第一個 commit 裡、git 照樣乾淨：再用 init 自己的 `assemble` 算出它寫了哪些檔案，和 `git ls-files` 比，多了（lockfile 除外）或少了（模板檔被誤擋）都算失敗。
- 失敗時看得到原因：主控台印出失敗那一步的最後 40 行，stdout 與 stderr 要照寫出的順序合在一起，不能把 stderr 全接在後面。

---

### ⓪ Task 1：`scripts/real-run.ts`

**Files:**
- Create: `scripts/real-run.ts`、`scripts/real-run.test.ts`
- Modify: `CLAUDE.md`（驗證）、`.claude/skills/upgrade-stacks/SKILL.md`（盤點第 1 步改用 real-run 建的專案）、`docs/adding-a-stack.md`（驗證第 2 步：core 用 `--core <id>`）、`docs/2026-12-12-slim-and-real-design.md`（進度：⓪ 完成、線一實機複驗結果）

**Interfaces:**
- Produces：`node scripts/real-run.ts [--core <id>]`，全綠 exit 0，否則 1。每個 core 一個專案 `<tmpdir>/sfr/<id 的首字母><n>`，每一步的指令與輸出寫在同層的 `<目錄名>.log`（init 的安裝與檢查細節在 init 自己的 log，路徑寫在裡面）；專案名稱 `Real Run <id>`（衍生代號 `real-run-<id>`，compose 專案也是這個名字）。④ 段之後會在 init 與 `just check` 之間插入固定探測。
- `export const nextName = (entries: readonly string[], prefix: string): string`
- `export const commitMismatch = (tracked: readonly string[], written: readonly string[]): { extra; missing }`（lockfile `pnpm-lock.yaml` 不算多）

- [x] **Step 1：寫失敗的測試**（`scripts/real-run.test.ts`）

```ts
test('nextName takes the next number after the highest one for its prefix', () => {
  assert.equal(nextName(['d19', 'd20', 'd20-run.log', 'd9c', 'D7', 'h15'], 'd'), 'd21')
  assert.equal(nextName(['h15'], 'd'), 'd1')
  assert.equal(nextName([], 'h'), 'h1')
})

test('commitMismatch lists committed files init did not write, and written files git does not hold', () => {
  assert.deepEqual(
    commitMismatch(['a.ts', 'pnpm-lock.yaml', 'tsconfig.tsbuildinfo'], ['a.ts', 'apps/web/.env.development']),
    { extra: ['tsconfig.tsbuildinfo'], missing: ['apps/web/.env.development'] },
  )
  assert.deepEqual(commitMismatch(['a.ts', 'pnpm-lock.yaml'], ['a.ts']), { extra: [], missing: [] })
})
```

- [x] **Step 2：跑 `node --test scripts/real-run.test.ts`，預期 FAIL（找不到模組）**
- [x] **Step 3：實作 `scripts/real-run.ts`**
  - `nextName`：只算整個名稱是「prefix＋數字」的項目，不分大小寫（Windows）。
  - 從 registry 讀 core（`loadFrame`／`loadStacks`，`STACKS` 從 init.ts 匯入），不寫死 id；`--core` 給了不存在的 id 就列出可用的並結束。
  - 先跑 `docker info`，失敗就印「Docker 沒有在執行」並 exit 1。
  - 每個 core 依序做：init（`process.execPath` 跑 `skills/init/scripts/init.ts create "Real Run <id>" --core <id> --dir <專案>`）→ 專案裡 `just check` → `git status --porcelain` 必須是空的 → `git ls-files` 和 init 寫的檔案比對（`commitMismatch`）→（不論前面成敗，連拋例外也算失敗、照樣往下，只要專案裡有 `compose.yaml`）`docker compose down`。要顯示輸出的指令加 `2>&1`；git 的只讀 stdout。失敗就停在那一步，印出最後 40 行，換下一個 core。
  - 主控台：每個 core 印出專案與 log 路徑、init 輸出的 `✔`／`⚠`／`✘` 行、之後每一步的 ✔／✘；最後是摘要，每個 core 一行（✔／✘、專案路徑；綠的寫花了幾分鐘，紅的寫哪一步與 log 路徑）。
- [x] **Step 4：靜態閘門綠**（Global Constraints 的三個指令）
- [x] **Step 5：實機**
  - `DOCKER_HOST=npipe:////./pipe/none node scripts/real-run.ts`：馬上結束、exit 1、說 Docker 沒有在執行。
  - `node scripts/real-run.ts --core nope`：列出 `dotnet`、`hono` 並 exit 1。
  - `node scripts/real-run.ts`：兩個 core 都 ✔、exit 0；跑完 `docker ps -a` 沒有 `real-run-*` 的容器。（比對第一次跑就抓到 `next dev` 寫的 `apps/web/AGENTS.md`；web 的 `next.config.ts` 關掉它之後全綠，另一個 commit。）
- [x] **Step 6：改文件**（Files 列的四份），再跑一次靜態閘門
- [x] **Step 7：派 subagent 審查 ⓪ 的改動，修完後 commit**

```bash
git add scripts/real-run.ts scripts/real-run.test.ts CLAUDE.md .claude/skills/upgrade-stacks/SKILL.md docs/adding-a-stack.md docs/2026-12-12-slim-and-real-design.md docs/2026-12-17-slim-g-plan.md
git commit -m "feat(G0): scripts/real-run.ts builds a fresh project per core and runs every check"
```
