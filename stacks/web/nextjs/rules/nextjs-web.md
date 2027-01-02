# 網頁寫法：Next.js

lint、型別檢查、正式建置和通用測試會擋的不寫在這裡，紅了照訊息改。用什麼技術看 `specs/truth/techstack.md`。

## 檔案放哪裡

- `app/`：頁面。`page.tsx` 只讀網址、先取資料，畫面交給元件。
- `components/features/`：這個產品的畫面。`components/ui/` 是 shadcn 的元件，`components/form/` 是表單。
- `hooks/`：接 React 以外的東西，例如瀏覽器的 API。`lib/`：要算的純函式。`store/`：Zustand。
- 新的設定加在 `lib/config.ts`（受保護）。`NEXT_PUBLIC_` 的值在建置時就寫進程式，啟動時才改沒有用。

## 元件怎麼拆

- 一個元件只負責一塊畫面或一種操作：清單、清單的一列、篩選、表單和對話框各自一個。
- 只有一小塊會變的狀態，和那一塊一起拆出去，旁邊的才不會跟著重畫。
- 同一塊畫面用到兩次，共用一個。
- `'use client'` 只放在需要互動的最小元件，傳給瀏覽器的程式才少。
- 換一筆資料就要重設的元件，給它不同的 `key`。
- 只是長、但只做一件事的不拆。

## 狀態放哪裡

每一份只放一個地方，不複製：

| 狀態 | 放哪裡 |
| --- | --- |
| 後端來的資料 | TanStack Query |
| 分頁、篩選、排序 | 網址 |
| 只有一個元件用的 | `useState` |
| 好幾個頁面共用的畫面狀態 | Zustand |
| 從別的狀態算得出來的 | 不存，顯示時算。業務規則由 core 判斷 |

## 現成的，先用這些

| 要做什麼 | 用什麼 |
| --- | --- |
| 伺服器先取資料 | `<Prefetch load={(client) => [client.query(listItemsOptions(…))]}>` 包住元件，元件用同一組 options 呼叫 `useQuery`。找不到會回真的 404。只用在不用登入的資料 |
| 顯示取回的資料 | `<QueryView query={…}>`，載入中、失敗和再試一次都有。清單是空的自己照雛形寫 |
| 顯示失敗 | `<ProblemAlert error={…}>`；要分辨種類用 `problemOf(error).kind` |
| 讀網址 | `pageIn(page)`、`choiceIn(zStatus, status)`（`lib/paging.ts`），當成 props 傳下去。網址裡的 id 用 `choiceIn(z<OperationId>Path, await params)` 檢查，不合就 `notFound()` |
| 換頁、換篩選 | `<PageLinks>`，網址寫成 `` `/items${queryOf({ status, page })}` ``。換篩選就回到第一頁 |
| 時間 | `showTime`、`toLocalTime`、`toMoment`、`today`（`lib/time.ts`）。會印今天的 `page.tsx` 先 `await connection()` |
| 元件 | `components/ui/` 先找，沒有才加（見「加元件」） |

改資料用 `useMutation(xxxMutation())`，成功後用 `listItemsQueryKey()` 讓快取失效，不帶參數，每一頁和每一種篩選才會一起更新。

## 表單

- 用 `useSaveForm` 和 `<SaveForm>`，它們負責檢查、送出、顯示錯誤和重設：`schema` 給契約的 `z<OperationId>Body`，提示才會和 core 同一句；`stale` 列出存好後要重新取的查詢。欄位用 `<save.form.AppField name="…">` 裡的 `field.TextField`、`LongTextField`、`NumberField`、`CheckField`、`RadioField`、`SelectField`。缺的種類加進 `components/form/fields.tsx`。
- `values` 是一開始的值：文字沒有值寫 `''`，數字寫 `undefined`。可以不選的列舉寫 `item.kind ?? ''`，欄位加 `none="不指定"`。
- 更新：`values` 放整筆要送的，連同讀到的 `version`；`next` 用回應算出新的值，接著再存才不會撞到自己剛存的版本。
- 時間：欄位用 `type="datetime-local"`，值用 `toLocalTime()`，在 `convert` 用 `toMoment(values.at, item.at)` 轉回去。只有日期的不換算。
- 可以增減的多行：外層用 `mode="array"`，加減用 `pushValue`、`removeValue`，每一行的名稱是 `` `lines[${i}].name` ``。`values` 的每一行加一個 `key`：原有的用序號，新加的用 `crypto.randomUUID()`，送出時會自動去掉。
- 存好之後要換頁或關對話框，寫在 `onSaved`。一頁有兩張表單時，`<SaveForm>` 各給一個 `label`。

## 畫面

- 一個畫面有兩個以上的清單：每個 `<ul>`、`<table>` 都加 `aria-label`，和雛形同名，測試靠它分辨。圖表也要，例如 `<BarChart aria-label="每月數量">`。
- 圖表：顏色和名稱寫在 `<ChartContainer config>`，顏色用 `var(--chart-1)` 到 `var(--chart-5)`，資料列用 `var(--color-<key>)`。圓餅圖的 key 是每一塊的名稱。
- 圖片：用 `next/image`，寫 `width`、`height`，或用 `fill` 加 `sizes`（外層要 `relative`）。一打開就看得到的最大那一張加 `preload`。
- `<Button>` 預設不送出表單，送出的那一個寫 `type="submit"`。

## 加元件

1. 跑 `yes n | pnpm --filter web exec shadcn add <元件>`。一律答不要：它問要不要蓋掉已經有的，那些都改過。沒人回答時它什麼都不加，還是回成功，所以要確認檔案真的在。
2. 跑 `pnpm --filter web exec biome check --write .`，把給人看的英文改成中文，再改到 lint 通過。
3. 看 `pnpm-workspace.yaml`：它會自己加套件，多了沒列過的，先問使用者要不要留。
