# 後端技術規格：.NET 10

> 本文件是 `apps/backend/dotnet-api` 的技術細節與資料夾結構。
> 本專案無驗證／授權（no auth）；資料庫為 PostgreSQL。
> 語法以 Context7 查到的最新文件為準。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **.NET 10 (Minimal API)** |
| Architecture | **Vertical Slice Architecture** |
| ORM | **Entity Framework Core 10 + Npgsql**（PostgreSQL） |
| DB（測試環境） | **Testcontainers.PostgreSql**——建構子帶 image 參數 |
| 主鍵 | **UUID v7**——`Guid.CreateVersion7()` |
| OpenAPI Codegen | **NSwag**——DTO-only（`generateClientClasses: false`） |
| CORS | **ASP.NET Core 內建** |
| Linter | **Roslyn Analyzers** |
| Architecture Guard | **ArchUnitNET** |
| BDD Acceptance | **xUnit + Reqnroll + WebApplicationFactory**——`Reqnroll.Tools.MsBuild.Generation` 必須安裝 |
| Formatter | **CSharpier** |
| Logging | **Microsoft.Extensions.Logging（ILogger）** |

### 版本解析策略

template 用 placeholder，`/init` scaffold 時取最新穩定版填入。NuGet 套件使用精確版號。

---

## 資料夾結構

```text
apps/backend/dotnet-api/
├── Features/
│   └── [FeatureName]/
│       └── [Action]/
│           └── [Action]Endpoint.cs      # Minimal API endpoint + handler 合一
├── Generated/                           # NSwag 產出 — 禁止手動修改
│   └── Contracts.g.cs
├── Domain/
│   └── Exceptions/                      # 一檔一型別
│       ├── AppException.cs              # abstract 基底例外
│       ├── NotFoundException.cs         # 404
│       ├── ConflictException.cs         # 409
│       └── AppValidationException.cs    # 400 + Errors 欄位
├── Infrastructure/
│   ├── Data/
│   │   ├── AppDbContext.cs              # NoTracking 預設 + ApplyConfigurationsFromAssembly；延遲取得 connection string
│   │   ├── Configurations/              # IEntityTypeConfiguration<T>（由 /build 新增，自動註冊）
│   │   ├── Entities/
│   │   └── Migrations/
│   ├── ErrorHandling/
│   │   └── AppExceptionHandler.cs       # IExceptionHandler：AppException → ProblemDetails
│   └── Routing/
│       ├── IEndpointModule.cs           # 每個 Slice 實作此介面註冊 Minimal API endpoints
│       └── EndpointModuleExtensions.cs  # Assembly 掃描自動發現所有 IEndpointModule——新增 feature 不需改 Program.cs
├── Tests/
│   ├── Hooks/
│   │   ├── ContainerHooks.cs            # [BeforeTestRun]：PostgreSqlBuilder(image).Build().StartAsync()
│   │   └── ScenarioHooks.cs             # [BeforeScenario]：EnsureCreated + 清空資料表
│   ├── Fixtures/
│   │   └── AppFactory.cs                # WebApplicationFactory：override config + DbContext
│   ├── StepDefinitions/
│   └── Features/Specs/
│       └── *.feature                    # link 或 copy（見 csproj 設定）
├── Program.cs                           # 服務註冊 + Middleware + MapEndpointModules()（auto-discovery，不手動掛載）
├── DotnetApi.csproj
├── DotnetApi.sln
├── nswag.json
├── appsettings.json
└── .editorconfig
```

### Endpoint Auto-Discovery（IEndpointModule）

每個 Slice 的 endpoint 實作 `IEndpointModule` 介面，`Program.cs` 透過 `app.MapEndpointModules()` 一次掃描 assembly 自動發現所有實作——**新增 feature 時只需加檔案，不需修改 Program.cs**。每個 endpoint class 只負責一個 action（一個 HTTP method + 一個 route）。

---

### 重要架構注意事項

#### `Program.cs` 中的 DbContext 註冊

`WebApplicationFactory.ConfigureWebHost` 在 builder 完成**之後**才被呼叫。`Program.cs` 不可在 builder 階段就讀取 connection string 並 throw，否則測試的 config override 無法生效。用 lambda factory 延遲解析：

```csharp
builder.Services.AddDbContext<AppDbContext>((sp, options) =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var connectionString = config.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required");
    options.UseNpgsql(connectionString);
});
```

#### Feature file 連結（Reqnroll）

Reqnroll 必須用 `<ReqnrollFeatureFiles>` 引入 feature file：

```xml
<ItemGroup>
  <ReqnrollFeatureFiles Include="../../specs/truth/features/backend/**/*.feature"
                        Link="Tests/Features/%(RecursiveDir)%(Filename)%(Extension)" />
</ItemGroup>
```

#### 聚焦執行（`dotnet test --filter`）

| 範圍 | Filter |
| :--- | :--- |
| 單一模組 | `FullyQualifiedName~.Features.<模組>.` |
| 單一 Feature | `FullyQualifiedName~.<Feature標題>Feature.` |
| 單一 Scenario | `DisplayName~<名稱>` |

### `nswag.json` 鐵板模板

```json
{
  "runtime": "Net100",
  "documentGenerator": {
    "fromDocument": {
      "url": "../../specs/truth/contracts/openapi.yaml",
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
_container = new PostgreSqlBuilder("postgres:17")
    .Build();

await _container.StartAsync();
ConnectionString = _container.GetConnectionString();
```

**`AppFactory.cs`**：`ConfigureAppConfiguration` 注入 `ConnectionStrings:DefaultConnection`（in-memory collection），確保 Program.cs 的 lambda factory 能讀到 test container 的 connection string。

**`ScenarioHooks.cs`**：`[BeforeScenario]` 透過 factory 取得 `AppDbContext`，執行 `EnsureCreatedAsync()`，並清空各資料表（PostgreSQL 用 `TRUNCATE ... RESTART IDENTITY CASCADE`；PascalCase 的資料表名稱必須加雙引號，例如 `TRUNCATE "TableName" RESTART IDENTITY CASCADE`；測試 hooks 豁免 Raw SQL 禁令）。

---

### Slice 隔離規則

- 每個 Slice 資料夾只能引用 `Domain/`、`Infrastructure/` 與 `Generated/`，**嚴禁跨 Slice 直接引用**
- `Generated/` 中的 DTO 屬合約層（唯讀），不屬於任何 Slice
- `ArchUnitNET` 在 CI 驗證這條規則

---

## 資安守護

> 跨 boundary 共用規範見 [security.md](./security.md)；以下為 dotnet-api 特有實作。

### scaffold template 已內建

| 守護項 | 實作位置 | 說明 |
|:---|:---|:---|
| **安全標頭** | `Program.cs` inline middleware | `X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`、`X-Permitted-Cross-Domain-Policies` |
| **HSTS** | `Program.cs` `UseHsts()` | 僅 `!IsDevelopment()` 時啟用 |
| **Body Size 限制** | `Program.cs` — `ConfigureKestrel` | `MaxRequestBodySize` 預設 1MB，可透過 `Security:BodyLimit:MaxSize` 調整 |
| **CORS 收窄** | `Program.cs` | `WithHeaders("Content-Type")` + `WithMethods(...)` 取代 `AllowAnyHeader/Method` |

### `/build` 產出時必須遵守

- 每個 endpoint 實作 `IEndpointModule`（auto-discovery，**禁止手動修改 Program.cs 掛載路由**）
- 若設定 `Set-Cookie`，必須符合 security.md §2 Cookie 規範
