# specforge

Claude-only BDD 框架（Claude Code plugin）。你只需要 `/specify` 與 `/build`，AI 會產出規格、程式碼與測試。

## 安裝

```
claude --plugin-dir C:\SpecForge
```

## 指令

- `/specforge:init`：初始化專案骨架。
- `/specify`：產出或修訂規格。
- `/build`：依規格產出程式碼與測試。

## 前置需求

`/specforge:init` 一開始就會一次檢查下面全部的工具，缺什麼會告訴你怎麼裝。

- Node.js 26 以上
- pnpm 11 以上
- Docker Desktop（要先啟動）
- Git
- just 1.42 以上
- .NET 10 SDK
