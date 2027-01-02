# 後端技術規格：.NET

> 本文件是 `services/core` 的技術細節與資料夾結構。
> 還沒有登入，只預留驗 token；資料庫為 PostgreSQL。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **.NET (Minimal API)** |
| Architecture | **Vertical Slice Architecture** |
| ORM | **Entity Framework Core 11 + Npgsql**（PostgreSQL） |
| DB（測試環境） | 專案自己的 `db-test`（`compose.yaml`），每次測試都重建 |
| 主鍵 | **UUID v7**——`Guid.CreateVersion7()` |
| OpenAPI Codegen | **NSwag**——DTO-only（`generateClientClasses: false`）；`NSwag.MSBuild` 接進 `dotnet build`（compile 前增量重產） |
| CORS | **ASP.NET Core 內建** |
| Linter | **Roslyn Analyzers + SonarAnalyzer.CSharp** |
| Architecture Guard | **ArchUnitNET** |
| 功能的測試 | 通用測試碼（`just accept core`），從 API 測；不在這裡寫測試 |
| 基線測試 | **xUnit + Reqnroll + WebApplicationFactory**，只跑 `specs/baseline/core/` |
| Formatter | **`dotnet format`**——SDK 內建的自動整理工具，標準和 build 一樣（`.editorconfig`）。build 因為排版或寫法報錯時，跑 `dotnet format services/core` 自動改好，改不了的再手動改 |
| Logging | **Microsoft.Extensions.Logging（ILogger）**——console 每行一個 JSON（`appsettings.json`） |

### 版本

所有 NuGet 版本只寫在 `Directory.Packages.props`（Central Package Management），建專案時已鎖成精確版號；csproj 的 `PackageReference` 不寫版本。已列的套件直接引用；沒列的套件、或要換版本，先問使用者：版本由使用者決定。`dotnet add package` 這類加套件、升套件的指令會跳確認。

---

## 程式碼約束

寫法、禁用的 API 和相依的方向由 build 與架構測試管，紅了照訊息改。警告不能在程式裡關；規則真的要調整，改 `.editorconfig`（受保護，要使用者同意）。

- ASP.NET Core 不需要 `ConfigureAwait(false)`。
- `Api/Generated/Contracts.g.cs`（NSwag 產出）禁止手改。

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
│   │       ├── ForbiddenException.cs    # 403
│   │       └── AppValidationException.cs  # 400 + Errors 欄位
│   ├── Infrastructure/
│   │   ├── Data/
│   │   │   ├── AppDbContext.cs          # 預設 NoTracking；設定類別自動登記；沒有 DbSet（slice 用 db.Set<T>()）
│   │   │   ├── DataConventions.cs       # 和 EF Core 預設不同的慣例：不連帶刪除、Version 是並行檢查欄位
│   │   │   ├── ContractStorage.cs       # 列舉存契約的字串，JSON 欄位裡的名稱照契約
│   │   │   ├── RowStamps.cs             # 存檔時從 TimeProvider 填 CreatedAt／UpdatedAt、Version 加一
│   │   │   ├── RowWrites.cs             # ExpectVersion（更新帶版本）、UpdateWhereAsync、DeleteWhereAsync（照條件一次更新、刪除多筆）
│   │   │   ├── Paging.cs                # 列表的 limit／offset（契約的共用參數，ContractRequests 已檢查、補預設值）；ReadAsync 排序最後加 id，回 items 與 total
│   │   │   ├── Configurations/          # IEntityTypeConfiguration<T>（由 /build-product 新增，自動登記）
│   │   │   ├── Entities/
│   │   │   └── Migrations/              # `just migration <名稱>` 產生；手改要使用者同意
│   │   ├── ErrorHandling/
│   │   │   ├── AppExceptionHandler.cs   # IExceptionHandler：每個例外 → ProblemDetails（其他例外 500＋log）
│   │   │   ├── ConflictFields.cs        # ReportsConflictOn：唯一索引對應的請求欄位
│   │   │   ├── ProblemShape.cs          # 每個 ProblemDetails 的 type、detail 與 traceId
│   │   │   └── ProblemTexts.cs          # 基礎設施錯誤的固定文字
│   │   ├── Http/                        # 請求與回應照契約
│   │   │   ├── ContractJson.cs          # body 的 JSON：列舉只收契約的字串、時間只收 Z、選填沒值不送；Options 給測試收送用
│   │   │   ├── ContractEnums.cs         # 列舉與契約字串（NSwag 的 [EnumMember]）的對照
│   │   │   ├── BodyLimit.cs             # 送來的資料太大：收完剩下的才回 413
│   │   │   ├── ContractTime.cs          # 時間只收 Z 結尾的 UTC，送出到微秒
│   │   │   ├── Login.cs                 # MapWithLogin：契約沒寫 security: [] 的 endpoint 都要 token
│   │   │   ├── Contract.cs              # build 時打包、嵌進組件的契約：一個操作的 path／query 參數與 body
│   │   │   ├── ContractSchema.cs        # 一個值照契約檢查，讀成程式要的樣子（單行文字去掉前後空白），錯誤用契約 x-messages 的提示
│   │   │   └── ContractRequests.cs      # 每個請求的 path、query、body 都先經 ContractSchema，補預設值，再交給 minimal API 的 binding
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
│   ├── BannedSymbols.txt                # 禁用的 API（讀系統時間、本機時區、環境變數、Results……），用了 build 就失敗
│   ├── nswag.json
│   ├── appsettings.json
│   ├── appsettings.Development.json     # 開發用連線字串只在這裡
│   └── Properties/launchSettings.json   # `dotnet run` 以 Development 啟動
├── ArchitectureTests/                   # 架構測試（ArchitectureTests.csproj，引用 Api 和 Tests），不用 Docker
│   ├── BusinessCode.cs                  # 哪些是業務程式：Features、Domain，和 Infrastructure 裡不是模板的檔案
│   ├── BusinessCodeTests.cs             # 業務程式不丟會變成 500 的例外；不用 dynamic、`!`；不讀整張表再篩；該 private 的沒有公開
│   ├── EndpointContractTests.cs         # endpoint 的 body、成功回應與參數都是契約為它寫的
│   ├── SealedTests.cs                   # Api 裡不是 abstract 的 class 都要 sealed
│   ├── SettingsTests.cs                 # 業務程式不讀 IConfiguration
│   ├── SliceIsolationTests.cs           # Slice 隔離、Domain 不用框架、程式只放在上面的資料夾
│   ├── SuppressionTests.cs              # 程式碼不得關掉警告
│   └── ArchitectureTests.csproj
├── Tests/                               # 基線測試（Tests.csproj，引用 Api），要 Docker；都受保護
│   ├── Hooks/
│   │   ├── ContainerHooks.cs            # [BeforeTestRun]：重建並啟動 db-test，跑完關掉
│   │   └── ScenarioHooks.cs             # [BeforeScenario]：清空所有資料表（migration 歷史表除外）
│   ├── Fixtures/
│   │   ├── AppFactory.cs                # WebApplicationFactory：固定環境與 CORS_ORIGIN、測試資料庫的連線字串、時鐘換成 FakeTimeProvider
│   │   ├── ClockSteps.cs                # 「現在時間是 "yyyy-MM-dd HH:mm"」
│   │   └── ResponseContext.cs           # 每個 scenario 共用的最後一個回應
│   ├── Smoke/                           # 基線（specs/baseline/core）的步驟：資安、時鐘、資料慣例、時間與版本
│   ├── Baseline/                        # 虛擬路徑：基線 specs/baseline/core/
│   └── Tests.csproj
├── Core.slnx                            # `just test-core` 跑的就是它列的測試專案
├── Directory.Packages.props             # 所有 NuGet 版本
└── .editorconfig                        # 這個 stack 的分析器設定（C# 共通的在專案根目錄那份）
```

### Endpoint Auto-Discovery（IEndpointModule）

每個 Slice 的 endpoint 實作 `IEndpointModule` 介面：`AddServices` 註冊這個 slice 的 Handler 與依賴，`MapEndpoints` 掛 route；`Program.cs` 透過 `AddEndpointModules()` 與 `MapEndpointModules()` 掃描 assembly 自動發現所有實作——**新增 feature 時只需加檔案，不需修改 Program.cs**（它是受保護的資安骨架）。每個 endpoint class 只負責一個 action（一個 HTTP method + 一個 route）。

```csharp
internal sealed class CreateItemEndpoint : IEndpointModule
{
    public void AddServices(IServiceCollection services) =>
        services.AddScoped<CreateItemHandler>();

    public void MapEndpoints(IEndpointRouteBuilder app) =>
        app.MapPost("/items", Handle);

    private static async Task<Created<Item>> Handle(
        ItemInput request, CreateItemHandler handler, CancellationToken ct)
    {
        var item = await handler.HandleAsync(request, ct);
        return TypedResults.Created($"/items/{item.Id}", item);
    }
}
```

`ItemInput`、`Item` 是 NSwag 從契約產生的型別（`Generated/`），route 寫契約的路徑；Handler 直接收、直接回契約型別，不另寫一組欄位相同的 Command 和 Result。回傳型別寫出來，回應只用契約型別。

職責怎麼分：

- **Endpoint** 只讀輸入、呼叫、回應。
- **Handler** 讀寫資料庫、排順序。只讀寫一筆、沒有規則要判斷的，不用 Handler，直接寫在 endpoint。
- **業務規則**（要判斷或計算的）寫成不碰資料庫的程式：關於一筆資料自己的，寫成 entity 的方法；其他的寫成純函式，只有這個 Slice 用就放 Slice 的資料夾，兩個以上用才放 `Domain/`。

---

### 重要架構注意事項（地雷）

以下都已在骨架實作。寫法以 `services/core` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **設定在 `Build()` 之後才讀**（`Program.cs`、`Infrastructure/Settings/AppSettings.cs`）：`WebApplicationFactory.ConfigureWebHost` 在 builder 完成**之後**才被呼叫，在 builder 階段讀的值，測試改不到。所以設定綁到 `AppSettings`，用到的地方從 `IOptions<AppSettings>` 拿（`AddDbContext((sp, options) => …)`、`AddOptions<T>().Configure<IOptions<AppSettings>>(…)`）。值不合法（連線字串沒設、CORS 含 `*`、上限不是正整數……）就在啟動時停下並說明原因（security.md §1）。要加設定：加在 `AppSettings`（受保護，要使用者同意），驗證寫成 DataAnnotations。
- **SDK 版本**：專案根目錄的 `global.json` 把 SDK 限定在 11.0.x（`rollForward: latestFeature`、不用預覽版），`AnalysisLevel` 也固定在 11.0：裝了較新 SDK 的機器，analyzer 規則和其他機器一樣。dotnet 從執行指令的目錄往上找 `global.json`，所以它放在專案根目錄，不放 `services/core`。
- **不設 `applicationUrl`**（`Api/Properties/launchSettings.json`）：設了會蓋掉呼叫端的 `ASPNETCORE_URLS`。讓區網上的實體手機連 dev server 時設 `ASPNETCORE_URLS`（例如 `http://0.0.0.0:5000`）。
- **基線的 feature（Reqnroll）**：`Tests/Tests.csproj` 用 `<ReqnrollFeatureFiles>` 連入 `specs/baseline/core/**/*.feature`。用 `<SpecFlowFeature>` 會 build 成功但跑出 0 個測試。code-behind 產生在 `obj/`（`ReqnrollUseIntermediateOutputPathForCodeBehind`）：專案目錄外的 feature 只有這樣才支援，`specs/` 裡也不會多出 `.feature.cs`。
- **`AcceptanceHost/`**：通用測試碼用它啟動 core、換資料庫和設定時間。受保護。
- **`MutationTests/`**：`just mutate` 用它改壞 core 的程式。不在 `Core.slnx` 裡，受保護。
- **NSwag 只產 DTO**（`nswag.json`）：來源是 `specs/truth/contracts/`（先打包成一個檔：`obj/contract.json`，也嵌進組件給 `Contract.cs` 讀），輸出 `Api/Generated/Contracts.g.cs`（namespace `<RootNamespace>.Generated`）。只開 `generateDtoTypes`，不產 client、介面與例外類別。JSON 屬性用 System.Text.Json（`jsonLibrary: SystemTextJson`）：ASP.NET Core 用它序列化，Newtonsoft 的屬性它不看。必填欄位是 `required`（`useRequiredKeyword`：沒送就是 400，回應也要填齊），選填與 `nullable` 的型別帶 `?`，`format: date` 是 `DateOnly`。
- **契約 codegen 接進 build**（`Api/Api.csproj`）：`NSwag.MSBuild`（`PrivateAssets=all`、build-time only）提供 `$(NSwagExe_Net110)`；`NSwagGenerateContracts` target 在 `CoreCompile` 前打包契約、跑 `nswag run nswag.json`。`Inputs` 是 `nswag.json` 與整個 `specs/truth/contracts/`（含 `components/`），`Outputs` 是 `Generated/Contracts.g.cs` 與 `obj/contract.json`：契約一改，`dotnet build`／`dotnet test` 自動重產 DTO，沒改就略過。`Generated/` 不進版控、禁止手改；新 clone 還沒有這個檔案，csproj 先把它列進編譯，第一次 build 就能用。`just generate` 只重產 TS 端 client（`pnpm -r generate`），.NET DTO 走 build-time、不在 `just generate` 內。
- **測試 DB**：`Tests/Hooks/ContainerHooks.cs` 在 `[BeforeTestRun]` 用 `just db-test` 重建並啟動 `compose.yaml` 的 `db-test`，整個 test run 共用，跑完關掉。通用測試和 web 的基線也用它，所以同一台電腦一次只跑一種測試。`Tests/Fixtures/AppFactory.cs` 以 `ConfigureAppConfiguration` 注入 `ConnectionStrings:DefaultConnection`（in-memory collection），讓上面的 lambda 讀到 `db-test` 的連線字串。
- **登入照契約擋**（`Infrastructure/Http/Login.cs`）：從 `MapWithLogin()` 掛上的 endpoint，契約沒寫 `security: []` 就要 token，契約裡沒有的也要；slice 不寫 `[Authorize]`、`AllowAnonymous()`，和契約不合時 `EndpointContractTests` 會紅。誰在操作，handler 收 `ClaimsPrincipal`，`FindFirstValue("sub")` 是使用者 id（token 一定有）；公開的 API 不讀是誰在操作：帶了 token 也不一定會驗。沒有權限丟 `ForbiddenException`。token 用 `JWT_KEY` 驗，Development 有寫死的值，其他環境不收那個值；沒設時沒有一個 token 算數。
- **資料庫結構只由 migration 建立**：改了資料模型就跑 `just migration <名稱>`（`dotnet ef`，版本在專案根目錄的 `.config/dotnet-tools.json`），產生 `Api/Infrastructure/Data/Migrations/`，接著列出這次 migration 裡刪改資料或要先處理舊資料的寫法（只列出、不擋）。Development 環境啟動時自動套用（`Program.cs`），測試主機也是 Development。改了模型卻沒產 migration，EF Core 套用時會丟例外，測試全紅。名稱用 PascalCase（`AddItems`）。產錯了用 `dotnet ef migrations remove --project services/core/Api`；只刪 migration 檔會留下已更新的 `AppDbContextModelSnapshot.cs`，下一個 migration 就少了這次的變更。
- **每個 scenario 前清空資料**：`Tests/Hooks/ScenarioHooks.cs` 在 `[BeforeScenario]` 清空 public schema 的所有資料表（`__EFMigrationsHistory` 除外）。測試 hooks 豁免 Raw SQL 禁令（security.md G-7）。

#### 聚焦執行

一個功能：`just accept core <功能>`，好幾個接在後面。基線：`just test-core`。

---

## 錯誤處理

### 例外階層

```csharp
internal abstract class AppException(string message) : Exception(message);
internal sealed class NotFoundException(string message) : AppException(message);
internal sealed class ConflictException(string message) : AppException(message);
internal sealed class ForbiddenException(string message) : AppException(message);
internal sealed class AppValidationException(IReadOnlyDictionary<string, string[]> errors)
    : AppException("One or more validation errors occurred.")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
```

- 放在 `Domain/Exceptions/`，一檔一型別。
- 只新增「全域處理器需要區分」的例外類型；不要為每個 use case 各開子類別。
- `NotFoundException`、`ConflictException`、`ForbiddenException` 的 message 就是回應的 `detail`，給使用者看：用介面語言寫（security.md §6）。`AppValidationException` 的欄位訊息也是。

### 例外 → HTTP 狀態碼

骨架的 `Infrastructure/ErrorHandling/AppExceptionHandler.cs`（受保護）接住每個例外：

| 例外 | 狀態碼 |
| :--- | :--- |
| `NotFoundException` | 404 |
| `ConflictException` | 409 |
| `ForbiddenException` | 403 |
| `AppValidationException` | 400，`errors` 是它的欄位訊息 |
| 資料庫的唯一鍵、外鍵衝突；`DbUpdateConcurrencyException` | 409（固定文字，版本衝突可以在 `ExpectVersion` 指定；唯一鍵要指出欄位見「`/build-product` 產出時必須遵守」） |
| 其他 | 500（固定文字；例外進 log） |

### 輸入驗證

| 層級 | 機制 |
| :--- | :--- |
| **Schema 層**（契約寫的格式、範圍、必填） | 每個請求進 handler 前，由 `Infrastructure/Http/ContractRequests.cs` 照契約檢查 path、query 和 body。失敗回 400 + ProblemDetails，`errors` 是契約 `x-messages` 寫的提示 |
| **業務規則**（需查狀態） | Handler 內檢查，丟自訂例外 |

---

## EF Core 規範（PostgreSQL / Npgsql）

- **預設 NoTracking**；要改的資料用 `.AsTracking()` 讀出來再改（`SaveChanges` 只寫追蹤中的資料，`ExpectVersion` 也只收它）。
- **只取需要的欄位**：`.Select()` 投影成 DTO / Result record，不洩漏 Entity。
- **在資料庫篩選與分頁**：`ToListAsync`／`AsEnumerable` 之後不再 `Where`／`Skip`／`Take`。
- **篩選條件不在欄位上包函式**（`x.Name.ToLower() == …`、`x.CreatedAt.Date == …`），以免索引失效：改成直接比較欄位的值或範圍。
- **多筆一次讀寫**（`just accept core` 會把資料變多，比查詢次數和讀回的筆數）：一個查詢讀完（`Where(x => ids.Contains(x.Id))`）、一次 `SaveChangesAsync` 寫完，不在迴圈裡逐筆查。
- **數量的增減用條件式更新一次完成**（例如庫存夠才扣）：條件寫進 `UpdateWhereAsync`，看更新的筆數，不讀出來再寫回。
- **交易只包資料庫的變更**：一次 `SaveChangesAsync` 本身就是一個交易，跨多次寫入才用 `db.Database.BeginTransactionAsync`；呼叫外部服務、寄通知、耗時的計算放在交易外面。
- **Include 顯式**：一個查詢讀兩個以上的集合（`Include` 或 `Select` 裡的 `ToList`，一層包一層的也算）加 `.AsSplitQuery()`，沒加會丟例外、回 500。
- **單筆用 `FirstOrDefaultAsync(x => x.Id == id, ct)`**，不用 `FindAsync`：預設 NoTracking 下它讀到的資料也不追蹤，改了不會存。
- **Entity Configuration**：`IEntityTypeConfiguration<T>` 自動登記；表名、固定欄位、更新與刪除的寫法見「`/build-product` 產出時必須遵守」。
- **主鍵**：`Guid.CreateVersion7()` 於應用層產生，對應 PostgreSQL `uuid`。

---

## 資安守護

> 共用的資安規範見 security.md；以下是這個 stack 的做法。

### 模板已做

以下都做在受保護的檔案裡，功能裡不要再做：

- 安全標頭、CSP、HSTS（Development 以外）、回應預設 `no-store`：`Program.cs`。
- 錯誤一律回 ProblemDetails（security.md §6），例外對照見「錯誤處理」；其他例外回 500、寫進 log：`Program.cs`、`Infrastructure/ErrorHandling/`。
- 輸入照契約檢查，不合的回 400，`errors` 的 key 是契約的欄位路徑（`lines[1].name`），值是契約 `x-messages` 寫的提示；契約沒有的欄位也拒絕。單行文字已去掉前後空白，handler 不自己去空白，也不再檢查一次長度、範圍：`Infrastructure/Http/`。
- 沒登入回 401、驗 token：`Infrastructure/Http/Login.cs`，endpoint 從 `MapWithLogin()` 掛。
- 回應只送契約型別，選填沒值不送；endpoint 都在契約裡，body、成功回應與參數都是契約為這個 operation 寫的：`Infrastructure/Http/ContractJson.cs`、`ArchitectureTests/EndpointContractTests.cs`。
- 唯一鍵、外鍵與並行衝突回 409：`Infrastructure/ErrorHandling/`。
- 追蹤編號、`X-Request-Id`、每個請求一行 log：`Infrastructure/Observability/`。
- `/health`、`/health/ready`：`Program.cs`、`Infrastructure/Observability/ReadinessCheck.cs`。
- CORS 白名單（`CORS_ORIGIN`）、body 上限 1MB（`BODY_LIMIT_BYTES`）、全域限流每秒 100（`RATE_LIMIT_PER_SECOND`）、每個請求逾時 30 秒（`REQUEST_TIMEOUT_SECONDS`）：`Program.cs`。資料庫連線池上限 10（`DATABASE_POOL_MAX`），逾時在部署時從連線字串調（`Timeout`、`Command Timeout`）。

### `/build-product` 產出時必須遵守

- 每個 endpoint 實作 `IEndpointModule`（auto-discovery，**不為了註冊服務或掛載路由修改 Program.cs**）
- 回應一律用 `TypedResults`，回傳型別寫出來（`Task<Ok<Product>>`、`Task<Created<Product>>`，幾種結果用 `Results<…>`）；body 與成功回應都是契約為這個 operation 寫的 `Generated/` 型別（列表回 `ProductPage`），entity 轉成契約型別再回。找不到、衝突照舊丟例外。
- 回應預設 `no-store`：能快取的 endpoint 自己設 `Cache-Control`。
- body 與 path／query 的值直接寫成 handler 的參數，名稱與型別和契約一致（`Guid id`、`ProductStatus? status`、`DateTimeOffset? updatedSince`；契約沒給預設值的選填參數要能是 null）；要設標頭、cookie 時收 `HttpResponse`。列表加一個 `Paging paging` 參數（就是契約的 `limit`、`offset`），查詢用 `await paging.ReadAsync(rows.OrderBy…(…), ct)`：排序最後加 id，回這一頁與總筆數。
- 時間從注入的 `TimeProvider` 拿（`time.GetUtcNow()`）；業務上的「今天」用 `time.GetBusinessToday()`（業務時區的日期，techstack.md）。時間字串用 `ContractTime.TryParse`（只收 `Z`）。基線的測試用「現在時間是 "2026-01-31 09:30"」（業務時區）設定時間，功能的測試由綁定的 `clock` 設定；沒設的停在 2000-01-01 00:00 UTC。
- 資料表：entity 放 `Infrastructure/Data/Entities/`，名稱以 `Row` 結尾（`ItemRow`），和契約產生的型別（`Item`）分開：endpoint 兩個都會用到。設定類別放 `Configurations/`，`builder.ToTable("…")` 寫 DBML 的表名；欄位名由 snake_case 慣例從屬性名轉換，不另寫。slice 用 `db.Set<T>()`，不改 `AppDbContext`。每個 entity 都有 `DateTimeOffset CreatedAt`、`UpdatedAt`，契約有 PUT 的再加 `int Version`：存檔時由 `RowStamps` 填，slice 不寫。建立一律經過 `Create`，每個值都在那裡給。列舉直接用 C# enum，JSON 欄位用 `ToJson()`：存進資料庫的是契約的字串和欄位名（`ContractStorage`）。只在資料庫用的列舉，每個值用 `[EnumMember(Value = "…")]` 寫 DBML 的值。

  ```csharp
  internal sealed class ItemRow
  {
      public required Guid Id { get; init; }
      public string Name { get; private set; } = "";
      public int Quantity { get; private set; }
      public DateTimeOffset CreatedAt { get; private set; }
      public DateTimeOffset UpdatedAt { get; private set; }
      public int Version { get; private set; }         // 契約有 PUT 的表才有

      public static ItemRow Create(ItemInput input) =>
          new() { Id = Guid.CreateVersion7(), Name = input.Name, Quantity = input.Quantity };

      public void Change(ItemChange change)
      {
          Name = change.Name;
          Quantity = change.Quantity;
      }
  }
  ```
- 更新（PUT）：`.AsTracking()` 讀出來（找不到回 404），叫 entity 自己的方法改（`row.Change(request)`），`db.ExpectVersion(entity, request.Version)`，`SaveChangesAsync`；版本已經不是最新時 `AppExceptionHandler` 回 409，驗收寫了提示原文的，放在最後一個參數：`db.ExpectVersion(entity, request.Version, "這筆資料已經被別人改過")`，不用自己先比對版本。回應用存檔後的 entity（`Version` 已經加一）。有 `Version` 的資料，每次修改都經過 `ExpectVersion`，`Version` 不自己設：app 自己的修改（例如付款後改狀態）帶讀到的 `entity.Version`；沒呼叫就存檔，`RowStamps` 丟錯。只改到子列（DBML 裡隨父層更新、沒有 `version` 的表，例如 `cart_items`）時，一樣對父層呼叫：父層的版本照樣檢查、加一。不用 `db.Update(new …)` 把請求整筆蓋上去：請求沒帶的欄位會被寫成預設值（`CreatedAt` 是預設值時 `RowStamps` 擋下）。
- 一次更新多筆用 `UpdateWhereAsync(row => …, time, set => set.SetProperty(…), ct)`（`RowWrites`），它會一併更新 `updated_at` 與 `version`；不讀出來就刪除用 `DeleteWhereAsync(row => …, ct)`。
- 外鍵預設不連帶刪除：刪除還被引用的資料回 409。DBML 的關聯寫明連帶刪除時，在設定類別寫 `OnDelete(DeleteBehavior.Cascade)`。
- 唯一性不先查再新增：衝突由 `AppExceptionHandler` 回 409。要指出欄位時（例如「email 已被使用」），在 entity 的 configuration 寫明索引對應的請求欄位（契約的欄位名）：`builder.HasIndex(u => u.Email).IsUnique().ReportsConflictOn("email");`（`Infrastructure.ErrorHandling`）。
- 新增時引用的資料不存在，外鍵衝突一樣回 409；驗收要求回 404 時，先查它存不存在再新增。
- 呼叫外部服務：建構子收 `HttpClient http`，在 `AddServices` 用 `AddHttpClient<T>((provider, http) => http.BaseAddress = new Uri(…Value.PayUrl))` 給它設定裡的位址；呼叫時只寫路徑：`http.GetStringAsync($"orders/{id}", ct)`（G-3）。
- 讀寫檔案用 `File`：`File.ReadAllTextAsync(Path.Combine(settings.Value.UploadFolder, Path.GetFileName(name)), ct)`，或寫死的檔名（G-9）。
- 若設定 `Set-Cookie`（handler 收 `HttpResponse response` 與 `IHostEnvironment env`），必須符合 security.md §2 Cookie 規範：

  ```csharp
  response.Cookies.Append("name", value, new CookieOptions
  {
      HttpOnly = true,
      Secure = !env.IsDevelopment(),
      SameSite = SameSiteMode.Lax,
      Path = "/",
      MaxAge = TimeSpan.FromDays(1),
  });
  ```
