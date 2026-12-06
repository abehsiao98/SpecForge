# 後端技術規格：.NET 10

> 本文件是 `apps/backend/dotnet-api` 的技術細節與資料夾結構。
> 此後端與 `apps/backend/node-api` 互斥，同一時間只有一個處於啟動狀態。

---

## 技術棧

| 類別 | 選型 | 版本約束 |
| :--- | :--- | :---: |
| Framework | **.NET 10 (Minimal API)** | 10.x |
| Architecture | **Vertical Slice Architecture** | — |
| ORM | **Entity Framework Core 10**（MSSQL） | 10.x |
| DB（測試環境） | **Testcontainers.MsSql**——**建構子必須帶 image 參數** | 4.x |
| OpenAPI Codegen | **NSwag**——DTO-only（`generateClientClasses: false`）；**跳過 v14.7.0** | 14.x |
| JWT 簽發 | **System.IdentityModel.Tokens.Jwt** | — |
| JWT Validation | **Microsoft.AspNetCore.Authentication.JwtBearer**——header 優先 + cookie fallback | 10.x |
| 密碼雜湊 | **Konscious.Security.Cryptography.Argon2**——Argon2id | 1.x |
| CORS | **ASP.NET Core 內建** | — |
| Linter | **Roslyn Analyzers** | — |
| Architecture Guard | **ArchUnitNET** | 0.x |
| BDD Acceptance | **xUnit + Reqnroll 3.x + WebApplicationFactory**——`Reqnroll.Tools.MsBuild.Generation` 必須安裝 | Reqnroll 3.3+ |
| Formatter | **CSharpier** | — |
| Logging | **Microsoft.Extensions.Logging（ILogger）** | — |

### 版本解析策略

同 node-api：template 用 placeholder，`/init` scaffold 時取最新穩定版填入。NuGet 套件使用精確版號。

---

## 資料夾結構

```text
apps/backend/dotnet-api/
├── .aibdd/
│   └── arguments.yml                    # specsRoot → packages/specs-truth/backend/
├── Features/
│   ├── Auth/
│   │   ├── Register/
│   │   │   └── RegisterEndpoint.cs      # POST /api/v1/auth/register（Minimal API endpoint + handler 合一）
│   │   └── Login/
│   │       └── LoginEndpoint.cs         # POST /api/v1/auth/login（驗密碼 + 簽 JWT + Set-Cookie）
│   └── [FeatureName]/
│       └── [Action]/
│           └── [Action]Endpoint.cs
├── Generated/                           # NSwag 產出 — 禁止手動修改
│   └── Contracts.g.cs
├── Domain/
│   └── Exceptions/                      # 一檔一型別
│       ├── AppException.cs              # abstract 基底例外
│       ├── NotFoundException.cs         # 404
│       ├── ConflictException.cs         # 409
│       ├── UnauthorizedException.cs     # 401
│       └── AppValidationException.cs    # 400 + Errors 欄位
├── Infrastructure/
│   ├── Data/
│   │   ├── AppDbContext.cs              # DbContext（NoTracking 預設 + ApplyConfigurationsFromAssembly；延遲取得 connection string，見下方注意事項）
│   │   ├── Configurations/             # IEntityTypeConfiguration<T>（由 /green 新增，自動註冊）
│   │   ├── Entities/
│   │   │   └── User.cs
│   │   └── Migrations/
│   ├── Auth/
│   │   └── JwtConfig.cs                 # JwtBearer 設定 + OnMessageReceived cookie fallback
│   ├── ErrorHandling/
│   │   └── AppExceptionHandler.cs       # IExceptionHandler：AppException → ProblemDetails
│   └── Routing/
│       ├── IEndpointModule.cs           # 每個 Slice 實作此介面註冊 Minimal API endpoints
│       └── EndpointModuleExtensions.cs  # Assembly 掃描自動發現所有 IEndpointModule——新增 feature 不需改 Program.cs
├── Tests/
│   ├── Hooks/
│   │   ├── ContainerHooks.cs            # [BeforeTestRun]：MsSqlBuilder("image").Build().StartAsync()
│   │   └── ScenarioHooks.cs             # [BeforeScenario]：EnsureCreated + truncate
│   ├── Fixtures/
│   │   └── AppFactory.cs                # WebApplicationFactory：override config + DbContext
│   ├── StepDefinitions/
│   │   └── RegisterSteps.cs
│   └── Features/Specs/
│       └── *.feature                    # link 或 copy（見 csproj 設定）
├── Program.cs                           # 服務註冊 + Middleware + MapEndpointModules()（auto-discovery，不手動掛載）
├── DotnetApi.csproj
├── DotnetApi.sln                        # WebApplicationFactory 需要 solution file 定位 content root
├── nswag.json
├── appsettings.json
└── .editorconfig
```

### Endpoint Auto-Discovery（IEndpointModule）

每個 Slice 的 endpoint 實作 `IEndpointModule` 介面，`Program.cs` 透過 `app.MapEndpointModules()` 一次掃描 assembly 自動發現所有實作——**新增 feature 時只需加檔案，不需修改 Program.cs**。每個 endpoint class 只負責一個 action（一個 HTTP method + 一個 route）。

---

### 重要架構注意事項

#### `Program.cs` 中的 DbContext 註冊

`WebApplicationFactory.ConfigureWebHost` 在 builder 完成**之後**才被呼叫。若 `Program.cs` 在 builder 階段就讀取 connection string 並 throw（如 `?? throw`），測試的 config override 無法生效。

**正確做法**：用 lambda factory 延遲解析 config：

```csharp
builder.Services.AddDbContext<AppDbContext>((sp, options) =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var connectionString = config.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required");
    options.UseSqlServer(connectionString);
});
```

#### WebApplicationFactory content root

`WebApplicationFactory<Program>` 預設從 assembly name 推斷 content root 目錄（e.g., `DotnetApi/`）。若專案結構不符預期，需：
1. 建立 `.sln` 檔案（`dotnet new sln && dotnet sln add DotnetApi.csproj`）
2. 在 `AppFactory` 中 `builder.UseContentRoot(Directory.GetCurrentDirectory())`

#### Feature file 連結

Reqnroll MsBuild Generation 需要 feature file 在專案目錄內（或 linked）。外部路徑的 `<None Include>` 不會觸發 code generation。

**可行方式**：在 csproj 加入 `<SpecFlowFeature Include>` link，或直接在 Tests/ 目錄放 feature file copy：

```xml
<ItemGroup>
  <SpecFlowFeature Include="../../../packages/specs-truth/backend/packages/**/*.feature"
                   Link="Tests/Features/Specs/%(RecursiveDir)%(Filename)%(Extension)" />
</ItemGroup>
```

#### Reqnroll Cucumber Expression 的 `/` 必須 escape

Reqnroll 使用 Cucumber Expression（非 regex），`/` 是 alternative operator。Step definition 中的 URL path 必須 escape：

```csharp
// ❌ Cucumber Expression 解讀 / 為 alternative
[When("POST /api/v1/auth/register，body 為：")]

// ✅ 用 \/ escape
[When(@"POST \/api\/v1\/auth\/register，body 為：")]
```

### `nswag.json` 鐵板模板

```json
{
  "runtime": "Net100",
  "documentGenerator": {
    "fromDocument": {
      "url": "../../../packages/contracts/openapi/service.api.yml",
      "newLineBehavior": "Auto"
    }
  },
  "codeGenerators": {
    "openApiToCSharpClient": {
      "generateClientClasses": false,
      "generateClientInterfaces": false,
      "generateExceptionClasses": false,
      "generateDtoTypes": true,
      "generateDataAnnotations": true,
      "injectHttpClient": false,
      "disposeHttpClient": false,
      "useBaseUrl": false,
      "generateBaseUrlProperty": false,
      "namespace": "DotnetApi.Generated",
      "output": "Generated/Contracts.g.cs"
    }
  }
}
```

### Testcontainers 設定細節

```csharp
// ContainerHooks.cs — [BeforeTestRun]
// 無參建構子已 deprecated，必須傳入 image 參數
_container = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest")
    .Build();

await _container.StartAsync();
ConnectionString = _container.GetConnectionString();
```

**`AppFactory.cs`**：`ConfigureAppConfiguration` 注入 `ConnectionStrings:DefaultConnection`（in-memory collection），確保 Program.cs 的 lambda factory 能讀到 test container 的 connection string。

**`ScenarioHooks.cs`**：`[BeforeScenario]` 透過 factory 取得 `AppDbContext`，執行 `EnsureCreatedAsync()` + `ExecuteSqlRawAsync("DELETE FROM [users]")`。

---

### Slice 隔離規則

- 每個 Slice 資料夾只能引用 `Domain/`、`Infrastructure/` 與 `Generated/`，**嚴禁跨 Slice 直接引用**
- 跨 Slice 通訊優先考慮非同步事件（Phase 2 引入）
- `Generated/` 中的 DTO 屬合約層（唯讀），不屬於任何 Slice
- `ArchUnitNET` 在 CI 驗證這條規則

---

## 資安守護

> 跨 boundary 共用規範見 [security.md](./security.md)；以下為 dotnet-api 特有實作。

### scaffold template 已內建

| 守護項 | 實作位置 | 說明 |
|:---|:---|:---|
| **JWT Issuer/Audience 驗證** | `JwtConfig.cs` | `ValidateIssuer` + `ValidateAudience` = `true`，防止 token confusion attack |
| **JWT ClockSkew 收緊** | `JwtConfig.cs` | 預設 5 分鐘 → 30 秒，縮小過期 token 可利用窗口 |
| **JWT_SECRET fail-fast** | `Program.cs` | 非 development 環境啟動時未設 → `throw InvalidOperationException` |
| **速率限制** | `Program.cs` + `appsettings.json` | `AddRateLimiter()` 定義 `"auth"` policy（per-IP fixed window），設定值來自 `Security:RateLimit:Auth` |
| **安全標頭** | `Program.cs` inline middleware | `X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`、`X-Permitted-Cross-Domain-Policies` |
| **HSTS** | `Program.cs` `UseHsts()` | 僅 `!IsDevelopment()` 時啟用 |
| **Body Size 限制** | `Program.cs` — `ConfigureKestrel` | `MaxRequestBodySize` 預設 1MB，可透過 `Security:BodyLimit:MaxSize` 調整 |
| **CORS 收窄** | `Program.cs` | `WithHeaders("Content-Type", "Authorization")` + `WithMethods(...)` 取代 `AllowAnyHeader/Method` |

### `/green` 產出時必須遵守

- 每個 endpoint 實作 `IEndpointModule`（auto-discovery，**禁止手動修改 Program.cs 掛載路由**）
- Auth endpoint **必須**鍊 `.RequireRateLimiting("auth")`
- `Set-Cookie` 必須符合 security.md §2 Cookie 規範（`HttpOnly`, `Secure`, `SameSite=Lax`）
- JWT 簽發必須寫入 `iss` + `aud` claims（對齊 `appsettings.json` 的 `JWT_ISSUER` / `JWT_AUDIENCE`）

### `appsettings.json` 安全設定

```json
{
  "JWT_SECRET": "dev-only-jwt-secret-not-for-production!!",
  "JWT_ISSUER": "{{PROJECT_NAME}}-api",
  "JWT_AUDIENCE": "{{PROJECT_NAME}}-client",
  "Security": {
    "RateLimit": {
      "Auth": {
        "PermitLimit": 10,
        "WindowSeconds": 60
      }
    }
  }
}
```

---

## 技術風險

| 項目                          | 風險說明與緩解措施                                                                                                                                     |
| :---------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **just + .NET 整合**          | `justfile` 統一編排 JS/TS（`pnpm`）與 .NET（`dotnet CLI`）任務；語言無關的 command runner 無快取失效風險 |
| **Reqnroll feature file 路徑** | Reqnroll MsBuild Generation 只認專案目錄內的 feature file；外部路徑需用 `<SpecFlowFeature Link>` 或 copy 到專案內。`<None Include>` + `CopyToOutputDirectory` **不會**觸發 Reqnroll code generation |
| **Reqnroll Cucumber Expression `/` escape** | `/` 是 alternative operator，URL path 中的 `/` 必須寫成 `\/`；AI 生成 step definition 容易漏 escape |
| **WebApplicationFactory content root** | 需要 `.sln` 檔案或明確 `UseContentRoot()`，否則找不到專案目錄；`dotnet new sln` 是 scaffold 必要步驟 |
| **Program.cs config 不能在 builder 階段 throw** | `WebApplicationFactory.ConfigureWebHost` 在 builder 完成後才介入；config validation 必須延遲到 DI 解析時（lambda factory 模式） |
| **MsSqlBuilder 無參建構子 deprecated** | testcontainers-dotnet 最新版要求帶 image 參數：`new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest")`；無參版本在未來版本將移除 |
| **Microsoft.NET.Test.Sdk entry point conflict** | web project + test SDK 在同一 csproj 時，兩者都有 entry point（`Program.Main` + `AutoGeneratedProgram.Main`），產生 CS7022 warning。建議長期拆為獨立 test project；短期可忽略此 warning |
| **Reqnroll v3.3.0+ PendingStepException** | `throw new NotImplementedException()` 不再標記為 pending，改為直接 fail。AIBDD Red skeleton 應用 `throw new PendingStepException()` |
| **NSwag v14.7.0 nullability regression** | 跳過此版本，鎖定 v14.7.1+ |
| **Testcontainers `.WithReuse(true)` + 雙棧 Schema 污染** | `.WithLabel("reuse-id", "mssql-dotnet")` 區隔 Node/DotNet 容器；CI 移除 reuse 改為每次全新建立 |
