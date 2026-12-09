---
description: 上一輪（001）的 tasks.md 還有未勾的項目時，用 /specify 提出修改，要進入 revise 模式修訂 001，不開 002。
expected_outcome: 一開始宣告 revise、目標是 specs/plans/001-todo-list；沒有建立 specs/plans/002-*。
max_turns: 60
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
---

/specforge:specify 待辦標題的長度上限改成 50 字。
