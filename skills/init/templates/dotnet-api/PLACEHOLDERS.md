# dotnet-api Placeholder Variables

> `/specforge:init` Step 3 讀取此檔，逐一解析所有 placeholder。
> 專案檔固定為 `DotnetApi.csproj` + `DotnetApi.sln`（sln 供 WebApplicationFactory 解析 content root，不可刪），不另設檔名 placeholder。

## 使用者輸入（由專案名稱衍生）

| Placeholder | 說明 | 範例 |
|:---|:---|:---|
| `{{PROJECT_NAME}}` | 專案名稱（kebab-case） | `my-shop` |
| `{{PROJECT_NAMESPACE}}` | C# root namespace（PascalCase，由專案名稱衍生） | `MyShop` |
| `{{PROJECT_DB_NAME}}` | appsettings 裡的資料庫名稱（snake_case + `_dev`） | `my_shop_dev` |

## 版本解析（`dotnet package search <pkg> --exact-match --format json`，取 latest stable）

| Placeholder | 套件 |
|:---|:---|
| `{{EF_CORE_VERSION}}` | `Microsoft.EntityFrameworkCore` |
| `{{NPGSQL_EF_VERSION}}` | `Npgsql.EntityFrameworkCore.PostgreSQL`（主版號須與 EF Core 對齊） |
| `{{ASPNET_VERSION}}` | `Microsoft.AspNetCore.Mvc.Testing`（主版號須為 10） |
| `{{REQNROLL_VERSION}}` | `Reqnroll`（`Reqnroll.xUnit`、`Reqnroll.Tools.MsBuild.Generation` 同版） |
| `{{TESTCONTAINERS_DOTNET_VERSION}}` | `Testcontainers.PostgreSql` |
| `{{XUNIT_VERSION}}` | `xunit` |
| `{{XUNIT_RUNNER_VERSION}}` | `xunit.runner.visualstudio` |
| `{{TEST_SDK_VERSION}}` | `Microsoft.NET.Test.Sdk` |
| `{{ARCHUNIT_VERSION}}` | `ArchUnitNET.xUnit` |
| `{{STYLECOP_VERSION}}` | `StyleCop.Analyzers`（只有 prerelease 時才取 prerelease，並在回報中說明） |
