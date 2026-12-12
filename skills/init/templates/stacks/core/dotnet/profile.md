---
end: core
id: dotnet
title: ".NET 10 Minimal API (Reqnroll)"
slot: services/core
bdd_runner: Reqnroll
prereqs: [docker, dotnet>=10]
summary: "C# / .NET 10 Minimal API；編譯期分析器與內建輸入驗證；需安裝 .NET SDK 10"
test_command: dotnet test services/core
---

# core / dotnet

## Run（聚焦）
`dotnet test services/core`（justfile：`just test-core`）→ `Passed: N`（N≥1）`Failed: 0`。

## DB / 容器
`Tests/Hooks/ContainerHooks.cs` 以 Testcontainers 在 `[BeforeTestRun]` 啟動 `postgres:17`，需 Docker 運行；測試以 `WebApplicationFactory`（`Tests/Fixtures/AppFactory.cs`）in-process 打 API。

## DSL → step 綁法
Gherkin 步驟綁在 Reqnroll `[Binding]` 類別（`[Given]/[When]/[Then]` regex），透過注入的 `AppFactory` 發請求並驗 DB 權威狀態。

## Smoke（scenario≥1）
`Tests/Smoke/` 兩份 feature，與 Hono 的 `tests/smoke/` 逐字相同（registry 檢查），步驟在同名的 `…Steps.cs`（共用注入的 `Tests/Fixtures/ResponseContext.cs`），共 6 個 scenario（`dotnet test` 另含 ArchUnit 3 個，`Passed: 9`）：
- `Health.feature`：GET `/health` → 200、body 含 `ok`。
- `SecurityBaseline.feature`：Tier 1（security.md §0）：成功與錯誤回應都帶安全標頭、未知路由回 ProblemDetails、CORS 只給允許的來源。不得為了過測試而修改（security.md G-8）。

`Tests/Fixtures/AppFactory.cs` 以 host configuration 鎖住 `Program.cs` 在 `Build()` 前讀的值（環境 `Development`、`CORS_ORIGIN`），開發者的 `.env` 改不到測試。

## Feature 接線與地雷
`DotnetApi.csproj` 以 `<ReqnrollFeatureFiles Include="../../specs/truth/features/core/**/*.feature" />` 連入 truth features（路徑相對於 init 後的 `services/core/`）。必須用 `ReqnrollFeatureFiles`：`SpecFlowFeature` 會被靜默忽略（可 build 但 0 tests）。專案內 `Tests/Smoke/*.feature` 由預設 globbing 帶入。`DotnetApi.sln` 不可刪：WebApplicationFactory 解析 content root 時往上找 `*.sln`，找不到就丟例外；實際 content root 由 `Tests/Fixtures/AppFactory.cs` 指向測試輸出目錄。

## 版本 placeholder
見 `skeleton/PLACEHOLDERS.md`。

## Install

```
dotnet restore services/core
```

## Verify

```
dotnet test services/core
```

通過條件：輸出含 `Passed: N`（N≥1）與 `Failed: 0`。

## techstack 片段

### 三個基礎問題

- BDD：核心 `core`：**Reqnroll**（xUnit + WebApplicationFactory）
- 端：**`core`**（`services/core`）
- 驗收 feature：`specs/truth/features/core/` 由後端 Reqnroll 執行

### 後端（`services/core`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | 依功能切片，切片只依賴共用層與 codegen 產物 |
| 執行環境 | `.NET 10` Minimal API | 後端執行環境與路由（`IEndpointModule` 自動註冊） |
| Request 驗證 | `NSwag` DTO（由契約生成）+ `AddValidation()` | API 邊界的格式與必填驗證 |
| 錯誤格式 | ProblemDetails（RFC 9457） | `AppExceptionHandler` 將領域例外轉成標準錯誤回應 |
| 日誌 | `ILogger` | 結構化日誌 |

### 資料

| 主鍵產生 | `Guid.CreateVersion7()` | UUID v7，應用層產生 |
| ORM | `EF Core 10` + `Npgsql` | 資料存取與 entity configuration |

### 測試與驗證

| 後端 BDD techstack | `Reqnroll` + `xUnit` + `WebApplicationFactory` + `Testcontainers.PostgreSql` | 後端 E2E：跑 `specs/truth/features/core/` Gherkin，in-process 打 API 並驗 DB 權威狀態 |
| 架構守門（後端） | `ArchUnitNET` | VSA 切片隔離 |
| Lint / Format（後端） | Roslyn analyzers + `dotnet format`（SDK 內建） | 程式碼規則與排版 |

### 共用與工具鏈

| 契約 codegen（後端） | `NSwag` | 由 `specs/truth/contracts/openapi.yaml` 生成 .NET DTO |
