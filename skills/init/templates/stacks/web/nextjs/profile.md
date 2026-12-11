---
end: web
id: nextjs
title: "Next.js App Router (playwright-bdd)"
slot: apps/web
bdd_runner: playwright-bdd
prereqs: [node>=26, pnpm]
summary: "Next.js 16 App Router；畫面以 playwright-bdd 驗收"
test_command: pnpm --filter web test:bdd
---

# web / nextjs

## Run（聚焦）
`pnpm --filter web test:bdd`（即 `bddgen && playwright test`；justfile：`just test-web`）→ 所有 scenario passed、0 failed。

## DB / 容器
web 本身不起 DB／容器；`playwright.config.ts` 的 `webServer` 以 `pnpm dev` 啟動 Next.js（`BASE_URL` 預設 `http://localhost:3000`），畫面對到後端權威狀態時需另行起後端。

## DSL → step 綁法
`e2e/fixtures.ts` 匯出 `Given/When/Then`（playwright-bdd），步驟實作於 `e2e/steps/**/*.ts`，以 `page` fixture 操作畫面。

## Smoke（scenario≥1）
`e2e/smoke/smoke.feature`（開 `/`、看得到 level 1 heading），步驟在 `e2e/steps/smoke.steps.ts`。

## Feature 接線與地雷
`playwright.config.ts` 的 `defineBddConfig.features` 含 `../../specs/truth/features/web/**/*.feature`（相對於 init 後的 `apps/web/`）與 `e2e/smoke/**/*.feature`；steps 取 `e2e/steps/**/*.ts`。修改 feature 後須重跑 `bddgen`（`test:bdd` 已包含）。

## 版本 placeholder
見 `skeleton/PLACEHOLDERS.md`。版本一律精確版號；`@hey-api/openapi-ts`（供 frame `packages/contracts`）為 pre-v1 不可浮動。

## Install

```
pnpm --filter web exec playwright install chromium
```

## Verify

```
pnpm --filter web lint
pnpm --filter web typecheck
pnpm --filter web test:bdd
```

通過條件：lint、typecheck 結束碼 0；BDD 回報 `N passed`（N≥1）且沒有 failed。

## techstack 片段

### 三個基礎問題

- BDD：web：**playwright-bdd**
- 端：**`web`**（`apps/web`）
- 驗收 feature：`specs/truth/features/web/` 由 web playwright-bdd 執行

### 前端（`apps/web`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Web 框架 | `Next.js 16`（App Router） | 需要 SEO 的 webapp |
| UI | `Tailwind CSS 4` + `shadcn/ui` | 樣式與元件；由 `/build` 按功能安裝 |
| Client 狀態 | `Zustand 5` | client 端 UI 狀態 |
| 伺服器資料 | `TanStack Query 5` | Client Component 的資料抓取與快取；由 `/build` 按功能安裝 |
| API client | `@hey-api/openapi-ts`（client plugin：`@hey-api/client-fetch`，內建） | 消費 `packages/contracts` 由 `specs/truth/contracts/openapi.yaml` 生成的型別安全 client（web／mobile 共用） |
| 呼叫後端 | `serverFetch` / `clientFetch`（`lib/`） | 禁止原生 `fetch()`；base URL 只來自 `NEXT_PUBLIC_API_BASE_URL` |

### 測試與驗證

| 前端 BDD techstack | `playwright-bdd`（`Playwright` + Gherkin） | web E2E：`bddgen` 由 `specs/truth/features/web/` Gherkin 產生測試後以 `playwright test` 執行，操作畫面並對到後端權威狀態 |
| 架構守門（web） | `eslint-plugin-boundaries` | 切片與層級隔離 |
| Lint / Format（web） | `ESLint` + `Biome` | 型別安全規則與排版 |
