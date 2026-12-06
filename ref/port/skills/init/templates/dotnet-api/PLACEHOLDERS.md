# dotnet-api Placeholder Variables

> `/init` Step 4.4 讀取此檔，逐一解析所有 placeholder。

## 使用者輸入

| Placeholder | 說明 | 範例 |
|:---|:---|:---|
| `{{PROJECT_NAME}}` | 專案名稱（kebab-case），跨 boundary 共用——JWT issuer/audience 由此衍生 | `ica` |
| `{{PROJECT_NAMESPACE}}` | C# root namespace | `DotnetApi` |
| `{{PROJECT_CSPROJ_NAME}}` | .csproj 檔名（不含 .csproj） | `DotnetApi` |
| `{{PROJECT_DB_NAME}}` | appsettings 裡的資料庫名稱 | `ica_dev` |

## 版本解析（NuGet search 或 `dotnet package search`）

| Placeholder | 套件 |
|:---|:---|
| `{{EF_CORE_VERSION}}` | `Microsoft.EntityFrameworkCore.SqlServer` latest stable |
| `{{ASPNET_VERSION}}` | `Microsoft.AspNetCore.Authentication.JwtBearer` latest stable（通常與 EF Core 同版） |
| `{{REQNROLL_VERSION}}` | `Reqnroll` latest stable |
| `{{TESTCONTAINERS_DOTNET_VERSION}}` | `Testcontainers.MsSql` latest stable |
| `{{XUNIT_VERSION}}` | `xunit` latest stable |
| `{{XUNIT_RUNNER_VERSION}}` | `xunit.runner.visualstudio` latest stable |
| `{{TEST_SDK_VERSION}}` | `Microsoft.NET.Test.Sdk` latest stable |
| `{{ARGON2_DOTNET_VERSION}}` | `Konscious.Security.Cryptography.Argon2` latest stable |
| `{{ARCHUNIT_VERSION}}` | `ArchUnitNET.xUnit` latest stable |
| `{{STYLECOP_VERSION}}` | `StyleCop.Analyzers` latest stable |
