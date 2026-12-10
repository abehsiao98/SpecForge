# Phase 2 · Brick 1：stack registry + init 選 stack + onboarding 骨架 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 init 從「寫死單一 stack」改成由目錄即 registry 驅動、每端選 stack，並立起 onboarding 閘門骨架——產出與現狀**等價**（佈局相同、兩條 smoke 一樣綠、techstack 語意相同）。

**Architecture:** 現有三份模板（`monorepo`/`dotnet-api`/`nextjs-web`）以 `git mv` 重整為「stack 無關的框 `frame/`」+「每端可選的 stack `stacks/<端>/<id>/{profile.md, skeleton/}`」。init 掃 `stacks/<端>/*` 得可選集（>1 才問、==1 自動選），`frame/`→根、各選定 `skeleton/`→其 `slot`。新增維護期 skill `stack-onboard` 記錄 onboarding 閘門。v1 只有 `core=.NET`、`web=Next.js` 各一個，是用 registry **重新表達已會動的東西**。

**Tech Stack:** Claude Code plugin（Markdown skill）、TypeScript（Node 26，`node --test`，型別自動剝除）、既有 .NET 10 + Reqnroll / Next.js + playwright-bdd 骨架原樣搬移。

**Spec:** `docs/2026-12-08-phase2-stack-registry-design.md`（已核可；母設計 `docs/2026-12-08-multi-stack-design.md`）。本計畫實作該設計〈定案的做法 §1–§6〉與〈留給實作者〉的決定，並吸收〈builder-check 回饋〉的 v1 範圍收斂。

## Global Constraints

逐條 binding，每個 task 隱含包含：

- **Claude-only**；內部 skill `user-invocable: false`。
- **smoke 硬門檻 scenario≥1**；無可行 BDD 執行方式則停下明講，不硬湊假 harness。
- **檔名／目錄一律 ASCII**；檔案內容可中文。規格層 tech-agnostic。
- **兩個既有靜態 gate 續綠**：`node --test scripts/check-skills.test.ts`、`node --test skills/gherkin-and-dsl/scripts/audit.test.ts`（續 3/3）。
- **搬遷一律 `git mv`**，保 git 歷史；**絕不 `git add -A`**（`ref/` 已 gitignore，永不進版控）。
- **等價（非逐位元組）**：重整後、尚無新 stack 時，init 產出與現狀等價——佈局相同、兩條 smoke 一樣綠、`techstack.md` 語意相同；因改組裝/填值且用 `git mv`，不要求逐檔逐位元組相同。
- **v1 範圍收斂**（builder-check）：frame 暫原樣保留跨-stack recipe（justfile/prereq/package.json 等），不依 stack 抽換；techstack 用「frame 範本＋填值」，**不**做真正片段組裝（延到某端 >1 stack）；profile 的 install/smoke 指令 v1 仍寫在 init，profile = frontmatter + prose。
- **終端 init 不開放 runtime 擴充**（不顯示「新增 stack」）；新增 stack 一律 plugin 維護期經 `stack-onboard`。
- 對外指令不變（仍只有 init/specify/build）；使用者可見產出佈局不變（決定 G）。

## Review Focus

spec 隱含、但未必有自動測試涵蓋、最可能咬人的點（most-likely 先）：

1. **選單分支**：某端有 >1 stack 時 init 必須真的問，不可對唯一選項寫死。→ 結構面由 Task 1 的「兩 stack fixture」測試涵蓋；runtime 提問由 Task 6 acceptance 手動驗。
2. **frame→根複製不得把 `techstack.template.md` 原樣帶進專案**：它由 init 消費成 `specs/truth/techstack.md`，模板檔本身不可落在專案根。→ Task 4 驗證 + acceptance。
3. **git mv 必須保歷史，且任何地方都不得殘留舊模板路徑** `templates/monorepo|dotnet-api|nextjs-web`。→ Task 2（歷史）+ Task 4（zero-stale sweep）。
4. **prereqs 必須取所選 stack 的聯集**（v1 聯集＝現行 docker/dotnet/node/pnpm），不可寫死。→ Task 4 prose；profile 帶 `prereqs`（Task 1/3 保證存在）。
5. **techstack 範本不得殘留 registry 後即不成立的句子**（如「技術棧固定為 .NET + Next.js」）。→ Task 3 字串檢查。

---

## File Structure

- `scripts/check-registry.ts`（新）：`validateRegistry(stacksDir)` 純函式，驗 registry 佈局/profile frontmatter。
- `scripts/check-registry.test.ts`（新）：fixture 單元測試 + 對真實 `stacks/` 的驗證。
- `skills/init/templates/frame/`（＝原 `monorepo/` git mv）。
- `skills/init/templates/stacks/core/dotnet/{profile.md（新）, skeleton/（＝原 dotnet-api/）}`。
- `skills/init/templates/stacks/web/nextjs/{profile.md（新）, skeleton/（＝原 nextjs-web/）}`。
- `skills/init/templates/techstack.template.md`（＝原 `techstack.md` 改寫；仍在 templates 根，由 init 填值）。
- `skills/init/SKILL.md`（改：模板表 + Step 1/2.5/3/4/5–7 + 全部路徑）。
- `skills/stack-onboard/SKILL.md`（新；`user-invocable:false`）。
- `docs/plans/2026-12-08-phase2-registry-acceptance.md`（新；使用者手動 live smoke 驗收）。
- 連帶：引用舊模板路徑的 tech-specs / 文件（Task 4 一併掃改）。

---

### Task 1: registry 結構驗證器（新 gate）

把「registry 佈局是否合法」做成可自動跑的閘門——這是本塊唯一的新程式碼，也是日後 onboard Hono/Expo profile 時自動擋錯的保險（符合「少維護」）。fixtures 用 temp 目錄，與真實模板無關，故可先寫。

**Files:**
- Create: `scripts/check-registry.ts`
- Test: `scripts/check-registry.test.ts`

**Interfaces:**
- Produces: `validateRegistry(stacksDir: string): string[]` — 回傳問題字串陣列（空＝合法）。Task 3 的測試會 import 它驗真實 `skills/init/templates/stacks`。

**規則（驗什麼）：** 對 `stacksDir/<end>/<id>/`：(a) 有 `profile.md` 且含 YAML frontmatter；(b) frontmatter 必含 `end`、`id`、`title`、`slot`、`bdd_runner`、`prereqs`；(c) `end` 等於其父目錄名、`id` 等於其目錄名；(d) `prereqs` 為非空陣列、`slot` 為非空字串；(e) 同層有 `skeleton/` 目錄。任一不符 → 在回傳陣列加一條可讀訊息。

- [ ] **Step 1: 寫失敗測試** `scripts/check-registry.test.ts`

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateRegistry } from './check-registry.ts';

function scaffold(spec) { /* 在 mkdtemp 下照 spec 建 <end>/<id>/profile.md + skeleton/ */ }

test('valid single-stack end → no problems', () => {
  const dir = scaffold({ core: { dotnet: { fm: {end:'core',id:'dotnet',title:'t',slot:'services/core',bdd_runner:'Reqnroll',prereqs:['docker']}, skeleton:true } } });
  assert.deepEqual(validateRegistry(dir), []);
});

test('two stacks under one end → still valid (選單分支資料面)', () => {
  const dir = scaffold({ core: { dotnet: {/*valid*/}, hono: {/*valid, id hono, runner cucumber*/} } });
  assert.deepEqual(validateRegistry(dir), []);
});

test('missing profile frontmatter key → reports that key', () => { /* 缺 slot → 問題含 'slot' 與路徑 */ });
test('missing skeleton/ dir → reports skeleton', () => { /* ... */ });
test('end mismatch dir → reports mismatch', () => { /* profile end=web 放在 core/ 下 */ });
```

- [ ] **Step 2: 跑測試確認紅燈**。Run: `node --test scripts/check-registry.test.ts`　Expected: FAIL（`validateRegistry` 未定義）。
- [ ] **Step 3: 實作** `validateRegistry(stacksDir: string): string[]` in `scripts/check-registry.ts`。讀目錄、解析 frontmatter（簡單行解析即可，無需 YAML 套件：抓 `key: value`、`prereqs` 支援 `[a, b]` 或多行 `- a`），依上「規則」收集問題。
- [ ] **Step 4: 跑測試確認綠燈**。Run: `node --test scripts/check-registry.test.ts`　Expected: PASS（全部）。
- [ ] **Step 5: Commit**　`test(registry): add check-registry structural validator + fixtures`

---

### Task 2: git mv 既有三模板到 frame/stacks 佈局

純搬移、保歷史。本 task 後 `init/SKILL.md` 仍指向舊路徑（Task 4 才改）＝預期中間態。

**Files:**
- Move: `skills/init/templates/monorepo/*` → `skills/init/templates/frame/`
- Move: `skills/init/templates/dotnet-api/*` → `skills/init/templates/stacks/core/dotnet/skeleton/`
- Move: `skills/init/templates/nextjs-web/*` → `skills/init/templates/stacks/web/nextjs/skeleton/`

**Interfaces:**
- Produces: 三個新路徑（`frame/`、`stacks/core/dotnet/skeleton/`、`stacks/web/nextjs/skeleton/`）供 Task 3（profile 並置）、Task 4（init 路徑）使用。

> **地雷：不要動骨架內的相對路徑。** `skeleton/` 內的相對路徑（`DotnetApi.csproj` 的 `ReqnrollFeatureFiles Include="../../specs/truth/features/core/**"`、`playwright.config.ts` 的 feature 路徑）是**相對於 init 複製目的地**（`services/core`/`apps/web`，皆專案根下兩層），不隨模板在 plugin repo 內被搬深而改。搬移只改檔案在 repo 的位置，骨架內容逐位元組不動。

- [ ] **Step 1: 建目的目錄並 `git mv`**。逐檔（或逐目錄）`git mv`；含隱藏檔（`.editorconfig`、`.storybook`、`.gitignore` 等）——用 `git mv` 保歷史，勿用 OS 複製。
- [ ] **Step 2: 歷史驗證**。Run: `git log --follow --oneline -- skills/init/templates/stacks/core/dotnet/skeleton/DotnetApi.csproj`　Expected: 看得到搬移前的提交（歷史接續）。
- [ ] **Step 3: 既有 gate 續綠**。Run: `node --test scripts/check-skills.test.ts` 與 `node --test skills/gherkin-and-dsl/scripts/audit.test.ts`　Expected: 分別 PASS、3/3。
- [ ] **Step 4: Commit**　`refactor(init): git mv templates into frame/ + stacks/<end>/<id>/skeleton/`

---

### Task 3: 兩份 profile + techstack 範本

替兩個既有 stack 寫 profile，並把 `techstack.md` 改成 frame 範本。

**Files:**
- Create: `skills/init/templates/stacks/core/dotnet/profile.md`
- Create: `skills/init/templates/stacks/web/nextjs/profile.md`
- Rename+Modify: `skills/init/templates/techstack.md` → `skills/init/templates/techstack.template.md`

**Interfaces:**
- Consumes: `validateRegistry`（Task 1）、搬好的 `stacks/`（Task 2）。
- Produces: profile frontmatter schema（`end`/`id`/`title`/`slot`/`bdd_runner`/`prereqs`）+ prose 區塊，供 Task 4 的 init 讀 `slot`/`prereqs`；`techstack.template.md`（含 `{{PROJECT_TITLE}}`）。

**profile 內容（依設計 §2）：** frontmatter 六鍵 + prose 區塊：`## Run`（聚焦指令與期望，如 `dotnet test services/core → Passed:N(N≥1) Failed:0`）、`## DB / 容器`、`## DSL → step 綁法`、`## Smoke（scenario≥1）`、`## Feature 接線與地雷`、`## 版本 placeholder`（指向 `skeleton/PLACEHOLDERS.md`）、`## techstack 片段`（本 stack 貢獻給 techstack 的列；v1 作文件用，init 尚不機械組裝）。值取自現 `techstack.md`／各 skeleton：
  - core/dotnet：`slot: services/core`、`bdd_runner: Reqnroll`、`prereqs: [docker, dotnet>=10]`。
  - web/nextjs：`slot: apps/web`、`bdd_runner: playwright-bdd`、`prereqs: [node>=26, pnpm]`。

**techstack.template.md（v1＝frame 範本＋填值，不做片段組裝）：** 保留現檔的類別結構與內容，但：(a) **刪**第 4 行「技術棧固定為 .NET + Next.js + PostgreSQL，不做堆疊選擇題」；(b) 把「## 本次（Phase 1）範圍外」改為中性標題（如「## 範圍外／非目標」與「## 已設計，之後引入」），不再綁 SpecForge 的 Phase 字樣；(c) 保留 `{{PROJECT_TITLE}}`，其餘內容維持（v1 仍 core=.NET+web=Next，故等價）。

- [ ] **Step 1: 寫兩份 profile.md**（上述 frontmatter + prose）。
- [ ] **Step 2: 改寫 techstack.template.md**（`git mv` 改名後編輯；套用上 (a)(b)(c)）。
- [ ] **Step 3: 驗真實 registry 合法**。在 `scripts/check-registry.test.ts` 增一條：`validateRegistry('skills/init/templates/stacks')` 回傳 `[]`。Run: `node --test scripts/check-registry.test.ts`　Expected: PASS。
- [ ] **Step 4: 字串檢查（Review Focus #5）**。Run: `rg -n "技術棧固定|固定為 .NET" skills/init/templates/techstack.template.md`　Expected: 0 筆。
- [ ] **Step 5: Commit**　`feat(init): add dotnet/nextjs profiles + techstack template`

---

### Task 4: 改寫 init SKILL.md（流程 + 路徑 + 選 stack + techstack 填值）

init 的行為核心。端集合由 `stacks/<端>/` 的存在推得（不另立清單檔）。

**Files:**
- Modify: `skills/init/SKILL.md`（模板表 + Step 1/2.5/3/4/5–7 + 全部路徑）
- Modify: 任何殘留舊模板路徑的 tech-specs／文件（以 Step 5 sweep 找齊）

**Interfaces:**
- Consumes: `frame/`、`stacks/<端>/<id>/{profile.md,skeleton/}`（Task 2/3）；profile 的 `slot`/`prereqs`/run/smoke。

**改動（依設計 §4）：**
- **模板表**：`monorepo→根`、`dotnet-api→services/core`、`nextjs-web→apps/web`、`techstack.md→specs/truth/techstack.md` 改述為：`frame/→根`；`stacks/<端>/<選定>/skeleton/→該 profile 的 slot`；`techstack.template.md →（填值後）specs/truth/techstack.md`。
- **Step 1 工具鏈**：改為「所選 stack 的 `prereqs` 聯集」（v1 聯集＝現行 docker/dotnet/node/pnpm，行為不變）。
- **新 Step 2.5 選 stack**：對端集合中每端列 `stacks/<端>/*`；>1 才問使用者、==1 自動選並回報（v1 皆自動：core=.NET、web=Next.js）；**不提供「新增」**（§6：新增屬維護期 `stack-onboard`）。回報格式：`已選 stack：core=<title>、web=<title>`。
- **Step 3 複製**：`frame/`→根；每個所選 `skeleton/`→其 `slot`；placeholder 解析/替換/刪 `PLACEHOLDERS.md` 不變。**不得**把 `techstack.template.md` 複製進專案。
- **Step 4 techstack**：讀 `techstack.template.md`、填 `{{PROJECT_TITLE}}`（v1 不組裝片段）、寫 `specs/truth/techstack.md`、確認與所選骨架一致。
- **Step 5–7 安裝/smoke/回報**：依所選 profile 的 Run + Smoke（v1 聯集＝現行兩條 smoke，scenario≥1）。

- [ ] **Step 1: 改寫 `init/SKILL.md`**（上述全部；description 的路徑也更新）。
- [ ] **Step 2: check-skills 續綠**。Run: `node --test scripts/check-skills.test.ts`　Expected: PASS。
- [ ] **Step 3: zero-stale sweep（Review Focus #3）**。Run: `rg -n "templates/monorepo|templates/dotnet-api|templates/nextjs-web" skills tech-specs scripts`　Expected: 0 筆（`ref/` 不計；**不掃 `docs/`**——設計/計畫文件會合理敘述舊路徑）。有殘留就改掉。
- [ ] **Step 4: 人工讀過** Step 2.5 選單邏輯確為「>1 才問、==1 自動選、無新增」，且 Step 3 不複製 `techstack.template.md`（Review Focus #1/#2）。
- [ ] **Step 5: Commit**　`feat(init): registry-driven stack selection + frame/skeleton copy + techstack fill`

---

### Task 5: `stack-onboard` skill 骨架

維護期流程 skill，記錄 onboarding 閘門；不生成任何新 stack。

**Files:**
- Create: `skills/stack-onboard/SKILL.md`

**Interfaces:**
- 無 init 介面（§6：不由終端 init 呼叫）。獨立維護期程序。

**內容（依設計 §5）：** frontmatter `user-invocable: false` + 本 repo 既有 skill 必備欄位（比照其他內部 skill）。本文載明閘門契約：生成 profile + skeleton → 跑 smoke → **scenario≥1** → **停下，把生成的 harness/骨架 + smoke 結果交使用者審** → 核可後才 commit 進 **plugin repo 的** `skills/init/templates/stacks/<端>/<id>/` → 無可行 BDD 執行方式則停下明講、不硬湊假 harness。明述：本塊只立流程骨架，具體某 stack 怎麼生 skeleton 隨該 stack 在 brick 3/4 帶入。

- [ ] **Step 1: 寫 `skills/stack-onboard/SKILL.md`**（frontmatter 比照既有內部 skill；本文為閘門契約）。
- [ ] **Step 2: check-skills 綠（含新 skill）**。Run: `node --test scripts/check-skills.test.ts`　Expected: PASS。若 check-skills 用固定清單/數量，於此 task 一併更新使其涵蓋 `stack-onboard`。
- [ ] **Step 3: Commit**　`feat(stack-onboard): add maintainer-time onboarding gate skeleton skill`

---

### Task 6: 驗收文件 + 全框架終掃

**Files:**
- Create: `docs/plans/2026-12-08-phase2-registry-acceptance.md`

- [ ] **Step 1: 寫 acceptance 文件**（比照 `docs/plans/2026-12-08-multi-stack-phase1-acceptance.md`）：使用者在空目錄跑 `/specforge:init`（core=.NET、web=Next.js 自動選），驗收項＝(a) 佈局與現狀相同（`services/core`+`apps/web`+`packages/shared`+`specs/truth/...`）；(b) `specs/truth/techstack.md` 填值正確、無模板殘留、無 `techstack.template.md` 落地；(c) 兩條 smoke 皆綠、scenario≥1。前置：Docker + pnpm + .NET。
- [ ] **Step 2: 三個 gate 全綠**。Run: `node --test scripts/check-skills.test.ts`、`node --test scripts/check-registry.test.ts`、`node --test skills/gherkin-and-dsl/scripts/audit.test.ts`　Expected: 全 PASS、audit 3/3。
- [ ] **Step 3: 全框架 zero-stale 終掃**。Run: `rg -n "templates/monorepo|templates/dotnet-api|templates/nextjs-web" skills tech-specs scripts`　Expected: 0 筆（不掃 `docs/`）。
- [ ] **Step 4: Commit**　`docs(init): phase2 registry brick acceptance + final sweep`
