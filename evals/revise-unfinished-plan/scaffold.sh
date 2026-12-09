#!/usr/bin/env bash
# Fixture: plan 001 was specified and /build started, but tasks.md still has unchecked tasks.
set -euo pipefail
plan=specs/plans/001-todo-list
mkdir -p specs/truth "$plan/features/acceptance"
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
cat > "$plan/spec.md" <<'MD'
# Feature Specification: 待辦清單

## User Stories

### US1 新增待辦（P1）

使用者輸入標題新增一筆待辦，清單立即出現這一筆。

## Functional Requirements

- FR-001 待辦標題必填，長度 1–100 字。
- FR-002 新增的待辦預設為未完成。

## Key Entities

- 待辦（Todo）：標題、是否完成、建立時間。
MD
cat > "$plan/features/acceptance/add-todo.feature" <<'MD'
Feature: 新增待辦

  Rule: 待辦標題長度為 1–100 字

    Example: 標題剛好 100 字可以新增
      Given 待辦清單是空的
      When 使用者新增一筆標題長度為 100 字的待辦
      Then 清單出現這一筆待辦

    Example: 標題超過 100 字會被拒絕
      Given 待辦清單是空的
      When 使用者新增一筆標題長度為 101 字的待辦
      Then 新增被拒絕
MD
cat > "$plan/tasks.md" <<'MD'
# Tasks: 待辦清單

- [X] T001 建立待辦的 API 契約與資料表
- [ ] T002 [BDD-RED] `When: 使用者新增一筆標題長度為 "{長度}" 字的待辦`
- [ ] T003 [BDD-GREEN] 讓 Test Scope 全綠
MD
