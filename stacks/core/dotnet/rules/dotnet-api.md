# 後端技術規格：.NET

> 本文件是 `services/core` 的技術細節與資料夾結構。
> 本專案無驗證／授權（no auth）；資料庫為 PostgreSQL。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **.NET (Minimal API)** |
| Architecture | **Vertical Slice Architecture** |
| ORM | **Entity Framework Core 10 + Npgsql**（PostgreSQL） |
| DB（測試環境） | **Testcontainers.PostgreSql**——建構子帶 image 參數 |
| 主鍵 | **UUID v7**——`Guid.CreateVersion7()` |
| OpenAPI Codegen | **NSwag**——DTO-only（`generateClientClasses: false`）；`NSwag.MSBuild` 接進 `dotnet build`（compile 前增量重產） |
| CORS | **ASP.NET Core 內建** |
| Linter | **Roslyn Analyzers** |
| Architecture Guard | **ArchUnitNET** |
| BDD Acceptance | **xUnit + Reqnroll + WebApplicationFactory**——`Reqnroll.Tools.MsBuild.Generation` 必須安裝 |
| Formatter | **`dotnet format`**——SDK 內建，依 `.editorconfig` 排版；不另裝工具 |
| Logging | **Microsoft.Extensions.Logging（ILogger）**——console 每行一個 JSON（`appsettings.json`） |

### 版本

所有 NuGet 版本只寫在 `Directory.Packages.props`（Central Package Management），建專案時已鎖成精確版號；csproj 的 `PackageReference` 不寫版本。已列的套件直接引用；沒列的套件、或要換版本，先問使用者：版本由使用者決定。`dotnet add package` 這類加套件、升套件的指令會跳確認。

---

## 資料夾結構

```text
services/core/
├── Api/                                 # 正式程式（Api.csproj）
│   ├── Features/
│   │   └── [FeatureName]/
│   │       └── [Action]/
│   │           └── [Action]Endpoint.cs  # Minimal API endpoint + handler 合一
│   ├── Generated/                       # NSwag 產出（build 時產生、不進版控）— 禁止手動修改
│   │   └── Contracts.g.cs
│   ├── Domain/
│   │   └── Exceptions/                  # 一檔一型別
│   │       ├── AppException.cs          # abstract 基底例外
│   │       ├── NotFoundException.cs     # 404
│   │       ├── ConflictException.cs     # 409
│   │       └── AppValidationException.cs  # 400 + Errors 欄位
│   ├── Infrastructure/
│   │   ├── Data/
│   │   │   ├── AppDbContext.cs          # 預設 NoTracking；設定類別自動登記；沒有 DbSet（slice 用 db.Set<T>()）
│   │   │   ├── DataConventions.cs       # 和 EF Core 預設不同的慣例：不連帶刪除、列舉存文字、Version 是並行檢查欄位
│   │   │   ├── RowStamps.cs             # 存檔時從 TimeProvider 填 CreatedAt／UpdatedAt、Version 加一
│   │   │   ├── RowWrites.cs             # ExpectVersion（更新帶版本）、ExecuteStampedUpdateAsync（一次更新多筆）
│   │   │   ├── Configurations/          # IEntityTypeConfiguration<T>（由 /build 新增，自動登記）
│   │   │   ├── Entities/
│   │   │   └── Migrations/              # `just migration <名稱>` 產生；手改要使用者同意
│   │   ├── ErrorHandling/
│   │   │   ├── AppExceptionHandler.cs   # IExceptionHandler：每個例外 → ProblemDetails（其他例外 500＋log）
│   │   │   ├── ConflictFields.cs        # ReportsConflictOn：唯一索引對應的請求欄位
│   │   │   ├── ProblemShape.cs          # 每個 ProblemDetails 的 type、detail、traceId 與 errors 的 key
│   │   │   └── ProblemTexts.cs          # 基礎設施錯誤的固定文字
│   │   ├── Settings/
│   │   │   └── AppSettings.cs           # 整份設定：環境變數名、預設值與驗證（不合法就拒絕啟動）
│   │   ├── Time/
│   │   │   └── BusinessTime.cs          # 業務時區與 time.GetBusinessToday()
│   │   ├── Observability/
│   │   │   ├── RequestLog.cs            # 追蹤編號、X-Request-Id、每個請求一行 log
│   │   │   ├── IgnoreIncomingTraceContext.cs  # 不採用請求帶來的 traceparent
│   │   │   └── ReadinessCheck.cs        # /health/ready 的資料庫檢查（結果重用 1 秒）
│   │   └── Routing/
│   │       ├── IEndpointModule.cs       # 每個 Slice 實作此介面：AddServices 註冊 Handler、MapEndpoints 掛 route
│   │       └── EndpointModuleExtensions.cs  # Assembly 掃描自動發現所有 IEndpointModule——新增 feature 不需改 Program.cs
│   ├── Program.cs                       # 共用服務 + Middleware + AddEndpointModules()／MapEndpointModules()（auto-discovery）
│   ├── Api.csproj
│   ├── BannedSymbols.txt                # 禁用的 API（讀系統時間、本機時區、環境變數……），用了 build 就失敗
│   ├── nswag.json
│   ├── appsettings.json
│   ├── appsettings.Development.json     # 開發用連線字串只在這裡
│   └── Properties/launchSettings.json   # `dotnet run` 以 Development 啟動
├── Tests/                               # 測試（Tests.csproj，引用 Api）
│   ├── Architecture/
│   │   ├── SealedTests.cs               # Api 裡不是 abstract 的 class 都要 sealed
│   │   ├── SettingsTests.cs             # Features、Domain 不讀 IConfiguration
│   │   ├── SliceIsolationTests.cs       # ArchUnitNET：Slice 隔離守門
│   │   └── SuppressionTests.cs          # 程式碼不得關掉警告
│   ├── Hooks/
│   │   ├── ContainerHooks.cs            # [BeforeTestRun]：啟動 PostgreSQL container（映像讀 compose.yaml）
│   │   └── ScenarioHooks.cs             # [BeforeScenario]：清空所有資料表（migration 歷史表除外）
│   ├── Fixtures/
│   │   ├── AppFactory.cs                # WebApplicationFactory：固定環境與 CORS_ORIGIN、測試資料庫的連線字串、時鐘換成 FakeTimeProvider
│   │   ├── ClockSteps.cs                # 「現在時間是 "yyyy-MM-dd HH:mm"」
│   │   └── ResponseContext.cs           # 每個 scenario 共用的最後一個回應
│   ├── Smoke/                           # 基線（specs/baseline/core）的步驟：資安、時鐘、資料慣例、時間與版本
│   ├── StepDefinitions/
│   ├── Features/                        # 虛擬路徑：csproj 從 specs/truth/features/core/ Link 進來，磁碟上沒有檔案
│   ├── Baseline/                        # 虛擬路徑：基線 specs/baseline/core/
│   └── Tests.csproj
├── Core.slnx                            # `dotnet test services/core` 跑的就是它列的兩個專案
├── Directory.Packages.props             # 所有 NuGet 版本
└── .editorconfig                        # 兩個專案共用
```

### Endpoint Auto-Discovery（IEndpointModule）

每個 Slice 的 endpoint 實作 `IEndpointModule` 介面：`AddServices` 註冊這個 slice 的 Handler 與依賴，`MapEndpoints` 掛 route；`Program.cs` 透過 `AddEndpointModules()` 與 `MapEndpointModules()` 掃描 assembly 自動發現所有實作——**新增 feature 時只需加檔案，不需修改 Program.cs**（它是受保護的資安骨架）。每個 endpoint class 只負責一個 action（一個 HTTP method + 一個 route）。

---

### 重要架構注意事項（地雷）

以下都已在骨架實作。寫法以 `services/core` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **設定在 `Build()` 之後才讀**（`Program.cs`、`Infrastructure/Settings/AppSettings.cs`）：`WebApplicationFactory.ConfigureWebHost` 在 builder 完成**之後**才被呼叫，在 builder 階段讀的值，測試改不到。所以設定綁到 `AppSettings`，用到的地方從 `IOptions<AppSettings>` 拿（`AddDbContext((sp, options) => …)`、`AddOptions<T>().Configure<IOptions<AppSettings>>(…)`）。值不合法（連線字串沒設、CORS 含 `*`、上限不是正整數……）就在啟動時停下並說明原因（security.md §1）。要加設定：加在 `AppSettings`（受保護，要使用者同意），驗證寫成 DataAnnotations。
- **SDK 版本**：專案根目錄的 `global.json` 把 SDK 限定在 10.0.x（`rollForward: latestFeature`、不用預覽版），`AnalysisLevel` 也固定在 10.0：裝了較新 SDK 的機器，analyzer 規則和其他機器一樣。dotnet 從執行指令的目錄往上找 `global.json`，所以它放在專案根目錄，不放 `services/core`。
- **不設 `applicationUrl`**（`Api/Properties/launchSettings.json`）：設了會蓋掉呼叫端的 `ASPNETCORE_URLS`。讓區網上的實體手機連 dev server 時設 `ASPNETCORE_URLS`（例如 `http://0.0.0.0:5000`）。
- **Feature 連結（Reqnroll）**：`Tests/Tests.csproj` 必須用 `<ReqnrollFeatureFiles>` 連入 `specs/truth/features/core/**/*.feature` 與資安基線 `specs/baseline/core/**/*.feature`（csproj 裡寫成相對於 `services/core/Tests/` 的 `../../../specs/…`）。用 `<SpecFlowFeature>` 會 build 成功但跑出 0 個測試。code-behind 產生在 `obj/`（`ReqnrollUseIntermediateOutputPathForCodeBehind`）：專案目錄外的 feature 只有這樣才支援，`specs/` 裡也不會多出 `.feature.cs`。
- **NSwag 只產 DTO**（`nswag.json`）：來源 `specs/truth/contracts/openapi.yaml`，輸出 `Api/Generated/Contracts.g.cs`（namespace `<RootNamespace>.Generated`）。只開 `generateDtoTypes` 與 `generateDataAnnotations`，不產 client、介面與例外類別。JSON 屬性用 System.Text.Json（`jsonLibrary: SystemTextJson`）：ASP.NET Core 用它序列化，Newtonsoft 的屬性它不看。
- **契約 codegen 接進 build**（`Api/Api.csproj`）：`NSwag.MSBuild`（`PrivateAssets=all`、build-time only）提供 `$(NSwagExe_Net100)`；`NSwagGenerateContracts` target 在 `CoreCompile` 前跑 `nswag run nswag.json`。`Inputs` 是 `nswag.json` 與整個 `specs/truth/contracts/`（含 `components/`），`Outputs` 是 `Generated/Contracts.g.cs`：契約一改，`dotnet build`／`dotnet test` 自動重產 DTO，沒改就略過。`Generated/` 不進版控、禁止手改；新 clone 還沒有這個檔案，csproj 先把它列進編譯，第一次 build 就能用。`just generate` 只重產 TS 端 client（`pnpm -r generate`），.NET DTO 走 build-time、不在 `just generate` 內。
- **測試 DB**：`Tests/Hooks/ContainerHooks.cs` 在 `[BeforeTestRun]` 啟動一個 PostgreSQL container（映像讀專案根目錄的 `compose.yaml`，和 `just dev` 同一版），整個 test run 共用。`Tests/Fixtures/AppFactory.cs` 以 `ConfigureAppConfiguration` 注入 `ConnectionStrings:DefaultConnection`（in-memory collection），讓上面的 lambda 讀到 container 的連線字串。
- **資料庫結構只由 migration 建立**：改了資料模型就跑 `just migration <名稱>`（`dotnet ef`，版本在專案根目錄的 `.config/dotnet-tools.json`），產生 `Api/Infrastructure/Data/Migrations/`，接著列出這次 migration 裡刪改資料或要替舊資料補值的寫法（只列出、不擋）。Development 環境啟動時自動套用（`Program.cs`），測試主機也是 Development。改了模型卻沒產 migration，EF Core 套用時會丟例外，測試全紅。名稱用 PascalCase（`AddItems`）：EF 拿它當類別名稱，`add-items`、`items` 會編譯失敗。產錯了用 `dotnet ef migrations remove --project services/core/Api`；只刪 migration 檔會留下已更新的 `AppDbContextModelSnapshot.cs`，下一個 migration 就少了這次的變更。
- **每個 scenario 前清空資料**：`Tests/Hooks/ScenarioHooks.cs` 在 `[BeforeScenario]` 清空 public schema 的所有資料表（`__EFMigrationsHistory` 除外），`/build` 加表不必補。測試 hooks 豁免 Raw SQL 禁令（security.md G-7）。

#### 聚焦執行（`dotnet test --filter`）

| 範圍 | Filter |
| :--- | :--- |
| 單一模組 | `FullyQualifiedName~.Features.<模組>.` |
| 單一 Feature | `FullyQualifiedName~.<Feature標題>Feature.` |
| 單一 Scenario | `DisplayName~<名稱>` |

---

### Slice 隔離規則

- 每個 Slice 資料夾只能引用 `Domain/`、`Infrastructure/` 與 `Generated/`，**嚴禁跨 Slice 直接引用**
- `Generated/` 中的 DTO 屬合約層（唯讀），不屬於任何 Slice
- `ArchUnitNET`（`Tests/Architecture/SliceIsolationTests.cs`）隨 `dotnet test` 驗證這條規則
- 程式碼不得用 `#pragma warning disable`、`#nullable disable`、`SuppressMessage` 或 `[GeneratedCode]` 關掉警告（`Tests/Architecture/SuppressionTests.cs` 檢查）；規則真的要調整，改 `.editorconfig`（受保護，要使用者同意）

---

## 資安守護

> 共用的資安規範見 security.md；以下是這個 stack 的做法。

### scaffold template 已內建

| 守護項 | 實作位置 | 說明 |
|:---|:---|:---|
| **安全標頭** | `Program.cs` inline middleware（`Response.OnStarting`） | security.md §3 全套＋CSP `default-src 'none'; frame-ancestors 'none'`；在回應開始時才寫入，所以例外轉成的錯誤回應（`UseExceptionHandler` 會先清空 response）也帶齊；`Cache-Control` 沒設時補 `no-store` |
| **HSTS** | `Program.cs` `AddHsts`（365 天、`includeSubDomains`）＋`UseHsts()` | 僅 `!IsDevelopment()`、且只對 HTTPS 請求（排除 localhost）送出；header middleware 保留它，錯誤回應也帶。TLS 在 proxy 終結時要另配 ForwardedHeaders 才看得到 HTTPS（部署議題，骨架刻意不加） |
| **錯誤回應格式** | `Program.cs` `AddProblemDetails`（`ErrorHandling/ProblemShape.cs`）＋`UseStatusCodePages()`＋`AppExceptionHandler` | 所有 4xx/5xx 都是 `application/problem+json`，欄位照 security.md §6：沒有 body 的錯誤（未知路由 404、壞 JSON 400、Content-Type 不符 415、超過上限 413、逾時 504）也補上；`detail` 沒寫時補 `ProblemTexts.cs` 的固定文字；`traceId` 是這個請求的追蹤編號；補契約必填的 `type`（.NET 預設對 413、429 沒有）；413 的 `title` 用 RFC 9110 的 `Content Too Large`（.NET 仍是舊稱）；驗證錯誤 `errors` 的 key 用契約欄位名（camelCase），不是 C# 屬性名（schema 驗證的欄位訊息是框架的英文）。`AppExceptionHandler` 接住每個例外：對照見 csharp.md，其他例外回 500 並寫進 log |
| **追蹤編號與 log** | `Infrastructure/Observability/` | `RequestLog` 把 `Activity` 的 W3C trace id 當成這個請求的編號（`TraceIdentifier`），回應帶 `X-Request-Id`，請求結束時記一行 log（方法、路由樣板、狀態碼、耗時、編號；健康檢查不記）；`IgnoreIncomingTraceContext` 讓請求帶來的 `traceparent` 不被採用。EF Core 自己記失敗 SQL、更新與連線的類別在 `appsettings.json` 關掉，例外由 `AppExceptionHandler` 記（查詢逐筆讀取結果時失敗，EF Core 另記一行） |
| **健康檢查** | `Program.cs`＋`Observability/ReadinessCheck.cs` | `/health` 只看程式活著；`/health/ready` 從連線池拿連線跑 `SELECT 1`、結果重用 1 秒，資料庫連不上或等不到連線回 503 ProblemDetails。兩個都回契約的 `Health`，不限流、不記 log |
| **逾時** | `Program.cs` 的 `AddRequestTimeouts` | 每個請求 30 秒，逾時回 504 ProblemDetails；靠 `CancellationToken` 停下，所以一路傳下去（csharp.md）。掛著 debugger 時不生效。資料庫的逾時與連線池在連線字串，部署時在那裡調：`Timeout`（等連線，預設 15 秒）、`Command Timeout`（每個指令，預設 30 秒）、`Maximum Pool Size`（預設 100） |
| **資料衝突** | `AppExceptionHandler`＋`ErrorHandling/ConflictFields.cs` | 唯一鍵、外鍵衝突（`SaveChanges` 包成 `DbUpdateException`，`ExecuteUpdate`／`ExecuteDelete` 直接丟 `PostgresException`，兩種都認得）與 `DbUpdateConcurrencyException` 回 409（固定文字，不帶表名、索引名稱與資料值），約束名稱進 log；唯一索引以 `ReportsConflictOn` 對應到請求欄位時，`errors` 標出那個欄位 |
| **輸入驗證** | NSwag DTO（由契約生成）＋`AddValidation()` | body 在框架層驗證；path／query 由 binding 轉型並驗證 |
| **Body Size 限制** | `Program.cs` | 預設 1MB（`BODY_LIMIT_BYTES` 可調，不是正整數就拒絕啟動）：宣告的長度超過就在 endpoint 執行前回 413，並帶 `Connection: close`；沒宣告長度的 body 由 Kestrel 的 `MaxRequestBodySize` 在讀取時擋下 |
| **Rate limit** | `Program.cs` 的 `AddRateLimiter` | 洪水保護：整個實例一個固定時間窗（不讀 IP），預設每秒 100（`RATE_LIMIT_PER_SECOND` 可調，不是正整數就拒絕啟動）；`/health` 與 `/health/ready` 不計（`DisableRateLimiting`），CORS preflight 在限流之前就回應；超過回 429 ProblemDetails＋`Retry-After`。per-IP 分流與多實例的共享 store 屬 Tier 2；改 per-IP 前要先取得真實 client IP（security.md §0） |
| **CORS 收窄** | `Program.cs` | `WithOrigins(CORS_ORIGIN)`（空字串或含 `*` 就拒絕啟動，security.md §4）+ `WithHeaders("Content-Type")` + `WithMethods(...)` 取代 `AllowAnyHeader/Method` |

### `/build` 產出時必須遵守

- 每個 endpoint 實作 `IEndpointModule`（auto-discovery，**不為了註冊服務或掛載路由修改 Program.cs**）
- 設定從注入的 `IOptions<AppSettings>` 拿，不讀 `IConfiguration` 或環境變數（build 與架構測試擋）。
- 時間從注入的 `TimeProvider` 拿（`time.GetUtcNow()`）；業務上的「今天」用 `time.GetBusinessToday()`（業務時區的日期，techstack.md）。讀系統時間或本機時區的 API 都被 `BannedSymbols.txt` 禁掉。驗收提到時間時，用「現在時間是 "2026-01-31 09:30"」（業務時區）設定；沒設的 scenario 停在 2000-01-01 00:00 UTC。
- 不用 `FromSqlRaw`／`ExecuteSqlRaw`／`SqlQueryRaw`（G-7，`BannedSymbols.txt` 禁掉）；查詢走 LINQ，或 `FromSql`／`ExecuteSql`／`SqlQuery` 的插值字串（自動參數化）。
- 資料表：entity 放 `Infrastructure/Data/Entities/`，設定類別放 `Configurations/`，`builder.ToTable("…")` 寫 DBML 的表名；欄位名由 snake_case 慣例從屬性名轉換，不另寫。slice 用 `db.Set<T>()`，不改 `AppDbContext`。每個 entity 都有 `DateTimeOffset CreatedAt`、`UpdatedAt`，契約有 PUT 的再加 `int Version`：存檔時由 `RowStamps` 填，slice 不寫。列舉直接用 C# enum，存成文字。
- 更新（PUT）：`.AsTracking()` 讀出來（找不到回 404），改屬性，`db.ExpectVersion(entity, request.Version)`，`SaveChangesAsync`；版本已經不是最新時 `AppExceptionHandler` 回 409。回應用存檔後的 entity（`Version` 已經加一）。有 `Version` 的資料，每次修改都經過 `ExpectVersion`，`Version` 不自己設：app 自己的修改（例如付款後改狀態）帶讀到的 `entity.Version`；沒呼叫就存檔，`RowStamps` 丟錯。只改到子列（DBML 裡隨父層更新、沒有 `version` 的表，例如 `cart_items`）時，一樣對父層呼叫：父層的版本照樣檢查、加一。不用 `db.Update(new …)` 把請求整筆蓋上去：請求沒帶的欄位會被寫成預設值（`CreatedAt` 是預設值時 `RowStamps` 擋下）。
- 一次更新多筆用 `ExecuteStampedUpdateAsync(time, set => set.SetProperty(…), ct)`（`RowWrites`），它會一併更新 `updated_at` 與 `version`；`ExecuteUpdate`／`ExecuteUpdateAsync` 被 `BannedSymbols.txt` 禁掉。
- 外鍵預設不連帶刪除：刪除還被引用的資料回 409。DBML 的關聯寫明連帶刪除時，在設定類別寫 `OnDelete(DeleteBehavior.Cascade)`。
- 唯一性不先查再新增，也不 `catch` 資料庫的例外：衝突由 `AppExceptionHandler` 回 409。要指出欄位時（例如「email 已被使用」），在 entity 的 configuration 寫明索引對應的請求欄位（契約的欄位名）：`builder.HasIndex(u => u.Email).IsUnique().ReportsConflictOn("email");`（`Infrastructure.ErrorHandling`）。
- 新增時引用的資料不存在，外鍵衝突一樣回 409；驗收要求回 404 時，先查它存不存在再新增。
- 若設定 `Set-Cookie`，必須符合 security.md §2 Cookie 規範：

  ```csharp
  context.Response.Cookies.Append("name", value, new CookieOptions
  {
      HttpOnly = true,
      Secure = !app.Environment.IsDevelopment(),
      SameSite = SameSiteMode.Lax,
      Path = "/",
      MaxAge = TimeSpan.FromDays(1),
  });
  ```
