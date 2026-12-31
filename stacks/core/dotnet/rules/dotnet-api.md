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
| Linter | **Roslyn Analyzers + SonarAnalyzer.CSharp** |
| Architecture Guard | **ArchUnitNET** |
| BDD Acceptance | **xUnit + Reqnroll + WebApplicationFactory**——`Reqnroll.Tools.MsBuild.Generation` 必須安裝 |
| Formatter | **`dotnet format`**——SDK 內建，依 `.editorconfig` 排版；不另裝工具 |
| Logging | **Microsoft.Extensions.Logging（ILogger）**——console 每行一個 JSON（`appsettings.json`） |

### 版本

所有 NuGet 版本只寫在 `Directory.Packages.props`（Central Package Management），建專案時已鎖成精確版號；csproj 的 `PackageReference` 不寫版本。已列的套件直接引用；沒列的套件、或要換版本，先問使用者：版本由使用者決定。`dotnet add package` 這類加套件、升套件的指令會跳確認。

---

## 程式碼約束

C# 共通的寫法見 csharp.md；以下是這個 stack 另外的規定。

寫法、禁用的 API 和相依的方向由 build 與架構測試管，紅了照訊息改。警告不能在程式裡關；規則真的要調整，改 `.editorconfig`（受保護，要使用者同意）。

- ASP.NET Core 不需要 `ConfigureAwait(false)`。
- `null!` 只用在 EF Core navigation property 的初始化，且必須加理由註解。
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
│   │       └── AppValidationException.cs  # 400 + Errors 欄位
│   ├── Infrastructure/
│   │   ├── Data/
│   │   │   ├── AppDbContext.cs          # 預設 NoTracking；設定類別自動登記；沒有 DbSet（slice 用 db.Set<T>()）
│   │   │   ├── DataConventions.cs       # 和 EF Core 預設不同的慣例：不連帶刪除、列舉存文字、Version 是並行檢查欄位
│   │   │   ├── RowStamps.cs             # 存檔時從 TimeProvider 填 CreatedAt／UpdatedAt、Version 加一
│   │   │   ├── RowWrites.cs             # ExpectVersion（更新帶版本）、ExecuteStampedUpdateAsync（一次更新多筆）
│   │   │   ├── Paging.cs                # 列表的 limit／offset（契約的共用參數，ContractParameters 已檢查、補預設值）；ReadAsync 排序最後加 id，回 items 與 total
│   │   │   ├── Configurations/          # IEntityTypeConfiguration<T>（由 /build-product 新增，自動登記）
│   │   │   ├── Entities/
│   │   │   └── Migrations/              # `just migration <名稱>` 產生；手改要使用者同意
│   │   ├── ErrorHandling/
│   │   │   ├── AppExceptionHandler.cs   # IExceptionHandler：每個例外 → ProblemDetails（其他例外 500＋log）
│   │   │   ├── ConflictFields.cs        # ReportsConflictOn：唯一索引對應的請求欄位
│   │   │   ├── ProblemShape.cs          # 每個 ProblemDetails 的 type、detail、traceId 與 errors 的 key
│   │   │   └── ProblemTexts.cs          # 基礎設施錯誤的固定文字
│   │   ├── Http/                        # 請求與回應照契約
│   │   │   ├── ContractJson.cs          # body 的 JSON：列舉只收契約的字串、時間只收 Z、選填沒值不送、缺欄位與陣列裡的 null 標出路徑；Options 給測試收送用
│   │   │   ├── ContractEnums.cs         # 列舉與契約字串（NSwag 的 [EnumMember]）的對照
│   │   │   ├── ContractTime.cs          # 時間只收 Z 結尾的 UTC，送出到微秒
│   │   │   ├── Contract.cs              # build 時打包、嵌進組件的契約：一個操作的 path／query 參數
│   │   │   └── ContractParameters.cs    # path／query 照契約檢查（型別、範圍、長度、pattern、列舉）、補預設值，再交給 minimal API 的 binding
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
├── Tests/                               # 測試（Tests.csproj，引用 Api）
│   ├── Architecture/
│   │   ├── BusinessCodeTests.cs         # 業務程式不丟會變成 500 的例外；不用 dynamic、null!；沒有公開的 set、基底類別、注入 IServiceProvider
│   │   ├── EndpointContractTests.cs     # endpoint 的 body、成功回應與參數都是契約為它寫的
│   │   ├── SealedTests.cs               # Api 裡不是 abstract 的 class 都要 sealed
│   │   ├── SettingsTests.cs             # Features、Domain 不讀 IConfiguration
│   │   ├── SliceIsolationTests.cs       # Slice 隔離、Domain 不用框架、程式只放在上面的資料夾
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
└── .editorconfig                        # 這個 stack 的分析器設定（C# 共通的在專案根目錄那份）
```

### Endpoint Auto-Discovery（IEndpointModule）

每個 Slice 的 endpoint 實作 `IEndpointModule` 介面：`AddServices` 註冊這個 slice 的 Handler 與依賴，`MapEndpoints` 掛 route；`Program.cs` 透過 `AddEndpointModules()` 與 `MapEndpointModules()` 掃描 assembly 自動發現所有實作——**新增 feature 時只需加檔案，不需修改 Program.cs**（它是受保護的資安骨架）。每個 endpoint class 只負責一個 action（一個 HTTP method + 一個 route）。

```csharp
public sealed class CreateItemEndpoint : IEndpointModule
{
    public void AddServices(IServiceCollection services) =>
        services.AddScoped<CreateItemHandler>();

    public void MapEndpoints(IEndpointRouteBuilder app) =>
        app.MapPost("/items", Handle);

    private static async Task<Created<Item>> Handle(
        ItemInput request, CreateItemHandler handler, CancellationToken ct)
    {
        CreateItemResult result = await handler.HandleAsync(new CreateItemCommand(request.Name, request.Quantity), ct);
        var item = new Item { Id = result.Id, Name = result.Name, Quantity = result.Quantity };
        return TypedResults.Created($"/items/{item.Id}", item);
    }
}
```

`ItemInput`、`Item` 是 NSwag 從契約產生的型別（`Generated/`），route 寫契約的路徑；`CreateItemCommand`、`CreateItemResult` 是 Handler 的輸入與輸出。Endpoint 負責兩邊的轉換，回傳型別寫出來，回應只用契約型別。

職責怎麼分：

- **Endpoint** 只讀輸入、呼叫、回應。
- **Handler** 讀寫資料庫、排順序。只讀寫一筆、沒有規則要判斷的，不用 Handler，直接寫在 endpoint。
- **業務規則**（要判斷或計算的）寫成不碰資料庫的程式：關於一筆資料自己的，寫成 entity 的方法；其他的寫成純函式，只有這個 Slice 用就放 Slice 的資料夾，兩個以上用才放 `Domain/`。

---

### 重要架構注意事項（地雷）

以下都已在骨架實作。寫法以 `services/core` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **設定在 `Build()` 之後才讀**（`Program.cs`、`Infrastructure/Settings/AppSettings.cs`）：`WebApplicationFactory.ConfigureWebHost` 在 builder 完成**之後**才被呼叫，在 builder 階段讀的值，測試改不到。所以設定綁到 `AppSettings`，用到的地方從 `IOptions<AppSettings>` 拿（`AddDbContext((sp, options) => …)`、`AddOptions<T>().Configure<IOptions<AppSettings>>(…)`）。值不合法（連線字串沒設、CORS 含 `*`、上限不是正整數……）就在啟動時停下並說明原因（security.md §1）。要加設定：加在 `AppSettings`（受保護，要使用者同意），驗證寫成 DataAnnotations。
- **SDK 版本**：專案根目錄的 `global.json` 把 SDK 限定在 10.0.x（`rollForward: latestFeature`、不用預覽版），`AnalysisLevel` 也固定在 10.0：裝了較新 SDK 的機器，analyzer 規則和其他機器一樣。dotnet 從執行指令的目錄往上找 `global.json`，所以它放在專案根目錄，不放 `services/core`。
- **不設 `applicationUrl`**（`Api/Properties/launchSettings.json`）：設了會蓋掉呼叫端的 `ASPNETCORE_URLS`。讓區網上的實體手機連 dev server 時設 `ASPNETCORE_URLS`（例如 `http://0.0.0.0:5000`）。
- **Feature 連結（Reqnroll）**：`Tests/Tests.csproj` 必須用 `<ReqnrollFeatureFiles>` 連入 `specs/truth/features/core/**/*.feature` 與資安基線 `specs/baseline/core/**/*.feature`（csproj 裡寫成相對於 `services/core/Tests/` 的 `../../../specs/…`）。用 `<SpecFlowFeature>` 會 build 成功但跑出 0 個測試。code-behind 產生在 `obj/`（`ReqnrollUseIntermediateOutputPathForCodeBehind`）：專案目錄外的 feature 只有這樣才支援，`specs/` 裡也不會多出 `.feature.cs`。
- **NSwag 只產 DTO**（`nswag.json`）：來源是 `specs/truth/contracts/`（先打包成一個檔：`obj/contract.json`，也嵌進組件給 `Contract.cs` 讀），輸出 `Api/Generated/Contracts.g.cs`（namespace `<RootNamespace>.Generated`）。只開 `generateDtoTypes` 與 `generateDataAnnotations`，不產 client、介面與例外類別。JSON 屬性用 System.Text.Json（`jsonLibrary: SystemTextJson`）：ASP.NET Core 用它序列化，Newtonsoft 的屬性它不看。必填欄位是 `required`（`useRequiredKeyword`：沒送就是 400，回應也要填齊），選填與 `nullable` 的型別帶 `?`，`format: date` 是 `DateOnly`。
- **契約 codegen 接進 build**（`Api/Api.csproj`）：`NSwag.MSBuild`（`PrivateAssets=all`、build-time only）提供 `$(NSwagExe_Net100)`；`NSwagGenerateContracts` target 在 `CoreCompile` 前打包契約、跑 `nswag run nswag.json`。`Inputs` 是 `nswag.json` 與整個 `specs/truth/contracts/`（含 `components/`），`Outputs` 是 `Generated/Contracts.g.cs` 與 `obj/contract.json`：契約一改，`dotnet build`／`dotnet test` 自動重產 DTO，沒改就略過。`Generated/` 不進版控、禁止手改；新 clone 還沒有這個檔案，csproj 先把它列進編譯，第一次 build 就能用。`just generate` 只重產 TS 端 client（`pnpm -r generate`），.NET DTO 走 build-time、不在 `just generate` 內。
- **測試 DB**：`Tests/Hooks/ContainerHooks.cs` 在 `[BeforeTestRun]` 啟動一個 PostgreSQL container（映像讀專案根目錄的 `compose.yaml`，和 `just dev` 同一版），整個 test run 共用。`Tests/Fixtures/AppFactory.cs` 以 `ConfigureAppConfiguration` 注入 `ConnectionStrings:DefaultConnection`（in-memory collection），讓上面的 lambda 讀到 container 的連線字串。
- **資料庫結構只由 migration 建立**：改了資料模型就跑 `just migration <名稱>`（`dotnet ef`，版本在專案根目錄的 `.config/dotnet-tools.json`），產生 `Api/Infrastructure/Data/Migrations/`，接著列出這次 migration 裡刪改資料或要先處理舊資料的寫法（只列出、不擋）。Development 環境啟動時自動套用（`Program.cs`），測試主機也是 Development。改了模型卻沒產 migration，EF Core 套用時會丟例外，測試全紅。名稱用 PascalCase（`AddItems`）：EF 拿它當類別名稱，`add-items`、`items` 會編譯失敗。產錯了用 `dotnet ef migrations remove --project services/core/Api`；只刪 migration 檔會留下已更新的 `AppDbContextModelSnapshot.cs`，下一個 migration 就少了這次的變更。
- **步驟收送契約型別用 `ContractJson.Options`**（`PostAsJsonAsync(path, body, ContractJson.Options)`、`ReadFromJsonAsync<T>(ContractJson.Options)`）：預設的 JSON 設定把列舉寫成 C# 名稱、時間帶 `+00:00`，伺服器照契約回 400。
- **每個 scenario 前清空資料**：`Tests/Hooks/ScenarioHooks.cs` 在 `[BeforeScenario]` 清空 public schema 的所有資料表（`__EFMigrationsHistory` 除外），`/build-product` 加表不必補。測試 hooks 豁免 Raw SQL 禁令（security.md G-7）。

#### 聚焦執行（`dotnet test --filter`）

| 範圍 | Filter |
| :--- | :--- |
| 單一模組 | `FullyQualifiedName~.Features.<模組>.` |
| 單一 Feature | `FullyQualifiedName~.<Feature標題>Feature.` |
| 單一 Scenario | `DisplayName~<名稱>` |

---

### Slice 隔離規則

- 每個 Slice 資料夾只能引用 `Domain/`、`Infrastructure/` 與 `Generated/`，**嚴禁跨 Slice 直接引用**
- `Domain/` 與 `Infrastructure/` 不依賴任何 Slice：不然兩個 Slice 會經過共用的程式連在一起
- `Domain/` 不用 ASP.NET Core、EF Core 與 Npgsql：要用到的值由呼叫的人傳入
- 正式程式只放 `Features/`、`Domain/`、`Infrastructure/`：放到別的資料夾，上面的規則就檢查不到
- `Generated/` 中的 DTO 屬合約層（唯讀），不屬於任何 Slice
- `ArchUnitNET`（`Tests/Architecture/SliceIsolationTests.cs`）隨 `dotnet test` 驗證這些規則

---

## 錯誤處理

### 例外階層

```csharp
public abstract class AppException(string message) : Exception(message);
public sealed class NotFoundException(string message) : AppException(message);
public sealed class ConflictException(string message) : AppException(message);
public sealed class AppValidationException(IReadOnlyDictionary<string, string[]> errors)
    : AppException("One or more validation errors occurred.")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
```

- 放在 `Domain/Exceptions/`，一檔一型別。
- 只新增「全域處理器需要區分」的例外類型；不要為每個 use case 各開子類別。
- `NotFoundException`、`ConflictException` 的 message 就是回應的 `detail`，給使用者看：用介面語言寫（security.md §6）。`AppValidationException` 的欄位訊息也是。

### 例外 → HTTP 狀態碼

骨架的 `Infrastructure/ErrorHandling/AppExceptionHandler.cs`（受保護）接住每個例外：

| 例外 | 狀態碼 |
| :--- | :--- |
| `NotFoundException` | 404 |
| `ConflictException` | 409 |
| `AppValidationException` | 400，`errors` 是它的欄位訊息 |
| 資料庫的唯一鍵、外鍵衝突；`DbUpdateConcurrencyException` | 409（固定文字；唯一鍵要指出欄位見「`/build-product` 產出時必須遵守」） |
| 其他 | 500（固定文字；例外進 log） |

Handler 不 `catch` 資料庫的例外：交給全域處理器。

### 輸入驗證

| 層級 | 機制 |
| :--- | :--- |
| **Schema 層**（契約寫的格式、範圍、必填） | body：NSwag 生成帶 `DataAnnotations` 的 DTO，`AddValidation()` 自動驗證，列舉、時間、必填與陣列裡的 null 由 `Infrastructure/Http/ContractJson.cs` 讀；path／query：`Infrastructure/Http/ContractParameters.cs` 照契約驗。失敗回 400 + ProblemDetails |
| **業務規則**（需查狀態） | Handler 內檢查，丟自訂例外 |

---

## EF Core 規範（PostgreSQL / Npgsql）

- **預設 NoTracking**；要改的資料用 `.AsTracking()` 讀出來再改（`SaveChanges` 只寫追蹤中的資料，`ExpectVersion` 也只收它）。
- **只取需要的欄位**：`.Select()` 投影成 DTO / Result record，不洩漏 Entity。
- **在資料庫篩選與分頁**：`ToListAsync`／`AsEnumerable` 之後不再 `Where`／`Skip`／`Take`。
- **篩選條件不在欄位上包函式**（`x.Name.ToLower() == …`、`x.CreatedAt.Date == …`），以免索引失效：改成直接比較欄位的值或範圍。
- **多筆一次讀寫**：一個查詢讀完（`Where(x => ids.Contains(x.Id))`）、一次 `SaveChangesAsync` 寫完，不在迴圈裡逐筆查。
- **數量的增減用條件式更新一次完成**（例如庫存夠才扣）：`Where` 帶上條件後 `ExecuteStampedUpdateAsync`，看更新的筆數，不讀出來再寫回。
- **交易只包資料庫的變更**：一次 `SaveChangesAsync` 本身就是一個交易，跨多次寫入才用 `db.Database.BeginTransactionAsync`；呼叫外部服務、寄通知、耗時的計算放在交易外面。
- **Include 顯式**：兩個以上集合 Include 加 `.AsSplitQuery()`。
- **單筆用 `FirstOrDefaultAsync(x => x.Id == id, ct)`**，不用 `FindAsync`：預設 NoTracking 下它讀到的資料也不追蹤，改了不會存。
- **CancellationToken 必傳**：所有 EF Core async 方法。
- **禁止 Raw SQL**：`BannedSymbols.txt` 禁掉（測試 hooks 豁免）。
- **Entity Configuration**：`IEntityTypeConfiguration<T>` 自動登記；表名、固定欄位、更新與刪除的寫法見「`/build-product` 產出時必須遵守」。
- **主鍵**：`Guid.CreateVersion7()` 於應用層產生，對應 PostgreSQL `uuid`。

---

## 資安守護

> 共用的資安規範見 security.md；以下是這個 stack 的做法。

### 模板已做

以下都做在受保護的檔案裡，功能裡不要再做：

- 安全標頭、CSP、HSTS（Development 以外）、回應預設 `no-store`：`Program.cs`。
- 錯誤一律回 ProblemDetails（security.md §6），例外對照見「錯誤處理」；其他例外回 500、寫進 log：`Program.cs`、`Infrastructure/ErrorHandling/`。
- 輸入照契約讀（body 的列舉、時間、必填與陣列裡的 null；path／query 的型別、範圍、長度、pattern 與預設值），不合的回 400，`errors` 的 key 是契約的欄位路徑（`lines[1].name`）：`Infrastructure/Http/`。
- 回應只送契約型別，選填沒值不送；endpoint 都在契約裡，body、成功回應與參數都是契約為這個 operation 寫的：`Infrastructure/Http/ContractJson.cs`、`Tests/Architecture/EndpointContractTests.cs`。
- 唯一鍵、外鍵與並行衝突回 409：`Infrastructure/ErrorHandling/`。
- 追蹤編號、`X-Request-Id`、每個請求一行 log：`Infrastructure/Observability/`。
- `/health`、`/health/ready`：`Program.cs`、`Infrastructure/Observability/ReadinessCheck.cs`。
- CORS 白名單（`CORS_ORIGIN`）、body 上限 1MB（`BODY_LIMIT_BYTES`）、全域限流每秒 100（`RATE_LIMIT_PER_SECOND`）、每個請求逾時 30 秒（`REQUEST_TIMEOUT_SECONDS`）：`Program.cs`。資料庫的逾時與連線池在部署時從連線字串調（`Timeout`、`Command Timeout`、`Maximum Pool Size`）。

### `/build-product` 產出時必須遵守

- 每個 endpoint 實作 `IEndpointModule`（auto-discovery，**不為了註冊服務或掛載路由修改 Program.cs**）
- 設定從注入的 `IOptions<AppSettings>` 拿，不讀 `IConfiguration` 或環境變數（build 與架構測試擋）。
- 回應一律用 `TypedResults`，回傳型別寫出來（`Task<Ok<Product>>`、`Task<Created<Product>>`，幾種結果用 `Results<…>`）；body 與成功回應都是契約為這個 operation 寫的 `Generated/` 型別（列表回 `ProductPage`，不回 `List<Product>`），entity 轉成契約型別再回（`Results` 被 `BannedSymbols.txt` 禁掉，型別由 `EndpointContractTests` 檢查）。找不到、衝突照舊丟例外。
- 回應預設 `no-store`：能快取的 endpoint 自己設 `Cache-Control`。
- body 與 path／query 的值直接寫成 handler 的參數，名稱與型別和契約一致（`Guid id`、`ProductStatus? status`、`DateTimeOffset? updatedSince`；契約沒給預設值的選填參數要能是 null），不用 `[AsParameters]`（禁掉），也不收 `HttpContext`、`HttpRequest`（自己讀就繞過檢查；設標頭、cookie 收 `HttpResponse`）。路由照契約寫 `{id}`，不加 constraint（`{id:guid}` 讓格式錯的 id 回 404，契約要 400）：`ContractParameters` 照契約檢查值、補預設值，`EndpointContractTests` 檢查參數。列表加一個 `Paging paging` 參數（就是契約的 `limit`、`offset`），查詢用 `await paging.ReadAsync(rows.OrderBy…(…), ct)`：排序最後加 id，回這一頁與總筆數。
- 時間從注入的 `TimeProvider` 拿（`time.GetUtcNow()`）；業務上的「今天」用 `time.GetBusinessToday()`（業務時區的日期，techstack.md）。讀系統時間與本機時區的 API 被 `BannedSymbols.txt` 禁掉；時間字串只用 `ContractTime.TryParse`（只收 `Z`）：`DateTime`、`DateTimeOffset` 的 `Parse`、`TryParse`、`ParseExact`，`DateTime.TryParseExact` 與 `Convert.ToDateTime` 都被禁（剩下的 `DateTimeOffset.TryParseExact` 是 `ContractTime` 自己用的）。驗收提到時間時，用「現在時間是 "2026-01-31 09:30"」（業務時區）設定；沒設的 scenario 停在 2000-01-01 00:00 UTC。
- 不用 `FromSqlRaw`／`ExecuteSqlRaw`／`SqlQueryRaw`（G-7，`BannedSymbols.txt` 禁掉）；查詢走 LINQ，或 `FromSql`／`ExecuteSql`／`SqlQuery` 的插值字串（自動參數化）。
- 資料表：entity 放 `Infrastructure/Data/Entities/`，名稱以 `Row` 結尾（`ItemRow`），和契約產生的型別（`Item`）分開：endpoint 兩個都會用到。設定類別放 `Configurations/`，`builder.ToTable("…")` 寫 DBML 的表名；欄位名由 snake_case 慣例從屬性名轉換，不另寫。slice 用 `db.Set<T>()`，不改 `AppDbContext`。每個 entity 都有 `DateTimeOffset CreatedAt`、`UpdatedAt`，契約有 PUT 的再加 `int Version`：存檔時由 `RowStamps` 填，slice 不寫。`private set` 的屬性不能加 `required`：建立一律經過 `Create`，每個值都在那裡給。列舉直接用 C# enum，存成文字。

  ```csharp
  public sealed class ItemRow
  {
      public required Guid Id { get; init; }
      public string Name { get; private set; } = "";   // 建好後會變：只由自己的方法改
      public int Quantity { get; private set; }
      public DateTimeOffset CreatedAt { get; private set; }
      public DateTimeOffset UpdatedAt { get; private set; }
      public int Version { get; private set; }         // 契約有 PUT 的表才有

      public static ItemRow Create(ItemInput input)
      {
          ArgumentNullException.ThrowIfNull(input);
          return new() { Id = Guid.CreateVersion7(), Name = input.Name, Quantity = input.Quantity };
      }

      public void Change(ItemChange change)
      {
          ArgumentNullException.ThrowIfNull(change);
          Name = change.Name;
          Quantity = change.Quantity;
      }
  }
  ```
- 更新（PUT）：`.AsTracking()` 讀出來（找不到回 404），叫 entity 自己的方法改（`row.Change(request)`），`db.ExpectVersion(entity, request.Version)`，`SaveChangesAsync`；版本已經不是最新時 `AppExceptionHandler` 回 409。回應用存檔後的 entity（`Version` 已經加一）。有 `Version` 的資料，每次修改都經過 `ExpectVersion`，`Version` 不自己設：app 自己的修改（例如付款後改狀態）帶讀到的 `entity.Version`；沒呼叫就存檔，`RowStamps` 丟錯。只改到子列（DBML 裡隨父層更新、沒有 `version` 的表，例如 `cart_items`）時，一樣對父層呼叫：父層的版本照樣檢查、加一。不用 `db.Update(new …)` 把請求整筆蓋上去：請求沒帶的欄位會被寫成預設值（`CreatedAt` 是預設值時 `RowStamps` 擋下）。
- 一次更新多筆用 `ExecuteStampedUpdateAsync(time, set => set.SetProperty(…), ct)`（`RowWrites`），它會一併更新 `updated_at` 與 `version`；`ExecuteUpdate`／`ExecuteUpdateAsync` 被 `BannedSymbols.txt` 禁掉。
- 外鍵預設不連帶刪除：刪除還被引用的資料回 409。DBML 的關聯寫明連帶刪除時，在設定類別寫 `OnDelete(DeleteBehavior.Cascade)`。
- 唯一性不先查再新增，也不 `catch` 資料庫的例外：衝突由 `AppExceptionHandler` 回 409。要指出欄位時（例如「email 已被使用」），在 entity 的 configuration 寫明索引對應的請求欄位（契約的欄位名）：`builder.HasIndex(u => u.Email).IsUnique().ReportsConflictOn("email");`（`Infrastructure.ErrorHandling`）。
- 新增時引用的資料不存在，外鍵衝突一樣回 409；驗收要求回 404 時，先查它存不存在再新增。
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
