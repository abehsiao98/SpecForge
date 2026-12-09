---
end: core
id: dotnet
title: ".NET 10 Minimal API (Reqnroll)"
slot: services/core
bdd_runner: Reqnroll
prereqs: [docker, dotnet>=10]
---

# core / dotnet

## Run（聚焦）
`dotnet test services/core`（justfile：`just test-core`）→ `Passed: N`（N≥1）`Failed: 0`。

## DB / 容器
`Tests/Hooks/ContainerHooks.cs` 以 Testcontainers 在 `[BeforeTestRun]` 啟動 `postgres:17`，需 Docker 運行；測試以 `WebApplicationFactory`（`Tests/Fixtures/AppFactory.cs`）in-process 打 API。

## DSL → step 綁法
Gherkin 步驟綁在 Reqnroll `[Binding]` 類別（`[Given]/[When]/[Then]` regex），透過注入的 `AppFactory` 發請求並驗 DB 權威狀態。

## Smoke（scenario≥1）
`Tests/Smoke/Health.feature`（GET `/health` → 200、body 含 `ok`），步驟在 `Tests/Smoke/HealthSteps.cs`。

## Feature 接線與地雷
`DotnetApi.csproj` 以 `<ReqnrollFeatureFiles Include="../../specs/truth/features/core/**/*.feature" />` 連入 truth features（路徑相對於 init 後的 `services/core/`）。必須用 `ReqnrollFeatureFiles`：`SpecFlowFeature` 會被靜默忽略（可 build 但 0 tests）。專案內 `Tests/Smoke/*.feature` 由預設 globbing 帶入。`DotnetApi.sln` 不可刪：WebApplicationFactory 解析 content root 時往上找 `*.sln`，找不到就丟例外；實際 content root 由 `Tests/Fixtures/AppFactory.cs` 指向測試輸出目錄。

## 版本 placeholder
見 `skeleton/PLACEHOLDERS.md`。

## techstack 片段
- 後端：`.NET 10` Minimal API、Vertical Slice、NSwag DTO、ProblemDetails、`EF Core 10` + `Npgsql`、`PostgreSQL 17`、UUID v7
- 測試：`Reqnroll` + `xUnit` + `WebApplicationFactory` + `Testcontainers.PostgreSql`；守門 `ArchUnitNET`；Lint `Roslyn`；排版 `dotnet format`（SDK 內建）
