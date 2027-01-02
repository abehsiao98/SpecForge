# 後端寫法：Hono

lint、型別檢查、基線和通用測試會擋的不寫在這裡，紅了照訊息改。用什麼技術看 `specs/truth/techstack.md`。

## 檔案放哪裡

- 一個 action 一個 `src/features/<Feature>/<Action>/route.ts`，會自動掛上，不改 `app.ts`。剛好兩層，多一層或少一層都不會掛。
- `route.ts` 只讀輸入、讀寫資料庫、回應。要判斷或計算的業務規則寫成不碰資料庫和 `c` 的純函式：只有這個 action 用的放旁邊，兩個以上用的放 `src/domain/`。沒有規則要判斷的，全部寫在 `route.ts`。
- 一張表一個 `src/infrastructure/db/schema/<表>.ts`，`schema/index.ts` 加一行匯出。
- 新的設定加在 `src/config.ts`（受保護），從 `deps.config` 讀。

```ts
export const route: RouteFactory = ({ db, clock }) =>
  operation('createItem', async ({ c, params, query, body, answer }) => {
    // params、query、body 已經照契約檢查、轉型、補預設值、去掉單行文字的前後空白
    return answer(row) // 狀態碼和送出哪些欄位由契約決定；沒有 body 的寫 answer()
  })
```

## 現成的，先用這些

沒寫 `src/` 的都在 `src/infrastructure/`。

| 要做什麼 | 用什麼 |
| --- | --- |
| 列表的一頁和總筆數 | `readPage(db, table, query, { where, orderBy })`（`db/paging.ts`）。要 join 的自己寫查詢，排序最後加主鍵 |
| 表的固定欄位 | `...timestamps`，契約有 PUT 的再加 `...versioned`（`db/rows.ts`），會自動填 |
| 改一筆有版本的資料 | `updateVersioned(db, table, id, version, values)`（`db/rows.ts`） |
| 好幾次寫入要一起成功 | `inTransaction(db, async (tx) => …)`（`db/transaction.ts`），回傳 `err(…)` 就全部還原 |
| 唯一鍵衝突要指出欄位 | `reportConflictsOn(users, { users_email_unique: 'email' })`（`db/conflicts.ts`），寫在表的旁邊，索引要取名 |
| 拒絕使用者 | `notFound`、`forbidden`、`conflict`、`validationError`（`src/domain/errors.ts`），用 `Result` 回傳，路由用 `appErrorResponse(c, error)`（`http/problem.ts`） |
| 現在的時間 | `clock.now()`；業務上的今天用 `clock.today()` |
| 誰在操作 | `userIdOf(c)`（`http/login.ts`）。公開的 API 不讀是誰 |
| 記 log | `log(level, { traceId: traceIdOf(c), … })`（`http/trace.ts`） |

## 資料庫

- 欄位寫 camelCase，資料庫會是 snake_case。列舉用 `text({ enum: [...] })`，只有日期的用 `date()`。整個存起來的物件用 `jsonb().$type<z.output<typeof zAddress>>()`，不用契約的型別：它收不下沒填的選填欄位。
- DBML 寫明連帶刪除的才加 `{ onDelete: 'cascade' }`。
- 唯一性不先查再新增：兩個人同時送出會都通過。衝突會自動回 409，不用 `tryCatchAsync` 包。引用的資料不存在也一樣；驗收要回 404 時才先查。
- 有 `version` 的表，每次改一筆都用 `updateVersioned`，app 自己的修改也是，帶讀到的 `version`。沒有這筆會回 `undefined`；版本不對會自動回 409，驗收寫了提示原文就放最後一個參數。只改到隨父層更新的子列時，在同一個交易裡也對父層呼叫，`values` 可以是 `{}`。
- 數量的增減（例如庫存夠才扣）用一個帶條件的 `update … where`，看 `returning()` 的筆數，不讀出來算好再寫回。
- 只 `select` 用到的欄位。篩選條件不在欄位上包函式（`lower(name) = …`），索引會失效。
- 交易裡只放資料庫的變更，寄通知和耗時的計算放外面。
- 改了 schema 就跑 `just migration <名稱>`。改名時它要在終端機問是改名還是刪了再加，AI 的終端機回答不了，只會印錯誤、結束碼還是 0：要留資料的請使用者執行，不留的分兩次做，先刪再加。

## 回應

- 預設不快取。可以快取的先 `c.header('Cache-Control', …)` 再 `answer`；拒絕時要帶標頭的也一樣先寫標頭。
- 改了契約先跑 `just generate`，不然型別和檢查還是舊的。
