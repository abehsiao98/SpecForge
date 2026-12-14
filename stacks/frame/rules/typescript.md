---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# TypeScript 程式碼約束

---

## 0. 核心原則

1. **安全性極大化**：嚴禁 `any`。型別不確定時用 `unknown` + Type Guard 收窄。
2. **組合優於繼承**：嚴禁超過一層的 implementation inheritance；型別組合用 `&` / union。
3. **不可變優先**：資料結構預設 `readonly`；狀態變化用 immutable update，禁止原地 mutate 參數。
4. **顯式優於隱式**：嚴禁 `!`（non-null assertion）。用 `??` / `?.` / narrowing / `assertDefined` 處理。
5. **錯誤即型別**：可預期的失敗是回傳值（`Result<T, E>`），不是例外；`throw` 限定三處。
6. **資料驅動**：型別盡量從 Zod schema / OpenAPI 推導（`z.infer`），不手寫重複定義。
7. **註解只寫為什麼**：只在不寫原因就容易被改壞的地方留一行。
8. **淺巢狀、提早 return、一個函式只做一件事。**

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
export const createItem = (input: CreateItemInput) => { ... }
export const formatCurrency = (amount: number): string => `$${amount.toFixed(2)}`
export const UserCard = ({ user }: { user: User }) => <div>{user.name}</div>
```

例外（必須用 `function`）：
- Function overload（無法改寫為呼叫簽章 type 時）
- cucumber 的 step definition 與 hook：用 `function` 表達式（`function (this: AppWorld) { … }`）取得 World 的 `this`；箭頭函式沒有自己的 `this`

### `class` 使用邊界

繼承層數**不得超過一層**。型別組合一律用 `&` / union。業務邏輯一律用純函式 + 模組，依賴透過 factory function 注入。

---

## 5. Import / Export

- Named export 全面優先（唯一例外：框架規定要 default export 的檔案，見該端的規範）。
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

第三方呼叫在 **Adapter 層**一次性收斂成 `Result`；業務邏輯往內**不再出現 `throw`**。`throw` 只允許三處：

1. `tryCatchAsync` 內部（adapter 層收斂第三方例外）
2. 邊界出口（`Result` 錯誤 → `throw` 交給框架的錯誤處理）
3. `assertDefined` 等 invariant 違反

### 共用收斂器

```ts
// packages/shared/result.ts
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

後端錯誤回應為 RFC 9457 `ProblemDetails`（契約的 `ProblemDetails`）。前端依其 `status` / `detail` 轉成 `Result` 錯誤。

### 分層規則

| 規則 | 內容 |
| :--- | :--- |
| **錨點** | Adapter 層永遠回 `Result<T, E>`，第三方例外一律 `tryCatchAsync` 收斂 |
| **有 service 層** | service 回 `Promise<Result<T, E>>`，內部禁止 `throw`；呼叫端攤開 Result |
| **薄 CRUD** | 呼叫端可直接對 adapter Result 做 `if (!result.ok) throw ...` |
| **防灰色地帶** | 呼叫端內可失敗步驟**超過 2 個**→ 必須抽 service 轉全 Result |

### 範例：全 Result（Adapter → Service → 呼叫端）

```ts
type GetItemError = ApiError | { readonly kind: 'not_found'; readonly id: string }

export const getItem = async (id: string): Promise<Result<Item, GetItemError>> => {
  const found = await fetchItemById(id) // adapter：已用 tryCatchAsync 收斂
  if (!found.ok) return found
  if (found.value === null) return err({ kind: 'not_found', id })
  return ok(found.value)
}

// 呼叫端 — switch exhaustiveness 窮盡處理
const result = await getItem(id)
if (result.ok) return result.value
switch (result.error.kind) {
  case 'not_found': return null
  case 'api_error': throw new Error('API error', { cause: result.error.cause })
}
```

### 規範總結

- 領域錯誤型別用 discriminated union（`kind` 鑑別），禁止用 `string` 或裸 `Error`。
- Service 的 `Result` 必須 `if (!result.ok)` early return 或 `switch` 窮盡處理。
- 非同步一律 `Promise<Result<T, E>>`，不靠 `reject`。

---

## 8. Side Effect 邊界

純函式不得直接觸碰外部世界；以下一律封裝在 service / adapter 層，透過 factory function 注入：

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
type Deps = { readonly api: ApiClient; readonly logger: Logger }

export const createItemService =
  ({ api, logger }: Deps) =>
  async (input: CreateItemInput): Promise<Result<Item, ApiError>> => {
    logger.info('creating item')
    return createItem(api, input)
  }
```

測試時直接傳入符合 `Deps` 形狀的 mock 物件。

---

## 10. 輸入驗證

| 層級 | 機制 |
| :--- | :--- |
| **API 契約**（格式、必填） | 型別由 `@hey-api/openapi-ts` 從 OpenAPI 生成（在 `packages/contracts`），**嚴禁手寫重複型別**；Zod schema 也在 `packages/contracts` 生成（`@{{PROJECT_NAME}}/contracts/zod`），驗證契約形狀時 import 它，不另寫 |
| **Route Handler / 表單輸入** | 用 Zod validate，型別以 `z.infer` 推導 |
| **業務規則**（需查狀態） | service 內檢查，走 `Result` |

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

## 12. 約束速查表

| 禁止 | 替代方案 |
| :--- | :--- |
| `any` | `unknown` + Type Guard |
| `enum` | `const` 物件 + `as const` + union |
| `!` | `assertDefined` / `?.` / `??` / early return |
| `??` 假預設值掩蓋錯誤 | `Result` |
| 純函式內直接 I/O | 透過 adapter 注入 |
| 無理由的 `as` | `satisfies`；必要時 `as` + `// CAST:` |
| 業務邏輯內 `throw` | `Result`；`throw` 僅限三處 |
| `interface` | `type`（declaration merging 例外） |
| `class` 多層繼承 | 單層 `class` 或 `&` 型別組合 |

---

## 13. 例外清單

| 路徑 | 例外 |
| :--- | :--- |
| `packages/contracts/{generated,dist}/**` | `@hey-api/openapi-ts` 生成碼（型別、sdk、client，以及 Zod schema `zod.gen`）+ `tsc` 編譯產物；相對 specifier 一律帶 `.js`（`output.module.extension`），`dist` 才能被 Node 直接 import；web 消費 `dist` 的 `.d.ts`（`skipLibCheck` 跳過），不經 web 嚴格 type-check，不手改 |
| `page.tsx` / `layout.tsx` / `route.ts` | 允許 `export default` |
| 該端規範標為生成的目錄（例如 web 的 `components/ui/**`、`hooks/**`） | 保留生成的寫法（`function` 宣告、`interface`），lint 已放行 |

---

## 14. Node 直接執行的 TS

不經編譯、由 Node 內建 type stripping 直接執行的 `.ts`：`packages/shared`、`packages/eslint-config/index.ts`、各端的 `eslint.rules.ts`，以及該端規範指明由 Node 直接執行的程式與測試。Node 只抹掉型別語法、不做型別分析，所以：

- **只用可抹除的語法**：base tsconfig 開 `erasableSyntaxOnly`，`enum`、`namespace`、constructor parameter properties、`import x = require()` 會被 tsc 擋下，而不是到執行期才爆。
- **相對 import 寫實際副檔名 `.ts`**（`module`／`moduleResolution: NodeNext`＋`allowImportingTsExtensions`）：Node 不補副檔名，也不會把 `.js` 對回 `.ts`。
- **型別一律 `import type`**（`verbatimModuleSyntax`）：混在值 import 裡的型別，Node 會當成執行期匯出去找而失敗。
- **不用 tsconfig `paths`**：Node 不讀 tsconfig。要別名用 `package.json` 的 `imports`（`#` 開頭），tsc 與 Node 都認得。
- 這類套件的 `package.json` 標 `"type": "module"`（frame 的 `packages/*` 與 web 都已標），Node 才直接當 ESM 載入，不會先當 CommonJS 失敗、再重解析並印 `MODULE_TYPELESS_PACKAGE_JSON` 警告。

---

## 15. 依賴版本

- 所有 npm 套件的版本只寫在 `pnpm-workspace.yaml` 的 `catalog`，建專案時已鎖成精確版號；`package.json` 一律寫 `"catalog:"`（workspace 套件寫 `"workspace:*"`）。
- 加套件用 `pnpm --filter <套件> add <名稱>`；加套件、升套件的指令會跳確認，執行前說明加哪個套件、為什麼。catalog 已列的套件用它的版本，`package.json` 寫成 `"catalog:"`。catalog 沒有的套件（`pnpm add` 會直接把它加進 catalog）、或要換版本，先問使用者：版本由使用者決定。
