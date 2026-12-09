#!/usr/bin/env bash
# Fixture: a project whose techstack (written by init) already fixes a .NET backend with PostgreSQL.
set -euo pipefail
mkdir -p specs/truth specs/plans
cat > specs/truth/techstack.md <<'MD'
# Phase 0 技術堆疊總結：Todo App

## 三個基礎問題的答案

| 問題 | 答案 |
| --- | --- |
| 各端 BDD techstack | 核心 `core`：**Reqnroll**；web：**playwright-bdd** |
| 測試策略 | **E2E** |
| 系統有哪些端 | **`core`**（`services/core`）+ **`web`**（`apps/web`） |

## 技術堆疊總覽

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Web 框架 | `Next.js 16`（App Router） | 前端 |
| 後端 | `.NET 10` Minimal API | API 與商業規則 |
| 資料庫 | `PostgreSQL 17` | 系統權威狀態 |
| ORM | `EF Core 10` + `Npgsql` | 資料存取 |
MD
