# C# 程式碼約束

> 適用：`apps/backend/dotnet-api`
> 跨語言共用準則見 [cross-language.md](./cross-language.md)

---

## 0. 核心原則

1. **預設密封**：所有 `class` 預設加 `sealed`；繼承必須是明確設計。
2. **組合優於繼承**：跨類別共享邏輯用「依賴介面 + DI 容器注入」，不用基底類別繼承。
3. **不可變優先**：DTO / Command / Query 用 `record`；資料實體用 `required` + `init`。
4. **顯式 nullable**：Nullable reference types 全面開啟，`!` 視為例外需註解原因。
5. **Lambda / 表達式優先**：簡單成員用 expression-bodied，集合用 LINQ method syntax + lambda。
6. **型別安全**：禁止 `dynamic`（對應 TS 禁止 `any`）；型別未知用 `object` + 型別檢查縮窄。

---

## 1. 預設 `sealed` + 組合

```csharp
// ✅ 明確密封
public sealed class CreateUserHandler(AppDbContext db, IPasswordHasher hasher, ILogger<CreateUserHandler> logger)
{
    public async Task<CreateUserResult> HandleAsync(CreateUserCommand command, CancellationToken ct)
    {
        var hashed = hasher.Hash(command.Password);
        // ...
    }
}
```

- 依賴清單直接寫在建構子簽章上，介面型別 = 抽象依賴。
- DI 容器在 `Program.cs` 組裝實作，測試時直接注入假實作。

何時不能 `sealed`：

| 情境 | 處理方式 |
| :--- | :--- |
| 明確設計為擴展點 | 標 `abstract`，至少一個 `abstract`/`virtual` member |
| 型別比對用 marker 基底（如 `AppException`） | 標 `abstract` 即可 |
| Extension methods / Minimal API endpoint 群組 | `static class`（隱含 sealed） |

---

## 2. 不可變優先

### DTO / Command / Query 用 `record`

```csharp
public sealed record CreateUserCommand(string Email, string Password);
public sealed record CreateUserResult(Guid Id, string Email);
```

### 資料實體：`required` + `init`

```csharp
public sealed class User
{
    public required Guid Id { get; init; }
    public required string Email { get; set; }        // 生命週期內會合法變動
    public required string PasswordHash { get; set; }
    public required DateTimeOffset CreatedAt { get; init; }  // 建立後不變
}
```

- `CreatedAt` **禁止** `= DateTimeOffset.UtcNow`——用注入的 `TimeProvider` 賦值。
- `Id` 用 `Guid.CreateVersion7()`（.NET 9+）。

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

## 3. 現代語法（C# 12-14）

### Primary constructor

```csharp
// ✅
public sealed class CreateUserHandler(AppDbContext db, ILogger<CreateUserHandler> logger)
{
    // primary constructor 參數僅供 capture，禁止在方法內重新賦值
}
```

### Collection expressions

```csharp
List<string> roles = ["admin", "user"];
```

### Pattern matching / switch expression

```csharp
string GetStatusLabel(OrderStatus status) => status switch
{
    OrderStatus.Pending => "待處理",
    OrderStatus.Paid => "已付款",
    _ => throw new ArgumentOutOfRangeException(nameof(status)),
};

// 型別檢查用 is pattern
if (ex is HttpRequestException http) { ... }
```

### Lambda 與 LINQ 優先

- 集合操作一律用 LINQ **method syntax + lambda**，禁止 query syntax。
- 簡單成員用 expression-bodied member。
- 無狀態行為差異用 `Func<>` + lambda；需 DI 解析或帶狀態時才升級為 interface + class。

### `field` keyword（C# 14）

```csharp
public OrderStatus Status { get; private set => field = value; } = OrderStatus.Pending;
```

### File-scoped namespace + 一檔一型別

```csharp
namespace DotnetApi.Features.Users.CreateUser;

public static class CreateUserEndpoint { ... }
```

---

## 4. Async/Await

- 所有 I/O 方法以 `Async` 結尾，回傳 `Task` / `Task<T>`。
- 禁止 `async void`。
- ASP.NET Core 不需要 `ConfigureAwait(false)`。
- 對外部資源呼叫一律傳遞 `CancellationToken`。

---

## 5. Null 處理

- Nullable reference types 全面開啟；不可為 null 時不加 `?`。
- 禁止 `null!`（唯一例外：EF Core navigation property 初始化，且必須加理由註解）。
- 用 `ArgumentNullException.ThrowIfNull(param)` 取代手寫 null 檢查。
- `is null` / `is not null` 取代 `== null` / `!= null`。

---

## 6. 禁止 `dynamic`

`dynamic` 全面禁止；型別未知用 `object` + `is` pattern matching 縮窄。

```csharp
// ❌
dynamic payload = JsonSerializer.Deserialize<dynamic>(json)!;

// ✅
object payload = JsonSerializer.Deserialize<JsonElement>(json);
if (payload is JsonElement { ValueKind: JsonValueKind.Object } element &&
    element.TryGetProperty("email", out var emailProp))
{
    var email = emailProp.GetString();
}
```

---

## 7. Minimal API 端點風格

每個 `Endpoint` 是 `static class`，提供 static `Map` 方法；`Handler` 用 primary constructor 注入依賴。

```csharp
public static class CreateUserEndpoint
{
    public static void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/users", Handle);

    private static async Task<IResult> Handle(
        CreateUserRequest request, CreateUserHandler handler, CancellationToken ct)
    {
        var command = new CreateUserCommand(request.Email, request.Password);
        CreateUserResult result = await handler.HandleAsync(command, ct);
        return TypedResults.Created($"/users/{result.Id}", result);
    }
}
```

`CreateUserRequest` = NSwag 產出的合約型別；`CreateUserCommand` = Handler 輸入。Endpoint 負責兩者間的映射。

---

## 8. 命名慣例

| 對象 | 慣例 | 範例 |
| :--- | :--- | :--- |
| Class / Record / Enum | PascalCase | `CreateUserHandler` |
| Interface | `I` + PascalCase | `IPasswordHasher` |
| Method / Property | PascalCase | `HandleAsync` |
| Local / parameter | camelCase | `userId` |
| Private field（非 primary ctor） | `_camelCase` | `_dbContext` |
| Primary ctor 參數 | camelCase | `db`, `logger` |
| Constant | PascalCase | `MaxRetryCount` |

---

## 9. 錯誤處理

### 例外階層

```csharp
public abstract class AppException(string message) : Exception(message) { }
public sealed class NotFoundException(string message) : AppException(message) { }
public sealed class ConflictException(string message) : AppException(message) { }
public sealed class UnauthorizedException(string message) : AppException(message) { }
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
| `UnauthorizedException` | 401 |
| `ConflictException` | 409 |
| `AppValidationException` | 400 |
| 其他 | 500（`AddProblemDetails()` 預設） |

### 輸入驗證

| 層級 | 機制 |
| :--- | :--- |
| **Schema 層**（格式、必填） | OpenAPI → NSwag 生成帶 `DataAnnotations` 的 DTO；`.NET 10+ AddValidation()` 自動驗證，失敗回 400 + ProblemDetails |
| **業務規則**（需查狀態） | Handler 內檢查，丟自訂例外 |

---

## 10. EF Core 規範

- **預設 NoTracking**；mutation 時顯式 `.AsTracking()`。
- **投影優先**：`.Select()` 投影為 DTO / Result record，不洩漏 Entity。
- **Include 顯式**：兩個以上集合 Include 加 `.AsSplitQuery()`。
- **主鍵查詢用 `FindAsync`**；非主鍵用 `FirstOrDefaultAsync`。
- **CancellationToken 必傳**：所有 EF Core async 方法。
- **禁止 Raw SQL**：`FromSqlRaw` / `ExecuteSqlRaw` 等全面禁止（測試 hooks 豁免）。
- **Entity Configuration**：`IEntityTypeConfiguration<T>` + `ApplyConfigurationsFromAssembly` 自動註冊。

---

## 11. SOLID 對照

| 原則 | 實踐 |
| :--- | :--- |
| **SRP** | 每個 Handler 只處理一個 use case；Endpoint 只負責路由 + HTTP 轉換 |
| **OCP** | 新增行為 = 新增 `sealed class : IInterface` + DI 註冊 |
| **LSP** | 介面方法前置/後置條件一致；禁止 `throw new NotImplementedException()` |
| **ISP** | 介面只放呼叫端需要的方法；時間依賴用 BCL `TimeProvider` |
| **DIP** | Handler 依賴介面或 BCL 抽象；DI 容器於 `Program.cs` 組裝 |

---

## 12. 例外清單

| 對象 | 例外 |
| :--- | :--- |
| `Generated/Contracts.g.cs` | 不受本規範限制（NSwag 產出，禁止手改） |
| `Tests/StepDefinitions/*` | 不強制 `sealed`（Reqnroll binding 機制） |
