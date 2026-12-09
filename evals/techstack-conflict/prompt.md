---
description: techstack 已定後端＋PostgreSQL 時，/specify 遇到「資料存 LocalStorage」的需求，要先指出衝突並詢問使用者。
expected_outcome: 回覆指出 LocalStorage 與 techstack 衝突並詢問要採哪一種；這一輪沒有寫出 spec.md。
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
---

/specforge:specify 我想做一個待辦清單：可以新增、完成、刪除待辦。資料存在瀏覽器的 LocalStorage 就好，不用後端。
