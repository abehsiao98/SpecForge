# C# 程式碼約束

> 適用：`services/core`

**build 與架構測試已擋**（違反時 `just check` 會紅，照訊息改；所有警告都當錯誤）：Api 裡沒寫 `sealed` 的 class 與 record（擴展點與 marker 基底標 `abstract`，extension method 放 `static class`）；命名（介面 `I` 開頭、型別參數 `T` 開頭；型別、方法、屬性與常數 PascalCase，常數寫 `MaxRetryCount` 而不是 `MAX_RETRY_COUNT`；私有欄位 `_camelCase`，但 `const` 與 `static readonly` 用 PascalCase；參數與區域變數 camelCase）；block namespace（用 file-scoped）；寫得成 primary constructor 的建構子；寫得成 collection expression 的初始化（`.ToList()`／`.ToArray()` 的結果交給宣告好的集合型別時，寫成 `[.. 來源]`）；寫得成 switch expression 或 pattern matching 的判斷（包括 `is` 之後再轉型、`as` 之後判斷 null）；寫得成 `=>` 卻用 block body 的屬性與 lambda（不論幾行），以及一行寫得完卻用 block body 的方法；nullable 警告。警告也不能在程式裡關：`#pragma warning disable`、`#nullable disable`、`[SuppressMessage]`、`[GeneratedCode]` 都會被架構測試擋。

---

## 核心原則

1. **組合優於繼承**：跨類別共享邏輯用「依賴介面 + DI 容器注入」，不用基底類別繼承。
2. **不可變優先**：DTO / Command / Query 用 `record`；資料實體用 `required` + `init`。
3. **顯式 nullable**：Nullable reference types 全面開啟，`!` 視為例外需註解原因。
4. **型別安全**：禁止 `dynamic`；型別未知用 `object`／`JsonElement` 加 `is` pattern 縮窄。
5. **註解只寫為什麼**：只在不寫原因就容易被改壞的地方留一行。
6. **淺巢狀、提早 return、一個函式只做一件事。**

---

## 組合與 DI

- 依賴寫在 primary constructor 上，介面型別 = 抽象依賴；primary constructor 的參數只供 capture，不在方法內重新賦值。
- 每個 slice 在自己 Endpoint 的 `AddServices` 註冊它的 Handler 與依賴（共用的基礎設施在受保護的 `Program.cs`）；測試時直接注入假實作。
- 無狀態的行為差異用 `Func<>` + lambda；需要 DI 解析或帶狀態時才升級為 interface + class。
- 集合操作用 LINQ **method syntax + lambda**，不用 query syntax。一檔一型別。
- 不寫 `throw new NotImplementedException()`。

---

## 不可變優先

### DTO / Command / Query 用 `record`

```csharp
public sealed record CreateItemCommand(string Name, int Quantity);
public sealed record CreateItemResult(Guid Id, string Name);
```

### 資料實體：`required` + `init`

```csharp
public sealed class Item
{
    public required Guid Id { get; init; }
    public required string Name { get; set; }                // 生命週期內會合法變動
    public required DateTimeOffset CreatedAt { get; init; }  // 建立後不變
}
```

- `CreatedAt` **禁止** `= DateTimeOffset.UtcNow`——用注入的 `TimeProvider` 賦值。
- `Id` 用 `Guid.CreateVersion7()`（UUID v7，PostgreSQL `uuid` 欄位）。

### 屬性可變性：逐級解鎖

先選 `init`，只有「建構後合法變動」才升級為 `set`，需限制在類別內部時用 `private set` + 轉換方法。

```csharp
public sealed class Order
{
    public required Guid Id { get; init; }
    public OrderStatus Status { get; private set; } = OrderStatus.Pending;

    public void MarkAsPaid()
    {
        if (Status != OrderStatus.Pending)
            throw new InvalidOperationException($"Cannot mark order as paid from status {Status}");
        Status = OrderStatus.Paid;
    }
}
```

### `record` vs `sealed class` 判準

- 需要值相等 → `record`
- 需要身分或行為 → `sealed class`
- 小而不可變、想避免 heap 配置 → `record struct`

⚠️ `record` 的集合屬性一律用 `IReadOnlyList<T>`（`List<T>` 參考相等且可被外部 mutate）。

---

## Async/Await

- 所有 I/O 方法以 `Async` 結尾，回傳 `Task` / `Task<T>`。
- 禁止 `async void`。
- ASP.NET Core 不需要 `ConfigureAwait(false)`。
- 對外部資源呼叫一律傳遞 `CancellationToken`。

---

## Null 處理

- 不可為 null 時不加 `?`。
- 禁止 `null!`（唯一例外：EF Core navigation property 初始化，且必須加理由註解）。
- 用 `ArgumentNullException.ThrowIfNull(param)` 取代手寫 null 檢查。
- `is null` / `is not null` 取代 `== null` / `!= null`。

---

## Minimal API 端點風格

每個 Endpoint 實作 `IEndpointModule`：`AddServices` 註冊這個 slice 的 Handler，`MapEndpoints` 註冊單一 route；Handler 用 primary constructor 注入依賴。

```csharp
public sealed class CreateItemEndpoint : IEndpointModule
{
    public void AddServices(IServiceCollection services) =>
        services.AddScoped<CreateItemHandler>();

    public void MapEndpoints(IEndpointRouteBuilder app) =>
        app.MapPost("/api/v1/items", Handle);

    private static async Task<IResult> Handle(
        CreateItemRequest request, CreateItemHandler handler, CancellationToken ct)
    {
        var command = new CreateItemCommand(request.Name, request.Quantity);
        CreateItemResult result = await handler.HandleAsync(command, ct);
        return TypedResults.Created($"/api/v1/items/{result.Id}", result);
    }
}
```

`CreateItemRequest` = NSwag 產出的合約型別；`CreateItemCommand` = Handler 輸入。Endpoint 負責兩者間的映射。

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

### 全域例外處理器：`IExceptionHandler` + `ProblemDetails`

```csharp
public sealed class AppExceptionHandler(IProblemDetailsService problemDetailsService) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken ct)
    {
        if (exception is not AppException appException) return false;

        httpContext.Response.StatusCode = appException switch
        {
            NotFoundException => StatusCodes.Status404NotFound,
            ConflictException => StatusCodes.Status409Conflict,
            AppValidationException => StatusCodes.Status400BadRequest,
            _ => StatusCodes.Status500InternalServerError,
        };

        var problemDetails = new ProblemDetails
        {
            Status = httpContext.Response.StatusCode,
            Title = ReasonPhrases.GetReasonPhrase(httpContext.Response.StatusCode),
            Detail = appException.Message,
        };

        if (appException is AppValidationException { Errors: var errors })
            problemDetails.Extensions["errors"] = errors;

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext, Exception = appException, ProblemDetails = problemDetails,
        });
    }
}
```

### 例外 → HTTP 狀態碼

| 例外 | 狀態碼 |
| :--- | :--- |
| `NotFoundException` | 404 |
| `ConflictException` | 409 |
| `AppValidationException` | 400 |
| 其他 | 500（`AddProblemDetails()` 預設） |

### 輸入驗證

| 層級 | 機制 |
| :--- | :--- |
| **Schema 層**（格式、必填） | OpenAPI → NSwag 生成帶 `DataAnnotations` 的 DTO；`AddValidation()` 自動驗證，失敗回 400 + ProblemDetails |
| **業務規則**（需查狀態） | Handler 內檢查，丟自訂例外 |

---

## EF Core 規範（PostgreSQL / Npgsql）

- **預設 NoTracking**；mutation 時顯式 `.AsTracking()`。
- **投影優先**：`.Select()` 投影為 DTO / Result record，不洩漏 Entity。
- **Include 顯式**：兩個以上集合 Include 加 `.AsSplitQuery()`。
- **主鍵查詢用 `FindAsync`**；非主鍵用 `FirstOrDefaultAsync`。
- **CancellationToken 必傳**：所有 EF Core async 方法。
- **禁止 Raw SQL**：`FromSqlRaw` / `ExecuteSqlRaw` 等全面禁止（測試 hooks 豁免）。
- **Entity Configuration**：`IEntityTypeConfiguration<T>` + `ApplyConfigurationsFromAssembly` 自動註冊。
- **主鍵**：`Guid.CreateVersion7()` 於應用層產生，對應 PostgreSQL `uuid`。

---

## 例外清單

| 對象 | 例外 |
| :--- | :--- |
| `Api/Generated/Contracts.g.cs` | 不受本規範限制（NSwag 產出，禁止手改） |
