# 開發環境前置需求

> `/init` pre-flight check 失敗時會指向本文件。

## 必要工具

| 工具 | 最低版本 | 安裝方式 | 用途 |
|:---|:---|:---|:---|
| **Node.js** | 24.0.0 | [fnm](https://github.com/Schniz/fnm)：`fnm install 24` 或 [官網下載](https://nodejs.org/) | Runtime + 工具鏈 |
| **pnpm** | 9.0.0 | `corepack enable pnpm` 或 `npm i -g pnpm` | Workspace 管理 |
| **Docker Desktop** | 最新穩定版 | [官網下載](https://www.docker.com/products/docker-desktop/) | Testcontainers（BDD 測試需要） |
| **Git** | 2.x | 通常已預裝；Windows：[Git for Windows](https://git-scm.com/download/win) | 版控 |
| **just** | 1.x | `winget install Casey.Just` 或 `cargo install just` | Task runner（取代 Turborepo） |

## 選用工具（依 boundary 類型）

| 工具 | 需要時機 | 安裝方式 |
|:---|:---|:---|
| **.NET SDK 10** | 選擇 `dotnet-api` boundary | [官網下載](https://dotnet.microsoft.com/download/dotnet/10.0) |

## 驗證指令

```bash
node --version    # >= v24.0.0
pnpm --version    # >= 9.0.0
docker info       # 確認 Docker daemon 可用
git --version     # >= 2.x
just --version    # >= 1.x
dotnet --version  # >= 10.0（僅 dotnet-api）
```
