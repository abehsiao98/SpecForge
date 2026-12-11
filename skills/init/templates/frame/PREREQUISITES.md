# 開發環境前置需求

> `/specforge:init` pre-flight check 失敗時會指向本文件。

## 必要工具

| 工具 | 最低版本 | 安裝方式 | 用途 |
|:---|:---|:---|:---|
| **Node.js** | 26.0.0 | [fnm](https://github.com/Schniz/fnm)：`fnm install 26` 或 [官網下載](https://nodejs.org/) | TS 工具鏈；Node 系 stack 的執行環境 |
| **pnpm** | 9.0.0 | `npm i -g pnpm`（Node 25 起不再內建 corepack） | Workspace 管理 |
| **.NET SDK** | 10.0 | [官網下載](https://dotnet.microsoft.com/download/dotnet/10.0) | `services/core` 後端 |
| **Docker** | 最新穩定版 | [官網下載](https://www.docker.com/products/docker-desktop/) | Testcontainers（後端 BDD 啟動 PostgreSQL） |
| **Git** | 2.x | 通常已預裝；Windows：[Git for Windows](https://git-scm.com/download/win) | 版控 |

## 選用工具

| 工具 | 安裝方式 | 用途 |
|:---|:---|:---|
| **just** | `winget install Casey.Just` 或 `cargo install just` | `justfile` 的指令捷徑；不裝也能直接用 `pnpm` / `dotnet` 指令 |

## 驗證指令

```bash
docker ps         # Docker daemon 可用
dotnet --version  # >= 10.0
node --version    # >= v26.0.0
pnpm --version    # >= 9.0.0
```
