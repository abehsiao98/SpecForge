# 後端寫法：.NET

分析器、架構測試、基線和通用測試會擋的不寫在這裡，紅了照訊息改。用什麼技術看 `specs/truth/techstack.md`。排版或寫法的錯誤先跑 `dotnet format services/core`。

NuGet 的版本只寫在 `Directory.Packages.props`，列了的直接引用。沒列的套件和要換版本，先問使用者。

## 檔案放哪裡

- 一個 action 一個 `Api/Features/<Feature>/<Action>/<Action>Endpoint.cs`，實作 `IEndpointModule`，會自動註冊和掛上，不改 `Program.cs`。
- Endpoint 只讀輸入、呼叫、回應；Handler 讀寫資料庫、排順序。只讀寫一筆、沒有規則要判斷的，不用 Handler。
- 要判斷或計算的業務規則不碰資料庫：關於一筆資料自己的，寫成 entity 的方法；其他的寫成純函式，只有這個 Slice 用的放旁邊，兩個以上用的放 `Domain/`。
- Entity 放 `Api/Infrastructure/Data/Entities/`，名稱以 `Row` 結尾，才不會和契約產生的型別撞名。設定類別放 `Configurations/`，會自動登記，用 `builder.ToTable("…")` 寫 DBML 的表名，欄位名會自動轉成 snake_case。
- 新的設定加在 `AppSettings`（受保護）。
- 註解只寫為什麼：只在不寫原因就容易被改壞的地方留一行。

```csharp
internal sealed class CreateItemEndpoint : IEndpointModule
{
    public void AddServices(IServiceCollection services) =>
        services.AddScoped<CreateItemHandler>();

    public void MapEndpoints(IEndpointRouteBuilder app) =>
        app.MapPost("/items", Handle);

    // ItemInput、Item 由契約產生（Api/Generated/）。輸入已經照契約檢查、補預設值、去掉單行文字的前後空白
    private static async Task<Created<Item>> Handle(
        ItemInput request, CreateItemHandler handler, CancellationToken ct)
    {
        var item = await handler.HandleAsync(request, ct);
        return TypedResults.Created($"/items/{item.Id}", item);
    }
}

internal sealed class ItemRow
{
    public required Guid Id { get; init; }
    public string Name { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public int Version { get; private set; }         // 契約有 PUT 的表才有；這三個存檔時自動填

    public static ItemRow Create(ItemInput input) => new() { Id = Guid.CreateVersion7(), Name = input.Name };

    public void Change(ItemChange change) => Name = change.Name;
}
```

## 現成的，先用這些

| 要做什麼 | 用什麼 |
| --- | --- |
| 列表的一頁和總筆數 | 參數收 `Paging paging`，`await paging.ReadAsync(rows.OrderBy(…), ct)` |
| 改一筆有版本的資料 | `db.ExpectVersion(row, request.Version)` 再 `SaveChangesAsync`（`RowWrites`） |
| 照條件一次改、刪多筆 | `UpdateWhereAsync(row => …, time, set => …, ct)`、`DeleteWhereAsync(row => …, ct)`（`RowWrites`） |
| 唯一鍵衝突要指出欄位 | `builder.HasIndex(u => u.Email).IsUnique().ReportsConflictOn("email")` |
| 拒絕使用者 | 丟 `NotFoundException`、`ConflictException`、`ForbiddenException`、`AppValidationException`（`Domain/Exceptions/`），訊息會直接給使用者看。不為每個功能另開例外 |
| 現在的時間 | 注入的 `TimeProvider`；業務上的今天用 `time.GetBusinessToday()` |
| 誰在操作 | 參數收 `ClaimsPrincipal`，`FindFirstValue("sub")`。公開的 API 不讀是誰 |

## 資料庫

- 用 `db.Set<T>()`，不改 `AppDbContext`。讀出來預設不追蹤：要改的加 `.AsTracking()`，不用 `FindAsync`，不然改了不會存。
- 更新：讀出來（沒有就回 404），叫 entity 自己的方法改，`ExpectVersion`，存檔，用存好的 entity 回應。app 自己的修改也要，帶讀到的 `Version`。版本不對會自動回 409，驗收寫了提示原文就放最後一個參數。只改到隨父層更新的子列時，也對父層呼叫。
- 唯一性不先查再新增：兩個人同時送出會都通過。衝突會自動回 409。引用的資料不存在也一樣；驗收要回 404 時才先查。
- 數量的增減（例如庫存夠才扣）把條件寫進 `UpdateWhereAsync`，看更新了幾筆，不讀出來算好再寫回。
- 多筆用一個查詢讀完（`ids.Contains(x.Id)`），全部改好只存一次，不在迴圈裡一筆一筆讀寫。
- 只用 `.Select()` 取用到的欄位。篩選條件不在欄位上包函式（`x.Name.ToLower() == …`），索引會失效。
- 一次 `SaveChangesAsync` 就是一個交易，跨多次寫入才用 `BeginTransactionAsync`。交易裡只放資料庫的變更，呼叫外部服務和寄通知放外面。
- 列舉直接用 C# 的 enum，整個存起來的物件用 `ToJson()`，存進去的都是契約的名稱。只在資料庫用的列舉，每個值用 `[EnumMember(Value = "…")]` 寫 DBML 的值。
- DBML 寫明連帶刪除的才加 `OnDelete(DeleteBehavior.Cascade)`。
- 改了資料模型就跑 `just migration <名稱>`，名稱用 PascalCase。產錯了用 `dotnet ef migrations remove --project services/core/Api`，不直接刪檔案，不然下一個 migration 會少掉這次的改變。

## 回應

- 預設不快取。可以快取的自己設 `Cache-Control`，handler 收 `HttpResponse`。
