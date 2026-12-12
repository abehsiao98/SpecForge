# specforge

Claude-only BDD 框架（Claude Code plugin）。你只需要 `/specify` 與 `/build`，AI 會產出規格、程式碼與測試。

## 安裝

```
claude --plugin-dir D:\SpecForge
```

## 指令

- `/specforge:init`：初始化專案骨架。
- `/specify`：產出或修訂規格。
- `/build`：依規格產出程式碼與測試。

## 前置需求

`/specforge:init` 一開始會檢查，缺什麼會告訴你怎麼裝。

- Node 26
- pnpm 11 以上
- Docker Desktop
- Git
- just
- .NET 10 SDK（core 選 .NET 時才需要）
