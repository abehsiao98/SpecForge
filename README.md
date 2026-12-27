# specforge

Claude-only BDD 框架（Claude Code plugin）。你只需要 `/specify` 與 `/build`，AI 會產出規格、程式碼與測試。

## 安裝

```
claude --plugin-dir C:\SpecForge --permission-mode auto
```

`--permission-mode auto` 是 Claude Code 的自動模式：一般的動作不逐一問你，裝套件和改受保護的檔案還是會問。

## 指令

- `/specforge:init`：初始化專案骨架。`/init` 是 Claude Code 內建的，所以只有這個要加 `specforge:`。
- `/specify`：產出或修訂規格。
- `/build`：依規格產出程式碼與測試。

## 前置需求

要裝 Node.js、pnpm、Docker Desktop（要先啟動）、Git、just，以及各 stack 的 SDK（例如 .NET SDK）。`/specforge:init` 一開始就會一次檢查全部，缺的或版本太舊的都會告訴你怎麼裝。
