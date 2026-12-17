# skill 模板

SpecForge 的 skill 分兩種版型，各自定死；新增或修改 skill 時照這份走。`scripts/check-skills.ts` 守結構底線（名稱、frontmatter、無懸空參照），版型本身靠這份文件與審閱維持。決策見 `重構計畫.md` §5（2026-12-17 取代 12-14 的四塊寫法）。

## 共同規則

- **frontmatter**：`name`（＝資料夾名）、`description`（做什麼、何時被呼叫、邊界）、`user-invocable`（只有 `build`、`specify`、`init` 是 `true`，其餘 `false`；`init` 另加 `disable-model-invocation: true`）。
- **標題**：`# <Title-Cased 資料夾名>`（`api-plan` → `# API Plan`，`spec-by-example` → `# Spec By Example`）。
- **角色段**：標題下 1–2 句，講這支 skill 擁有哪個 truth／產物、硬邊界是什麼。
- **步驟一律動詞開頭**，不用 `READ` / `THINK` / `WRITE` / `DELEGATE` 標記——動詞本身就講明了副作用：
  - 呼叫別的 skill →「以 Skill tool 呼叫 `specforge:<skill>`」
  - 動 truth →「寫入／更新 `specs/truth/…`」
  - 其餘 →「讀取 …」「整理／盤點 …」「向呼叫者／使用者回報 …」

## 目錄契約（每條規則只有一個來源）

| 放哪 | 裝什麼 |
|---|---|
| `SKILL.md` | 版型步驟（流程骨架）；只「指向」規則，不把規則正文抄進來。 |
| `rules/` | 條列式規則與高槓桿經驗（工具擋不住的那種）。 |
| `templates/` | 帶插槽的固定版型與範例產物。 |
| `scripts/` | 確定性的產出與檢查（TypeScript，Node 直接跑）。 |

## 版型一：worker skill

產 truth 或產物、被 orchestrator 呼叫的 skill：`write-spec`、`spec-by-example`、`ui-plan`、`technical-research`、`system-analysis`、`api-plan`、`data-plan`、`dsl-refine`、`gherkin-and-dsl`、`tasks`、`implement`、`bdd`、`clarify`、`constitution`、`truth-delta`。

```
# <Title>
<角色段：擁有什麼 truth／產物、邊界>

## Operating Principles   （選用，複雜 skill 才用）
- 跨 phase 的硬規則，塞不進角色段時才獨立出來（例：implement 的 One-Shot 政策）。

# SOP

## Phase 1 -- 對齊／讀取
1. 讀取 …

## Phase N -- 交付
1. （若需要）以 Skill tool 呼叫 `specforge:…`
2. 向呼叫者／使用者回報 …

## Additional Resources   （選用）
- 指到 `STANDARDS.md`、`rules/…`、範例。
```

## 版型二：入口 orchestrator

只排序別的 skill、驅動使用者流程，不自己產 truth：`build`、`specify`、`init`。不走 Phase／動詞步驟，用呼叫導航清單 + 自訂區塊：

```
# <Title>
<角色段：是哪個使用者動作的唯一入口>

# SOP
依序以 Skill tool 呼叫（每步先看產出是否已存在且與 `truth-delta.md` 一致，是就跳過）：
1. specforge:…

## <自訂區塊>
例：build 的「續跑」「中途問題分三級」；specify／init 的 `## Step 1..N`。
```
