---
end: web
id: nextjs
title: "Next.js App Router (playwright-bdd)"
slot: apps/web
bdd_runner: playwright-bdd
prereqs: [node>=26, pnpm]
---

# web / nextjs

## Run（聚焦）
`pnpm --filter web test:bdd`（即 `bddgen && playwright test`；justfile：`just test web`）→ 所有 scenario passed、0 failed。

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

## techstack 片段
- 前端：`Next.js 16`（App Router）、`Tailwind CSS 4` + `shadcn/ui`、`Zustand 5`、`TanStack Query 5`、契約 client（消費 `packages/contracts`）、`serverFetch`/`clientFetch`
- 測試：`playwright-bdd`（`Playwright` + Gherkin）；守門 `eslint-plugin-boundaries`；Lint `ESLint` + `Biome`
