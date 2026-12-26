---
name: upgrade-stacks
description: 維護者用：檢查 SpecForge 各 stack 寫死的版本有沒有新版、用到的技術有沒有更好的替代，或加入現在沒有的技術，逐項讓使用者決定，再改 stack 模組並驗證。只在想更新或新增技術時手動叫用，平常不查。
user-invocable: true
disable-model-invocation: true
---

# Upgrade Stacks（維護者）

更新與新增 SpecForge 技術的 skill，也是唯一會改技術的地方：`/specify`、`/build` 只用 `stacks/` 已經有的。什麼時候做由使用者決定：想更新，或 `/specify` 說缺了某個技術時才跑，平常不查、也不主動提。放在 SpecForge repo 本機（`.claude/skills/`），不隨 plugin 發給產品專案。

- **範圍**：只改 SpecForge 的 stack 模組——`stacks/` 底下的套件、寫死的版本與模板（共用層 `shared/` 與各 stack 的骨架 `skeleton/`、`root/`、規範 `rules/`、`module.ts`、`stack.ts`）。已經建好的專案不管，不會跟著更新。
- **版本寫死在 stack**：stack 模組直接寫上次驗證過的精確版號；`init` 只照抄、不上網查。**只有跑這個 skill，版本才會變。** 不要改 `init.ts` 的查版行為（它已經不查了）。
- **固定工作交給 script**：查版本是確定性的工作，由 script 做；你負責問使用者、判斷替代技術、照官方說明改模板。

每次進來先判斷在哪一關，接著只做那一關：**盤點 → 提案 → 修改 → 驗證 → 回報**。使用者要新增技術時，不做盤點，從提案開始。

## 關卡 1 — 盤點（有沒有新版）

目標：列出每個寫死的版本有沒有更新的版本（修補、次版、主版都列，主版另外標）。

1. 跑 `node scripts/real-run.ts`：每個 core 各建一個全新專案（含 web）並跑完所有檢查，輸出列出各專案的目錄；順便確認現在的版本是綠的。需要網路、Docker 與各 stack 的工具；每個 core 幾分鐘，第一次要下載套件與映像，會久一些。
2. 對每個專案跑 `node scripts/upgrade-inventory.ts <專案目錄>`。它會在專案裡跑平台原生的 `pnpm outdated` 與（dotnet 專案才有的）`dotnet list package --outdated`，再對 `compose.yaml` 的映像問 Docker Hub（`hubTags`），把有新版的套件彙整成一份清單、標出主版號。
3. script 沒涵蓋的另外查：使用者電腦要裝的工具下限——**Node、.NET SDK、pnpm** 的新版（沒有專案級 `outdated` 可用；查官方 LTS／發行頁，必要時用 Context7）。這些只寫下限與允許範圍，不是寫死的精確版號。

注意：原生 `outdated` 可能列出剛發布（未滿一天）的版本。catalog 的 `minimumReleaseAge` 管的是實際安裝，查詢不一定套用；逐項在「提案」關由使用者把關，不要自動採用太新的版本。

## 關卡 2 — 提案（要不要動）

把盤點結果**逐項**用選擇題問使用者，每項三選一：**沿用 / 更新到 x.y.z / 替換**。每項附上：

- 影響範圍（哪些 stack、骨架、規範會動）、風險（主版號、破壞性變更）、推薦與理由。
- 主版號升級一定單獨一項，講清楚破壞性變更。

**替代技術**：只有在有明確證據時才提——官方公告或文件改推薦別的做法、套件停止維護的紀錄等；附上來源（用 Context7 查官方文件佐證）。沒有證據就不要提替換。

**新增技術**：先問使用者要拿它做什麼。接著用 Context7 與官方文件找 2～3 個做法，其中一個是「不加，用現有的技術做」。每個做法除了上面那幾項，再附上來源，以及專案會因此多維護什麼。只加能讓專案少維護東西的（`docs/decisions.md` 原則 1）。

需求面（要不要這個技術）問使用者；純技術細節（版號怎麼對齊）你自己定。

## 關卡 3 — 修改（照官方說明改）

對使用者選「更新」、「替換」或「新增」的項目：

- 用 Context7 查**那個新版本**的官方升級說明，照著改 stack 模組裡寫死的版本（npm 套件在用到它的共用領域 `module.ts` 或 `stack.ts` 的 `CATALOG` fill；`Directory.Packages.props`、`compose.yaml`、`dotnet-tools.json` 等）、骨架與規範。
- 替換技術時，`stack.ts` 的宣告、受保護路徑與規範一起改，照樣要符合 `docs/adding-a-stack.md` 的合格清單（對齊單一 OpenAPI 契約、通過資安基線與該 stack 自己的檢查）。
- 新增技術時，看有多少系統會用到（`docs/decisions.md` 原則 7）：每個系統都會用到的，寫進骨架，並用測試或 lint 把關；只有部分系統會用到的，不進骨架，只寫死版本，並在規範寫清楚怎麼用。兩種都要加進 `techstack.md` 的片段，`/specify` 才知道有這個技術。
- 版本一律寫**精確**版號（`check-registry` 會擋範圍）。不要改 `init.ts`，也不要動已建好的專案。

## 關卡 4 — 驗證

- **實機**：`scripts/real-run.ts` 兩個 core＋web 全綠，含固定探測（`scripts/probe/`：照契約收送，最容易隨新版本悄悄改變的行為）。需要網路與 Docker。
- **新增的技術**：要有東西真的用到它才算驗過：寫進骨架的由骨架的測試驗；沒進骨架的，在實機建出來的專案照規範裝起來跑一次。
- **靜態**：`node --test "scripts/*.test.ts"` 全綠。
- 沒 Docker 的機器只能先跑靜態；實機複驗要留到有 Docker 的機器。

## 關卡 5 — 回報

用白話列給使用者：改了哪些技術與版本（從 → 到，主版號標出）、哪些維持沿用、替換或新增了什麼及理由、驗證結果（實機與靜態各自綠不綠）。還沒實機複驗就講明。新增了技術時，也說明只有之後新建的專案拿得到（`docs/plan.md`「待決定」第 15 項）。
