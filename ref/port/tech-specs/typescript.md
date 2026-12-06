# TypeScript 程式碼約束

> 適用：`apps/backend/node-api`、`apps/frontend/nextjs-web`、`packages/*`
> 跨語言共用準則見 [cross-language.md](./cross-language.md)

---

## 0. 核心原則

1. **安全性極大化**：嚴禁 `any`。型別不確定時用 `unknown` + Type Guard 收窄。
2. **組合優於繼承**：嚴禁超過一層的 implementation inheritance；型別組合用 `&` / union。
3. **不可變優先**：資料結構預設 `readonly`；狀態變化用 immutable update，禁止原地 mutate 參數。
4. **顯式優於隱式**：嚴禁 `!`（non-null assertion）。用 `??` / `?.` / narrowing / `assertDefined` 處理。
5. **錯誤即型別**：可預期的失敗是回傳值（`Result<T, E>`），不是例外；`throw` 限定三處。
6. **資料驅動**：型別盡量從 Zod schema / OpenAPI 推導（`z.infer`），不手寫重複定義。

---

## 1. 型別安全

### `type` 全面優先於 `interface`

```ts
// ❌
interface User extends BaseEntity { name: string }

// ✅
type User = BaseEntity & { readonly name: string }
```

例外：`*.d.ts` 中的 `declare module` / `declare global`（TS declaration merging 僅 `interface` 支援）。

### 禁止 `enum`，改用 `const` 物件 + union type

```ts
// ✅
const OrderStatus = { Pending: 'PENDING', Paid: 'PAID' } as const
type OrderStatus = ValueOf<typeof OrderStatus>
```

### `satisfies` 優先於 `as`

```ts
// ✅ satisfies 保留 literal 推論，同時驗證符合 Config
const config = { retries: 3 } satisfies Config

// 必要的 as 必須附 // CAST: <理由>
const payload = JSON.parse(raw) as unknown as ApiPayload // CAST: 第三方 webhook，下方立即 Zod 驗證
```

### Discriminated Union 取代 optional 欄位地獄

```ts
// ✅ 每個分支欄位明確
type FetchState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'success'; readonly data: User }
  | { readonly status: 'error'; readonly error: string }
```

搭配 `switch` + `switch-exhaustiveness-check`：新增分支時，未處理的 `switch` 編譯錯誤。

---

## 2. Null / Undefined

- `?.` 與 `??` 優先，但**禁止用 `??` 假預設值掩蓋本應是錯誤的空值**。
- **禁止 `!`**（non-null assertion）。用 `assertDefined` 取代：

```ts
if (cache.has(key)) {
  const value = cache.get(key)
  assertDefined(value, `cache claimed to have ${key} but get() returned undefined`)
  return value
}
```

- `?:` → 欄位可以不存在；`| undefined` → 欄位必須存在但值可為 `undefined`。依資料庫 nullable 規則擇一。

---

## 3. 不可變性

- `const` 優先；`let` 僅限迴圈計數器；`var` 全面禁止。
- 所有屬性、陣列、回傳值優先標 `readonly`；需要可變時才拿掉且要有明確理由。
- `as const` 用於深層唯讀 + literal 型別推論。
- 避免 `.push` / `.splice`；用 spread、`.map` / `.filter`。

```ts
type User = {
  readonly id: string
  readonly roles: readonly string[]
}

// ✅
const updated: User = { ...user, roles: [...user.roles, 'admin'] }
```

純函式內部允許對「自己建立」的區域變數做暫時性 mutation，只要參數與回傳值維持 `readonly`。

---

## 4. 函式風格

### 全面使用箭頭函式

```ts
export const createUserHandler = (c: Context) => { ... }
export const formatCurrency = (amount: number): string => `$${amount.toFixed(2)}`
export const UserCard = ({ user }: { user: User }) => <div>{user.name}</div>
```

例外（必須用 `function`）：
- Cucumber step definitions / hooks 需要 World `this` 綁定（`e2e/**` 豁免）
- Function overload（無法改寫為呼叫簽章 type 時）

### `class` 使用邊界

繼承層數**不得超過一層**。型別組合一律用 `&` / union。業務邏輯一律用純函式 + 模組，依賴透過 factory function 注入。

---

## 5. Import / Export

- Named export 全面優先（唯一例外：Next.js 框架保留檔）。
- `import type` 強制分離（`verbatimModuleSyntax`）。
- Import 排序交給 Biome 自動處理。

---

## 6. 非同步

- 全面 `async/await`，禁止 `.then()/.catch()` chain。
- 所有 Promise 必須 `await`、`return`，或明確 `void promise`。
- Fire-and-forget 需明確用 `void` 標記並加註解。

---

## 7. 錯誤處理：分層 Result

### 核心原則

第三方呼叫在 **Repository / Adapter 層**一次性收斂成 `Result`；業務邏輯往內**不再出現 `throw`**。`throw` 只允許三處：

1. `tryCatchAsync` 內部（adapter / repository 層收斂第三方例外）
2. Handler 出口邊界（`Result` 錯誤 → `throw` 交給全域 `onError`）
3. `assertDefined` 等 invariant 違反

### 共用收斂器

```ts
// packages/shared-utils/result.ts
type Ok<T> = { readonly ok: true; readonly value: T }
type Err<E> = { readonly ok: false; readonly error: E }
export type Result<T, E> = Ok<T> | Err<E>

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value })
export const err = <E>(error: E): Err<E> => ({ ok: false, error })

export const tryCatchAsync = async <T, E>(
  fn: () => Promise<T>,
  mapErr: (cause: unknown) => E,
): Promise<Result<T, E>> => {
  try { return ok(await fn()) }
  catch (cause) { return err(mapErr(cause)) }
}
```

HTTP 錯誤回應統一 RFC 9457 `ProblemDetails`（`toProblemDetails(status, detail?)`），與 .NET 端 `AddProblemDetails()` 對齊。

### 分層規則

| 規則 | 內容 |
| :--- | :--- |
| **錨點** | Repository / Adapter 層永遠回 `Result<T, E>`，第三方例外一律 `tryCatchAsync` 收斂 |
| **有 service 層** | service 回 `Promise<Result<T, E>>`，內部禁止 `throw`；handler 攤開 Result |
| **薄 CRUD** | handler 可直接對 repository Result 做 `if (!result.ok) throw ...` |
| **防灰色地帶** | handler 內可失敗步驟**超過 2 個**→ 必須抽 service 轉全 Result |

### 範例：全 Result（Repository → Service → Handler）

```ts
// service
type GetUserError = DbError | { readonly kind: 'not_found'; readonly id: string }

export const getUser = async (db: PrismaClient, id: string): Promise<Result<User, GetUserError>> => {
  const found = await findUserById(db, id)
  if (!found.ok) return found
  if (found.value === null) return err({ kind: 'not_found', id })
  return ok(found.value)
}

// handler — switch exhaustiveness 窮盡處理
const result = await getUser(db, c.req.param('id'))
if (result.ok) return c.json(result.value)
switch (result.error.kind) {
  case 'not_found': return c.json(toProblemDetails(404, `User ${result.error.id} not found`), 404)
  case 'db_error': throw new Error('Repository error', { cause: result.error.cause })
}
```

### 規範總結

- 領域錯誤型別用 discriminated union（`kind` 鑑別），禁止用 `string` 或裸 `Error`。
- Service 的 `Result` 必須 `if (!result.ok)` early return 或 `switch` 窮盡處理。
- 非同步一律 `Promise<Result<T, E>>`，不靠 `reject`。

---

## 8. Side Effect 邊界

純函式不得直接觸碰外部世界；以下一律封裝在 repository / service / adapter 層，透過 factory function 注入：

| 類別 | 範例 |
| :--- | :--- |
| 網路 | `fetch`、HTTP client |
| 時間 / 隨機 | `Date.now()`、`new Date()`、`Math.random()` |
| I/O | 檔案、DB、env、`console` |

```ts
// ❌ 純函式內部呼叫 Date.now()
export const isExpired = (token: { expiresAt: Date }): boolean => token.expiresAt < new Date()
// ✅ 時間作為參數傳入
export const isExpired = (token: { expiresAt: Date }, now: Date): boolean => token.expiresAt < now
```

---

## 9. 依賴注入：Factory Function

```ts
type Deps = { readonly db: PrismaClient; readonly logger: Logger }

export const createUserHandler =
  ({ db, logger }: Deps) =>
  async (c: Context) => {
    logger.info('creating user')
    const created = await createUser(db, c.req.valid('json'))
    if (!created.ok) throw new Error('Repository error', { cause: created.error.cause })
    return c.json(created.value, 201)
  }

// app.ts
app.post('/users', jsonValidator(zCreateUserData), createUserHandler({ db, logger }))
```

測試時直接傳入符合 `Deps` 形狀的 mock 物件。`jsonValidator` 與 handler 必須在同一 route 鏈中組合，handler 才能拿到型別正確的 `c.req.valid('json')`。

---

## 10. 輸入驗證

| 層級 | 機制 |
| :--- | :--- |
| **API 邊界**（格式、必填） | OpenAPI → `@hey-api/plugin-zod` 生成 schema；`jsonValidator` middleware 驗證，失敗回 `400 + ProblemDetails`，**嚴禁手寫此層 schema** |
| **業務規則**（需查狀態） | Handler / service 內檢查，走 `Result` |
| **內部 schema**（不出現在 OpenAPI） | 允許手寫 Zod schema |

---

## 11. 命名慣例

| 對象 | 慣例 | 範例 |
| :--- | :--- | :--- |
| Type / React Component | PascalCase | `UserProfile`, `UserCard` |
| 變數 / 函式 | camelCase | `userId`, `fetchUser()` |
| 真常數 | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT` |
| 檔案 | kebab-case | `user-card.tsx` |
| Boolean | `is` / `has` / `should` 前綴 | `isLoading` |

---

## 12. Prisma 規範

- **投影優先**：讀取用 `select` 只查需要的欄位，不把整個 model 撈出來。
- **Include 顯式**：只 include 當前端點真正需要的關聯。
- **主鍵查詢用 `findUnique`**；`findFirst` 僅用於排序後取最新。
- **多步驟 mutation 用 `$transaction`**。
- **禁止 Raw SQL**：`$queryRaw` / `$executeRaw` 在 `src/` 全面禁止（`e2e/` 豁免）。

---

## 13. 約束速查表

| 禁止 | 替代方案 |
| :--- | :--- |
| `any` | `unknown` + Type Guard |
| `enum` | `const` 物件 + `as const` + union |
| `!` | `assertDefined` / `?.` / `??` / early return |
| `??` 假預設值掩蓋錯誤 | `Result` |
| 純函式內直接 I/O | 透過 repository / adapter 注入 |
| 無理由的 `as` | `satisfies`；必要時 `as` + `// CAST:` |
| 業務邏輯內 `throw` | `Result`；`throw` 僅限三處 |
| `interface` | `type`（declaration merging 例外） |
| `class` 多層繼承 | 單層 `class` 或 `&` 型別組合 |

---

## 14. 例外清單

| 路徑 | 例外 |
| :--- | :--- |
| `src/generated/**` | 不受本規範限制（codegen 產出，禁止手改） |
| `lib/api/**`（nextjs-web） | 同上 |
| `page.tsx` / `layout.tsx` / `route.ts` / `middleware.ts` | 允許 `export default` |
| `e2e/**/*.ts` | 允許 `function()`（World this）；允許 `!`（World 屬性初始化） |
