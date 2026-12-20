# 精簡 G 實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL：用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐 task 執行；步驟用 `- [ ]` 追蹤。

**Goal：** 執行 `docs/2026-12-12-slim-and-real-design.md` §G（2026-12-17 精簡版）：把每個系統都會用到的固定做法寫進 stack 模板，用測試或 lint 把關。

**Architecture：** 分段做。每段：改 stack 模組 → `node scripts/real-run.ts` 兩個 core＋web 全綠 → 派 subagent 審查 → commit。本文件寫全部路線；各段開工時才展開細部 task，因為各段要新增的套件得先給使用者確認，寫法也要等實機跑過才定得下來（設計文件 2026-12-17 進度）。已完成的段只留之後還用得到的事：結果記在設計文件的進度，細部與探測紀錄在 git 歷史（`56407e4` 版的這份文件）。

**Tech Stack：** Node 26 直跑 TypeScript（`node --test`）、Docker、just；stack 模組 `stacks/`。

**Spec：** `docs/2026-12-12-slim-and-real-design.md` §G（含 2026-12-17 進度的三個翻案、套件清單與規範瘦身）、§H（real-run 也是升級的驗證）；`docs/重構計畫.md` §3.6、§4.1、§7。

## Global Constraints

- 只依 `docs/` 的定案做；需求問題用選擇題問使用者（背景＋推薦），技術問題自己決定。
- 檔名 ASCII；script 一律 TS、Node 直跑。
- 版本一律寫精確版號；新增套件動手前先列給使用者確認。
- 模板註解只在「不寫會被改壞」的地方留一行原因。
- 規則搬進模板（lint、測試、骨架）後，同時從 stack 規範刪掉。
- 每段的閘門：靜態（`node --test "scripts/*.test.ts" "skills/gherkin-and-dsl/scripts/*.test.ts"`、`node scripts/check-skills.ts`、`node scripts/check-registry.ts`）＋ `node scripts/real-run.ts` 全綠 → subagent 審查 → commit 到本機 `main` → push（使用者 2026-12-18 決定：每段 commit 後直接 push）。

## 路線

| 段 | 內容（設計文件） | 要先給使用者確認的套件 | 狀態 |
| --- | --- | --- | --- |
| ⓪ | `scripts/real-run.ts`（§G ⓪） | 無 | 完成 `debabbb` |
| 1 | 規範瘦身＋lint 補強（2026-12-17 進度、§D） | 無 | 完成 `5e2de7f` |
| 2 | ① 錯誤、追蹤與維運 | 無 | 完成 `614aa58` |
| 3 | ② 設定與時間 | `Microsoft.Extensions.TimeProvider.Testing`、`Microsoft.CodeAnalysis.BannedApiAnalyzers` | 完成 `b646835` |
| 4 | ③ 資料存取（`version` 只給契約有 PUT 的表） | `EFCore.NamingConventions` | 完成 `7b9d3c6`、`56407e4` |
| 5 | ④ 契約慣例（body 回歸自然語意）＋ real-run 的固定探測。探測檔要在 init 之後加進專案：先 commit 它，或在加之前就驗完 git，否則 git 檢查必紅 | 無 | 完成；確認審查的後續修正（Task 5.8）與共用層與語言（Task 5.9）完成；接著修 5.8 驗證時另外發現的兩件 |
| 6 | 登入預留：core 只驗 JWT Bearer，測試用對稱 dev key 簽假 token；401／403 的固定出口。endpoint 若預設要驗章，第 5 段的探測要跟著帶 dev token | .NET 的 `Microsoft.AspNetCore.Authentication.JwtBearer` | |
| 7 | ⑤ web | 表單套件（推薦 TanStack Form）；TanStack Query 已在 catalog | |

表中的套件使用者 2026-12-18 已一次確認（表單用 TanStack Form）；實作時發現用不到的就不加，並回報。

順序的理由：①～⑤ 照設計文件的相依（③ 的時間欄位要 ② 的時鐘、③④ 的 409 要 ① 的錯誤格式、⑤ 要 ①②④ 與登入的出口）。

## 段 5：④ 契約慣例＋real-run 的固定探測

照設計文件 §G ④ 與 ⓪ 做，不加套件。2026-12-19 另一個 session 對照設計文件審了這段的計畫，使用者選擇納入它的修正後開工（由那個 session 轉達）；下面已含那些修正。

決定（技術）：
- **順序**：先看產生的程式（5.1）→ 契約規則（5.2）→ 探測，先看它紅在哪（5.3）→ 兩個 core 逐項修到綠（5.4、5.5）。探測最後才寫的話，探測寫錯、沒打到那條路也會直接綠，看不出來。
- **探測只寫一份**：
  - 契約、要送的輸入與預期結果，兩個 core 共用，放 `scripts/probe/`。各 core 只在自己的 stack 模組放實作（`stacks/core/<id>/probe/`：資料表與 endpoint，照 /build 的寫法），不進產品專案。`docs/adding-a-stack.md` 補「新的 core 要附探測的實作」。
  - real-run 的順序：init → 比對第一個 commit → 加探測檔、`just migration probe` → commit → `just check` → git 乾淨 → `just core-for-tests` 起 core，對 port 5100 送輸入、比對結果 → 停掉它 → 收掉 Docker。init 已在空專案跑過每項檢查，`just check` 只在加了探測之後跑一次。
- **.NET 的把關**（設計文件 §G「.NET 擋用法的機制」）：
  - `Results` 由 `BannedSymbols.txt` 禁，回應一律用 `TypedResults`；骨架的 `/health`、`/health/ready` 先改。
  - 架構測試只讀 endpoint 的中繼資料：request body 與宣告的回應型別都必須是契約產生的，沒宣告回應型別也算失敗。
  - query／path 參數走 minimal API 的 binding（TryParse），不經 JSON 的轉換器：只修 JSON 的話，`?status=99`、`?from=…+08:00` 照樣漏，兩條路都要修。
  - `nswag.json` 的 `dateType` 改 `System.DateOnly`，`BannedSymbols.txt` 接著禁 `DateTimeOffset.Parse`（第 4 段留下的，見下）。
- **Hono 的把關**：
  - lint 擋 features 引用 `zod`；path／query 的轉型由模板做，features 不再自己寫。
  - 回應只能經模板的寫法送出：過契約的 response schema，契約沒列的欄位去掉。lint 擋 features 直接用 `c.json`／`c.body`／`c.text`，照輸入那條（features 只能讀 `c.req.valid()`）的做法。
- **分頁**：兩個 core 各提供共用的輸入型別（轉型與上限）與回應格式，排序最後自動加主鍵。
- **契約規則**（`redocly.yaml`）：文字的長度上限、`minLength: 1`、單行文字的 pattern；陣列上限；數字的上下限、整數的 `format`、int64 的上限；id 的 `format: uuid`；狀態碼只用清單內的（業務拒絕只有 400、404、409）。另擋 PATCH operation：CORS 拿掉 PATCH 後，契約若寫了 PATCH，core 的測試照綠，要到 web 才以 CORS 錯誤紅，而修法在受保護的檔案裡。
- **看了產出才決定**（5.1）：
  - 分頁回應用 `allOf`，還是每個 API 寫完整形狀（設計文件 ④：`allOf` 的產出太囉嗦就用後者，再用 Redocly 規則檢查格式一致）。
  - NSwag 產的每個 DTO 都帶 `[JsonExtensionData] AdditionalProperties`：放進去的內容會照樣送出，.NET 的「回應只帶契約欄位」光靠型別保證不了。拿掉它的做法（例如契約寫 `additionalProperties: false`）可能讓 hey-api 產生 strict 的 Zod，Hono 的回應就從「去掉多的欄位」變成「報錯」，兩邊一起看。

### Task 5.1：產生的程式

- [x] 一次性探測：照慣例寫一份契約（三級長度與 pattern、數字的上下限、int32／int64、小數、列舉、uuid、date-time、date、選填、nullable、物件陣列、`version`、兩種分頁回應，`additionalProperties: false` 寫與不寫各一），看 NSwag 與 hey-api（型別與 Zod）的產出：int64 的型別、列舉的轉換器（全域還是寫在屬性上）、`dateType` 改了之後的日期、`AdditionalProperties`、Zod 遇到 `additionalProperties: false` 會不會變 strict、`allOf` 的產出。
  - 結果（hey-api 0.99.0）：
    - int64 的 TS 型別是 `number`，Zod 卻是 `z.coerce.bigint()`：handler 拿到 BigInt，回應過 schema 後 `JSON.stringify` 直接丟錯。zod plugin 的 `$resolvers.number` 讓 int64 照一般整數產（`z.int()`，上下限照寫；契約的 int64 本來就不超過 2^53−1）。
    - `additionalProperties: false` 不改變 Zod：一樣是 `z.object`，去掉多的欄位。
    - query 的整數與布林沒有轉型（已知）；`allOf` 產生 `zPage.and(…)`、TS 的交集型別。
  - 結果（NSwag 14.8）：
    - 寫了 `additionalProperties: false` 就沒有 `AdditionalProperties` 的袋子。
    - `allOf` 變成繼承：袋子跑到共用的基底，要拿掉就得在基底也寫 `additionalProperties: false`，照 JSON Schema 的語意這樣兩部分互斥、整個型別什麼都不收。所以**分頁回應每個 API 寫完整形狀**，由規則檢查格式一致（5.2）。
    - 列舉：每個屬性上都有 `[JsonConverter(typeof(JsonStringEnumConverter<T>))]`，收數字，而且送出的是 C# 名稱（`Active`）而不是契約的字串（`active`）：STJ 不看 NSwag 寫的 `EnumMember`。由 .NET 的基礎設施修（5.4）。
    - `dateType: System.DateOnly` 之後日期是 `DateOnly`，不再產生 converter（產生的程式裡沒有 `DateTimeOffset.Parse`）。
    - 必填的數字、日期、列舉沒送時是預設值（0、0001-01-01、第一個列舉值），照樣收下；選填的 uuid 是不可為 null 的 `Guid`。改開 `useRequiredKeyword`（STJ 遇到缺必填欄位就失敗，編譯器也要求回應填齊每個必填欄位）、`generateOptionalPropertiesAsNullable` 與 `generateNullableReferenceTypes`（選填與 nullable 的型別都帶 `?`）。

### Task 5.2：契約規則

- [x] `redocly.yaml` 的規則；骨架契約自己的 `Health`、`ProblemDetails` 照規則補齊或豁免。
  - 結果：十五條設定式規則（文字的長度上限與 `minLength`、單行文字的 pattern、陣列上限、數字的上下限、整數的 `format`、int64 的上下限、id 的 uuid（屬性與參數各一）、物件寫 `additionalProperties: false`、狀態碼清單、不准 PATCH）；分頁要同時看參數與回應，設定式規則做不到，寫成 `tools/contract-rules.ts` 外掛（Redocly 2.94 在 Node 26 直接載入 TS），單元測試在 `scripts/contract-rules.test.ts`。
  - 長度只檢查有寫、不檢查在不在階梯上：設計文件允許其他值，原因寫在欄位旁，lint 判斷不了原因。int64 的上限用正則（16 位以上只能是 2^53−1 本身）。名稱是 `id`／`…Id` 的欄位寫了 pattern 就不必是 uuid（別的系統的編號、追蹤編號）。
  - `Health`、`ProblemDetails` 照規則補齊：`status` 改成列舉 `[ok]`，物件都寫 `additionalProperties: false`（NSwag 的型別也就沒有袋子）。
- [x] 一次性探測：每條規則各放一個違規，`just lint-contracts` 紅在對的規則；照慣例寫的不紅。
  - 結果：骨架契約與探測契約都綠；違規契約 21 個錯誤，每條規則都紅在對的位置，巢狀的物件也抓到。Redocly 2.94 不認 `undefined` 這個 assertion，改寫 `defined: false`；`where` 指到主體自己的節點時，主體的 `matchParentKeys` 會失效，要在 `where` 再寫一次。

### Task 5.3：探測

- [x] `scripts/probe/`（契約、輸入與預期）、兩個 core 的實作、real-run 的新順序；`scripts/` 的單元測試。
  - 探測的契約照 api-plan 的拆檔寫（`groups/probe.yaml`、`components/schemas/probe.yaml`，元件檔裡用 `#/…` 互相參照），測的就是 /specify 產出的檔案結構。
  - 發現：NSwag 14.8 讀不了拆檔的契約（`groups/` 裡的 `../components/…`、元件檔裡的 `#/…` 都從根檔的目錄找，解析失敗），產品契約一拆檔 .NET 就 build 不起來；骨架契約沒有 groups，real-run 一直沒抓到。hey-api 讀得了，但型別名稱帶檔名（今天的骨架就產生 `SharedHealth`，`Health` 只是別名）。修法：兩邊都讀 `redocly bundle` 打包的單一檔（Redocly 本來就在 frame）。.NET 在 NSwag 的 target 裡先打包到 `obj/`，契約一改 `dotnet build` 照樣重產；contracts 套件的 `generate` 先打包到 `dist/openapi.yaml`。
  - 產生的程式先照 5.1 的結果改（NSwag 四個設定、hey-api 的 int64），探測的實作照改好的型別寫：不先改的話兩個 core 都停在編譯，看不到 HTTP 這層的紅。
- [x] 輸入（設計文件 ④ 的實機項目）：
  - 要回 400：超長、空字串、只有空白、前後有空白的單行文字；`limit=101`；超出範圍的整數與小數；契約沒列的列舉值（含數字）；格式錯的 id；沒帶時區或帶偏移的時間。列表 API 的 query 也送一次時間與列舉。
  - 要照收：選填欄位不送、`nullable` 欄位送 null。
  - 版本對不上的 PUT 回 409，資料沒被改。
  - 欄位錯誤的 key 是契約的路徑（例如 `items[0].name`）；回應不帶契約沒列的欄位。
- [x] 修之前先跑一次，記下每個 core 紅在哪些項目（d34、h29 加上探測後直接起 core 送）。
  - Hono（17 項）：400、404、409 全對。紅的只有回應：帶出契約沒列的 `internalNote`；沒值的選填欄位送 `null`；PUT 沒送選填欄位時沒清掉（Drizzle 的 `set` 跳過 `undefined`，照 hono-api.md 把 body 直接傳給 `updateVersioned` 就會漏）。
  - .NET（64 項）：
    - JSON 解析失敗（缺必填、超出 int32、不是整數、沒列的列舉值、不存在的日期、缺 `version`）回 400 但沒有 `errors`；path 的 id 格式錯、query 的 `limit=ten`、`status=paused` 也一樣。
    - 列舉：body 收大小寫不同的 C# 名稱與數字；query 收數字，卻拒絕契約自己的值（`status=archived`：minimal API 照 C# 名稱、分大小寫比對）；送出的是 C# 名稱（`Active`，`/health` 也是 `Ok`）。
    - 時間：body 沒帶時區或帶偏移回 500（Npgsql 拒絕）；query 沒帶時區的照收、帶偏移的 500；送出的時間是 `+00:00`，不是 `Z`。
    - 沒值的選填欄位送 `null`。
    - 新增回應裡的時間有 7 位小數（記憶體裡的值），讀回來是 6 位（PostgreSQL 存到微秒）。

### Task 5.4：.NET

- [x] 照 5.3 紅的項目修：列舉只收列出的字串、時間只收 `Z`（JSON 與 query／path 都要）、`dateType`、`BannedSymbols.txt`（`Results`、`DateTimeOffset.Parse`）、`TypedResults` 與架構測試、分頁、CORS 拿掉 PATCH、`AdditionalProperties`（照 5.1 的決定）。
  - 結果（`Infrastructure/Http/`）：
    - body：`ContractJson` 只對 `Generated` 的型別生效：列舉只收、只送契約的字串（讀 NSwag 寫的 `[EnumMember]`），時間只收 `Z`、送出到微秒，選填沒值不送。STJ 的 `required` 缺欄位時只在錯誤訊息裡列出名稱，改成記下收到的欄位，缺的逐一標出路徑（`lines[0].name`）。
    - 讀不懂的 body 與參數：開 `ThrowOnBadRequest`（不開的話 Production 只回沒有 body 的 400），`AppExceptionHandler` 從 `JsonException` 的路徑標出欄位。
    - path／query：minimal API 的 binding 照 C# 名稱、分大小寫比對列舉，還收數字，時間照伺服器的時區解讀。`ContractParameters` middleware 先照契約檢查每個參數，列舉改寫成 C# 名稱再交給 binding。
    - `BannedSymbols.txt`：`Results`、`[AsParameters]`（參數逐一寫出來，middleware 才看得到）、`DateTimeOffset`／`DateTime` 的 `Parse`／`TryParse`。BannedApiAnalyzers 要寫出完整的 overload，只寫方法名稱什麼都不擋（實測）。
    - `EndpointContractTests`：endpoint 讀的 body、宣告的 2xx 回應都要是契約型別，沒宣告回應也算失敗；改成回 entity、回 `IResult` 各試一次，都紅在對的訊息。
    - 分頁：`Paging`（`BindAsync` 驗 `limit`／`offset`、給預設值；`ReadAsync` 排序最後加 id，回這一頁與總筆數）。`AdditionalProperties`：契約規則要求 `additionalProperties: false`（5.2），NSwag 不再產生。
    - 探測全綠（原本 64 項紅），`just check` 綠。

### Task 5.5：Hono

- [x] 照 5.3 紅的項目修：回應的寫法與 lint、features 不引用 `zod`、path／query 轉型、分頁、CORS 拿掉 PATCH。
  - 結果：
    - 回應：`respond(c, schema, value)`／`noContent(c)`（`infrastructure/http/respond.ts`）過契約的 response schema：契約沒列的欄位去掉、`Date` 轉成時間字串、選填欄位是 null 就不送。features 直接用 `c.json`／`body`／`text`／`html`／`newResponse`、`new Response` 由 lint 擋。
    - features 引用 `zod` 由 lint 擋：`patterns.group: ['zod']` 連 `@<專案>/contracts/zod` 也比對到，改用 `regex: '^zod(/|$)'`。
    - path／query：`validate('query' | 'param', …)` 照 schema 把數字、布林的字串轉過去再驗證。
    - PUT：`replacement(schema)` 把沒送的選填欄位補成 null，存檔時清掉；PUT 的 JSON 沒經 `replacement` 由 lint 擋。
    - 分頁：`readPage(db, table, query, { where, orderBy })`，排序最後加主鍵，總筆數一起查。
    - lint 各放一個違規，5 個都紅在對的規則；探測全綠（原本 17 項紅），`just check` 綠。

### Task 5.6：規範與文件

- [x] `dotnet-api.md`、`hono-api.md`、`security.md` §4、techstack 模板（補 cursor 格式的說明）、`adding-a-stack.md`；設計文件 ④ 的條文對齊（`Results.*` 改由 build 擋），記下進度。
  - 結果：兩份規範補上回應、參數、分頁與 PUT 的寫法；`security.md` §4 拿掉 PATCH、§5 加「回應只送契約列出的欄位」；techstack 模板補 cursor 格式（第一個需要的功能出現時再加程式與契約規則）；`adding-a-stack.md` 加 `probe/` 與「照契約收送」的合格條件。
- [x] 2026-12-19 另一個 session 對照 `重構計畫.md` §1.1（rules/ 只留工具抓不到的高槓桿經驗）與 §2（反目標：要手動同步的重複文件）檢查現況，使用者選擇這次就改（由那個 session 轉達）：
  - 起因：G 期間兩份 core 規範的「模板已內建」表各多了 4 列（`hono-api.md` 11→15、`dotnet-api.md` 7→11），多半在講模板內部怎麼做。AI 寫功能用不到，卻多一份要和程式同步的；G0–G4 審查抓到的 `csharp.md` 和程式對不上就是這樣來的。
  - 兩份表每項縮成一行：模板已做什麼、在哪個受保護的檔案，功能裡不要再做；模板內部的細節刪掉。表裡寫功能要照做的（回應預設 `no-store`、能快取的自己設 `Cache-Control` 等），「/build 產出時必須遵守」還沒有的就搬過去。
  - 原則記進設計文件開頭，第 6、7 段與 C 的規範照寫。
  - 結果：兩份表改成「模板已做」清單，每項一行（Hono 15 列→10 行、.NET 11 列→8 行）。搬進「/build 產出時必須遵守」的：能快取的回應自己設 `Cache-Control`（兩個 core）、Hono 錯誤回應要帶標頭時先 `c.header` 再 `problemResponse`（不丟 `HTTPException`）。Hono 地雷的「path／query 要轉型」刪掉（模板做了），.NET 的 NSwag 那條刪掉打包的原因（`Api.csproj` 的註解已寫）、資料夾結構不再引用設計文件（產品專案沒有它）。列受保護的檔案時發現漏了：.NET 的 `Api/Infrastructure/Http/**`、Hono 的 `src/infrastructure/db/paging.ts`，已加進 `protected`。

### Task 5.6b：G0–G4 審查的修正

2026-12-19 另一個 session 審了 debabbb~1..7d5839e（G0–G4 加清理），使用者選擇併進這段一起修（由那個 session 轉達）：
- [x] `csharp.md` 與 `dotnet-api.md` 對資料表時間的說法相反：csharp.md 的原則（第 12 行）與範例把 `CreatedAt` 寫成 `required … init`、由 slice 用 `TimeProvider` 賦值，沒有 `UpdatedAt`、`Version`；dotnet-api.md 說存檔時由 `RowStamps` 填、slice 不寫。改成照 dotnet-api.md：這幾個欄位不寫 `required`，範例補上 `UpdatedAt`（有 PUT 的表再加 `Version`），說明改成「由 `RowStamps` 在存檔時填，slice 不寫」，原則排除這幾個欄位。
- [x] Hono 的 `tests/smoke/health.steps.ts`「資料庫連不上」另建 app 時傳了 `systemClock`：`setRowClock` 改的是整個程序共用的時鐘，同一個 scenario 之後寫的資料會拿到真實時間。改傳 `this.clock`；`hono-api.md` 註明 row 的時鐘整個程序一份。
- [x] `.claude/skills/upgrade-stacks/SKILL.md` 第 49 行說 real-run「含固定探測（G⓪／G④）」：加了探測後確認寫法與引用對得上。
  - 改成指向 `scripts/probe/`，說明它檢查什麼。
- [x] real-run 的專案每個 core 只留最新一個（`/upgrade-stacks` 的步驟 1–2 只用最新建的）；使用者也同意一次清掉 `%TEMP%\sfr` 現有的舊專案與舊 log，每個 core 留最新一個。Docker 的 `real-run-dotnet_db-data`、`real-run-hono_db-data` 兩個 volume 不是現在的 real-run 建的，不動。
  - 結果：real-run 每建一個新專案，就刪掉同一個 core 較舊的專案與 log（`olderRuns`，有單元測試）。專案以 core 的開頭字母命名，之後加一個同字母開頭的 core（例如 `deno`）會互刪專案，所以 real-run 遇到就先停下（`sharedLetters`）。一次清理先列出再刪：刪掉 120 項（d7～d33、h6～h28 的專案，含 d9c、d9n，與它們的 log、輸出），留 d34、h29。`jx`、`r1`、`r3`、`r4`、`r6`、四個 `h9-*.bak`、兩個 `*-guard.ts` 共 11 項是 12-13 的手動實驗、不是 real-run 的專案或 log，沒動。兩個 volume 沒動。

### Task 5.7：收尾

- [x] 靜態＋real-run 全綠 → subagent 審查 → 修完 commit → push。使用者 2026-12-19 說轉達的那個 session 是守住使用者意圖的審查者，它的提議可以照做：照 2026-12-18 的決定，commit 後直接 push，不另外確認。
- [x] 靜態全綠（69 項）；real-run 兩個 core 全綠（d35、h30，探測全過）。
- [x] subagent 審查（2026-12-19）：10 項，總評「修完要再審」。逐項查證都屬實（讀程式；d35 實測：query 參數掛 `[Range]`／`[StringLength]` 會被 `AddValidation` 驗，`lines: [null]` 回 500）。使用者選 A：
  - 修：`csharp.md` 的端點範例還是 `Task<IResult>`（1）；架構測試再看 handler 的回傳型別，`.Produces<T>()` 騙不過（2）；.NET 的 path／query 照契約驗上下限、長度、pattern，認不得的型別報錯，探測加一個有上下限的 query 參數（3）；陣列的 `null` 元素回 400（4）；`nswag.json`、`openapi-ts.config.ts` 受保護（5）；GET 的列表一律用分頁的形狀（6）；測試送契約型別用和 server 同設定的 JSON（7）；規範照實寫時間字串的解析（9）；`hono-api.md`、`csharp.md` 跟上（10）。
  - 陣列元素只能是物件、列舉或有格式的字串（契約規則）：.NET 產生的型別掛不了元素的長度與 pattern。
  - CLAUDE.md 的「驗證」補一句：固定探測，每個 core 只留最新的專案。
  - 資料庫的列舉（8）：.NET 存 C# 名稱，DBML 寫契約的值。第 5 段之後緊接著做（見下方「第 5 段之後緊接著做」）。
  - 結果：
    - 架構測試讀 handler 宣告的回傳型別，`Results<…>` 的每個結果都要宣告回應。`JsonHttpResult<T>` 這類泛型結果不把 T 寫進中繼資料，改查 T 是不是契約型別（實測：原本回 `JsonHttpResult<ProbeItemRow>` 照綠）。
    - 陣列的 `null` 元素：`ContractJson` 和缺欄位一起標出路徑（`lines[0]`），探測加一項。
    - 陣列元素的規則（`contract/request-arrays`）只看請求的 body：回應由 server 產生，照契約的型別與 schema 送出。
    - 規範：csharp.md 的範例回 `Task<Created<Item>>`、驗證表照實寫；dotnet-api.md 寫明步驟用 `ContractJson.Options` 收送、時間字串只用 `ContractTime.TryParse`。
- [x] 使用者同時要求（2026-12-19）：可以調整的參數（例如每頁上限 100）不要寫死，抽到外部管理。使用者選的做法：
  - API 的限制放在契約：骨架契約加共用參數 `Limit`、`Offset`（`components/parameters.yaml`），每頁的預設與上限只寫在那裡，列表 API 都引用它們。不另開 config 檔：契約本來就要寫出上限（前端與 Hono 都照它），另開一份就多一個要同步的地方。契約規則改成檢查列表引用共用參數，規則程式裡不寫數字。
  - .NET 在執行時讀打包進程式的契約，照它驗 path／query（上下限、長度、pattern、列舉、格式），沒帶的參數補契約的預設值；`Paging` 不再有數字。取代審查第 3 項原本「上下限抄成參數上的屬性」：抄一份就是寫死。架構測試再查每個 endpoint 都在契約裡、參數的名稱與型別和契約一致。
  - 執行環境的設定走環境變數（照 `BODY_LIMIT_BYTES`）：兩個 core 的 `REQUEST_TIMEOUT_SECONDS`、Hono 資料庫的等連線與查詢逾時；有預設值，不合法就拒絕啟動。HSTS、CORS 預檢的時間是資安基線定的值，readiness 的重用時間、限流以秒為單位是內部做法，照舊。
  - 結果：
    - 契約：骨架加 `components/parameters.yaml` 的 `Limit`（1～100，預設 20）與 `Offset`。`contract/paging` 要求列表 `$ref` 它們（照 `$ref` 一路解析到底，api-plan 在根檔列 `components.parameters` 的寫法也過），`items` 的 `maxItems` 等於 `Limit` 的上限，預設值在上下限之間；規則裡沒有數字。GET 的 200 回陣列也報錯。
    - .NET：`Api.csproj` 打包的 `obj/contract.json` 給 NSwag 讀，也嵌進程式。`Contract.cs` 找出 endpoint 對應的 operation，`ContractParameters` 照它檢查 path／query（型別、範圍、長度、pattern、列舉、uuid、日期、時間、重複的值）並補預設值；`Paging` 沒有數字。架構測試另查每個 endpoint 都在契約裡、參數的名稱與型別和契約一致、沒有預設值的選填參數可為 null、認不得的型別。
    - 逾時：兩個 core 的 `REQUEST_TIMEOUT_SECONDS`，Hono 的 `DATABASE_CONNECT_TIMEOUT_SECONDS`、`DATABASE_QUERY_TIMEOUT_SECONDS`。上限一天（86400）：超過計時器的上限（.NET 約 49 天、Node 約 24.8 天）時，每個請求都會失敗或立刻逾時。
    - 探測：列表多兩個 query 篩選（有上下限的整數 `minQuantity`、文字 `name`）；錯的 query 加重複的 `limit`、超出範圍的整數、空字串／前後空白／結尾換行／超長的文字。
- [x] 靜態全綠（76 項）；real-run 兩個 core 全綠（d36、h31）：探測 21 個錯的 body、15 個錯的 query 都回 400、欄位對，列表與篩選都對。
- [x] 確認審查（2026-12-19）：每項修正都做到、沒弄壞既有的東西，總評「可以 commit」。另提 8 項（2 項應修、6 項小事），逐項查證都屬實，查證時再找到一項同類的（ESLint 的 bulk suppressions）。三個問題的答案：api-plan 拆檔的各種寫法 `contract/paging` 都過，沒有警告與衝突；query 的陣列兩個 core 都驗對；產品程式沒有寫死的可調參數，只剩探測。使用者選 A：第 5 項先修，commit、push 第 5 段；其餘見 Task 5.8，另一個 commit。
  - 第 5 項（csharp.md 的範例用了 `CreateItemResult` 沒有的 `Quantity`，`Item` 同時是 entity 與契約型別）：`CreateItemResult` 補 `Quantity`，資料表的 entity 改名 `ItemRow`（探測的 `ProbeItemRow` 也是這樣），規範寫明 entity 以 `Row` 結尾、和契約型別分開。

### Task 5.8：確認審查的後續修正

確認審查另提的項目，使用者選擇在第 5 段的 commit 之後另一個 commit 修（2026-12-19）：
- [x] 架構測試照契約比對每個 endpoint 自己的型別：body 與每個 2xx 回應，都要是契約為這個 operation、這個狀態碼寫的 schema。現在只查「是契約型別」：列表回 `List<ProbeItem>` 而不是 `ProbeItemPage`、回欄位較多的契約型別都照綠。Features 的 handler 不收 `HttpContext`、`HttpRequest`：自己讀 body 就繞過所有檢查（G0–G4 就有）。`HttpResponse` 可以（標頭、cookie），dotnet-api.md 的 cookie 範例改用它。
- [x] 請求裡的物件都要列出欄位：map（`additionalProperties` 是 schema）與沒寫 `properties` 的物件，.NET 都不檢查內容，改用物件陣列（契約規則）。
- [x] route constraint（`{id:guid}`）讓格式錯的 id 回 404：架構測試擋。
- [x] 時間字串：`BannedSymbols.txt` 補 span 多載與 `ParseExact`（`TryParseExact` 是 `ContractTime` 自己用的，不禁）；規範照實寫禁了哪些。
- [x] 參數不寫 `style`／`explode`（契約規則）：`explode: false` 時 `tags=a,b` 被兩個 core 當成一個值。
- [x] 探測的每頁預設與上限改從專案的契約讀（現在寫死 20／100／101）。
- [x] 會關掉檢查的指令先問使用者：`redocly lint --generate-ignore-file`（Redocly 每次紅都提示它，寫進受保護的忽略檔）；ESLint 的 `--suppress-all`、`--suppress-rule`、`--suppressions-location`（`eslint-suppressions.json` 之後每次 lint 都套用），這個檔也受保護。
- [x] 每項先確認會紅；靜態＋real-run 全綠 → commit → push。
  - 結果：
    - 架構測試：endpoint 讀的 body、每個 2xx 回應都比對契約為這個 operation 與狀態碼寫的 schema，回傳不是 `IResult` 的也算。比對靠名稱：新規則 `rule/named-bodies` 要求 JSON body 引用 `components/schemas` 裡有名字的 schema，NSwag 照它替型別命名。handler 收 `HttpContext`、`HttpRequest` 報錯；route 參數寫了 constraint、預設值、`?` 或 `*` 也報錯。
    - 契約規則：`contract/request-arrays` 改名 `contract/request-bodies`，多查請求裡的物件都列出欄位（`allOf` 這類組合看各部分）；`rule/parameter-style` 擋 `style`、`explode`。
    - `BannedSymbols.txt` 補 span 多載、`ParseExact`、`DateTime.TryParseExact` 與 `Convert.ToDateTime`。
    - 探測：real-run 打包專案的契約，從列表的 `limit` 讀每頁的預設與上限。
    - frame 加 `protectedCommands`（四個旗標），init 和加套件的指令一樣寫成 Bash 與 PowerShell 的 `ask`；`**/eslint-suppressions.json` 受保護。`--suppressions-location` 要在寫入與之後每次執行都帶上才有作用（ESLint 文件），專案的 lint 指令在受保護的檔案裡，照清單一起擋。
    - 確認會紅（d37）：架構測試一次放 8 種違規（列表回 `List<ProbeItem>`、新增讀 `ProbeItemChange` 又回 `ProbeItemPage`、PUT 多一個契約沒寫的 202、`{id:guid}`、收 `HttpContext`、收 `HttpRequest`），每種都紅在對的訊息，同時收 `HttpResponse` 的照綠；7 種解析時間的寫法 build 都失敗（RS0030），`DateTimeOffset.TryParseExact` 照過；契約放 map、沒列欄位的物件、`style`／`explode`、沒命名的回應 body，各紅在對的規則；契約的每頁改成 10／50，探測照它跑全過，換回寫死的 20／100 則列表回 400。
    - 靜態全綠（79 項）；real-run 兩個 core 全綠（d37、h32）。
- [ ] 驗證時另外發現，待使用者決定：
  - 參數用 `content` 而不是 `schema` 寫，契約 lint 照過；.NET 的 `Contract.ParametersOf` 讀不到 `schema` 就丟例外：那個 endpoint 每個請求都回 500，架構測試也以例外失敗，而不是說明。
  - `rule/integer-format` 的 `where` 少了 `defined: true`：沒寫 `type` 的 schema（`{}`、只寫 `enum`、`nullable` 加 `allOf` 的引用）都報「整數要寫 format」，訊息誤導。可為 null 的引用怎麼寫，techstack.md 的慣例也沒寫：照 Redocly 要求補上 `type` 之後，物件的引用能過，列舉的引用（`type: string`）被文字長度的規則擋。
  - 排在 Task 5.9 之後；動手前把修法列給使用者確認。

### Task 5.9：共用層與語言（使用者 2026-12-20 決定，見 `重構計畫.md` §7「共用層與 stack 的分工」）

`stacks/frame/` 改成共用層 `stacks/shared/`，依領域分資料夾；語言的規範與設定搬進 `shared/languages/<語言>/`。建出來的專案檔案位置不變（只有下面兩處設定檔拆開），檢查一條都不少。

- [x] 搬檔：`project`（package.json、pnpm-workspace.yaml、justfile、.gitattributes、.gitignore、constitution、techstack.md 範本、npm 版本來源）、`languages/typescript`（typescript.md、eslint-config、tsconfig、shared，加上根目錄的 biome.json）、`languages/csharp`（csharp.md、根目錄的 `.editorconfig`）、`contract`（契約骨架、redocly 設定、contract-rules.ts、packages/contracts）、`security`（security.md）、`baseline`（specs/baseline/）、`database`（compose.yaml、migration-report.ts、Docker 版本來源）。
- [x] registry：每個領域自己的定義（工具、版本來源、placeholder、fill、install、verify、audit、受保護的檔案與指令、ignore、用到的語言、techstack 的工具鏈列），全部欄位選填；stack 加 `languages`。init 照 stack 與領域宣告的語言複製；check-registry 跟著改（catalog 的每個名稱只在一個 fill、受保護的 glob 對得到檔案、基線只在共用層）。
- [x] 版本：共用層的 npm 版本搬進各領域的 `CATALOG` fill（TypeScript 的工具鏈在 `languages/typescript`、Redocly 與 hey-api、Zod 在 `contract`、pg 在 `database`）；`pnpm-workspace.yaml` 只留設定與 placeholder。
- [x] Biome：規則放根目錄的 biome.json（`languages/typescript`），兩個 stack 的 biome.json 只寫 `"extends": "//"`、掃描範圍，web 另加 Tailwind 的 CSS 設定。
- [x] `.editorconfig`：C# 的命名與寫法搬到根目錄那份（`root = true`，只有 `[*.cs]`）；dotnet 的只留 `[*]` 排版、ASP.NET Core 的 ConfigureAwait 與指到骨架路徑的幾段，不再 `root = true`。`SuppressionTests` 加查 slot 與專案根目錄之間的資料夾沒有 `.editorconfig`；`**/.editorconfig`、`**/.globalconfig` 改由 `languages/csharp` 從專案根目錄保護。
- [x] 規範：typescript.md 拿掉 cucumber 的範例、Next 的 default export 與 Route Handler（移到 nextjs-web.md）；csharp.md 只留 C# 本身，Minimal API、例外與對照表、輸入驗證、EF Core、entity、`ConfigureAwait`、架構測試與 `BannedSymbols.txt` 擋的項目移到 dotnet-api.md；hono-api.md 刪掉照抄的「Node 直接執行 TS」四條；security.md 的「Route Handler」改成 BFF 的說法。
- [x] 文件：CLAUDE.md、`adding-a-stack.md`（宣告語言；TS stack 的 Biome 繼承根目錄那份；C# stack 要在 build 時強制 `.editorconfig` 的規則）、upgrade-stacks skill 的版本位置。
- [x] 靜態＋real-run 全綠；確認還會紅：Hono 的命名、web 的檔名、C# 私有欄位沒加底線。→ commit。
- 結果：
  - 每個領域一個選填的 `module.ts`（`ModuleDefinition`），registry 的 `loadShared` 依名稱載入領域、再載入語言，檢查宣告的語言存在、placeholder 只有一個領域宣告、fill 只填有人宣告的 placeholder、techstack 範本恰好一份；`modulesFor` 給一個專案：所有領域，加上領域與 stack 宣告的語言。stack 的 `languages` 必填、要是 `shared/languages/` 裡的資料夾。
  - `tools/**` 整個資料夾仍由 `project` 保護（檢查工具放這裡，不論哪個領域帶來的），contract 與 database 不另列。
  - check-registry：manifest 的 `catalog:` 只能用「這個檔案所在的專案一定有」的 fill（領域的檔案：所有領域與它們的語言；stack 的：它會拿到的領域與語言，加上自己的）；同一個名稱不能在兩個領域，stack 不能重列領域已有的；領域的受保護 glob 對每個組出來的專案的檔案比對（有專案組不起來時先不比，免得連帶誤報）；語言一定要有規範。
  - 專案裡的位置不變：規範在 `.claude/rules/`（csharp.md 只到用 C# 的專案，`paths: **/*.cs`）；hono 專案沒有根目錄的 `.editorconfig`；catalog 的內容和之前一樣，只是順序變成各領域、再各 stack。
  - 靜態全綠（80 項）、check-skills 0、check-registry OK；real-run 兩個 core 全綠含探測（d38、h33）。
  - 確認會紅（d38、h33）：Hono 的 snake_case 變數（useNamingConvention，規則來自根目錄的 biome.json）、web 的檔名（useFilenamingConvention）、C# 私有欄位沒加底線（IDE1006，規則只在根目錄的 `.editorconfig`）、slot 與專案根目錄之間多一份 `.editorconfig`（`BuildSettingsStayInTheProjectFiles`）；放回後兩個專案 git 乾淨。

## 已完成的段留下的事

### 第 5 段之後緊接著做

- 資料庫的列舉存契約的值（第 5 段審查第 8 項，使用者 2026-12-19 選擇另外做）：.NET 的 `DataConventions` 把列舉存成 C# 名稱（`Active`），DBML 與 Hono 都是契約的值（`active`）；照 DBML 在 migration 補值的資料，`Where(status == Active)` 查不到。改存 `ContractEnums` 的字串；只在資料庫用的列舉，值照 DBML 寫。單獨改、單獨審。

### 接受不修（第 4 段的審查）

- 一個名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填（命名照規範就不會發生）。
- 必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
- Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線兩個 core 共用，這些是各自的防呆。
- 拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（probe 的外鍵由 SQL 建）：它只在之後產生的 migration 看得到，模板在那行留了一行原因。

### 接受不修（G0–G4 的審查，使用者 2026-12-19 同意）

- migration 報告的風險樣式比對的是 EF Core 與 drizzle-kit 現在產出的寫法：升級後寫法若變了，報告會悄悄少列，沒有檢查會紅。它只是第二道提醒，第一道是動手前給使用者確認資料變更（`docs/重構計畫.md` §5）。
