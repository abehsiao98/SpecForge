# specforge

Claude-only BDD 框架（Claude Code plugin）。用 `/new-project` 建好專案之後，只需要 `/discuss-requirements` 與 `/build-product`：你談想法和審查，AI 產出規格、程式碼與測試。

## 安裝

```
claude --plugin-dir C:\SpecForge --permission-mode auto
```

`--permission-mode auto` 是 Claude Code 的自動模式：一般的動作不逐一問你，裝套件和改受保護的檔案還是會問。

## 指令

- `/new-project`：建立產品專案，一個專案跑一次。
- `/discuss-requirements`：產出或修訂規格。
- `/build-product`：依規格產出程式碼與測試。

## 前置需求

要裝 Node.js、pnpm、Docker Desktop（要先啟動）、Git、just，以及各 stack 的 SDK（例如 .NET SDK）。`/new-project` 一開始就會一次檢查全部，缺的或版本太舊的都會告訴你怎麼裝。
