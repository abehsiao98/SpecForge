---
paths:
  - "**/*.cs"
---

# C# 程式碼約束

**`.editorconfig` 已擋**（專案根目錄那份，用 C# 的 stack 在 build 時強制；違反時 `just check` 會紅，照訊息改）：命名（介面 `I` 開頭、型別參數 `T` 開頭；型別、方法、屬性與常數 PascalCase，常數寫 `MaxRetryCount` 而不是 `MAX_RETRY_COUNT`；私有欄位 `_camelCase`，但 `const` 與 `static readonly` 用 PascalCase；參數與區域變數 camelCase）；block namespace（用 file-scoped）；寫得成 primary constructor 的建構子；寫得成 collection expression 的初始化（`.ToList()`／`.ToArray()` 的結果交給宣告好的集合型別時，寫成 `[.. 來源]`）；寫得成 switch expression 或 pattern matching 的判斷（包括 `is` 之後再轉型、`as` 之後判斷 null）；寫得成 `=>` 卻用 block body 的屬性與 lambda（不論幾行），以及一行寫得完卻用 block body 的方法。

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

- 依賴寫在 primary constructor 上，介面型別 = 抽象依賴；primary constructor 的參數只供 capture，不在方法內重新賦值。測試時直接注入假實作。
- 無狀態的行為差異用 `Func<>` + lambda；需要 DI 解析或帶狀態時才升級為 interface + class。
- 集合操作用 LINQ **method syntax + lambda**，不用 query syntax。一檔一型別。

---

## 不可變優先

### DTO / Command / Query 用 `record`

```csharp
public sealed record CreateItemCommand(string Name, int Quantity);
public sealed record CreateItemResult(Guid Id, string Name, int Quantity);
```

### 資料實體：`required` + `init`

```csharp
public sealed class Customer
{
    public required Guid Id { get; init; }
    public required string Name { get; set; }    // 生命週期內會合法變動
}
```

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
- 對外部資源呼叫一律傳遞 `CancellationToken`。

---

## Null 處理

- 不可為 null 時不加 `?`。
- 禁止 `null!`。
- 用 `ArgumentNullException.ThrowIfNull(param)` 取代手寫 null 檢查。
- `is null` / `is not null` 取代 `== null` / `!= null`。
