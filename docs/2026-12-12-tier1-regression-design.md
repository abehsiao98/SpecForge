# Tier 1 回歸檢查設計（SpecForge）

- 日期：2026-12-12
- 狀態：定案
- 來源：superpowers:brainstorming（2026-12-12）＋同日的 Hono 模板體檢。
- 依據的定案：`tech-specs/security.md` §0／§1／§3／§4／§7；`docs/2026-12-12-hono-core-design.md`；`skills/init/SKILL.md` Step 5／6。
- 使用者決定：
  - 2026-12-12「B」：先做永久的 Tier 1 回歸檢查，再做 Expo。
  - 2026-12-12「A」（第一次）：兩部分＝骨架的 Tier 1 smoke＋一個指令跑完的兩 core 比對工具。
  - 2026-12-12「A」（第二次，**取代上一條的比對工具**）：只做骨架的 Tier 1 smoke（加 G-8 與 registry 檢查），**不做比對工具**。同一分支另做：限流改成骨架自寫並升 Hono 5、Hono 補 graceful shutdown、修 .NET 的 §1 違規、精簡 `CLAUDE.md` 與 `hono-api.md`。

## 意圖

兩個 core 的 Tier 1 已在 2026-12-12 以真實 server 比對過，但骨架裡沒有任何測試會在 Tier 1 被改壞時變紅：`/build` 或使用者動到 `app.ts`／`Program.cs` 而拿掉安全標頭、CORS 或 404 的 ProblemDetails，`just test-all` 照樣綠。本塊讓每個產出的專案都帶一份 Tier 1 smoke，兩個 core 逐字相同。

成功的樣子：使用者專案裡，讓 Tier 1 退化的修改一定會讓測試變紅；兩個 core 的 smoke 文字永遠一致（registry 檢查守住）；升級 Hono 或 .NET 時，smoke 加上 init 的 Verify 就能抓到 Tier 1 的退化。

## 範圍

| 代號 | 內容 |
|:--|:--|
| A | 兩個 core 骨架各一份 Tier 1 smoke feature，逐字相同 |
| B | 護欄 G-8：不得為了過測試而修改 Tier 1 smoke（`security.md` §7 與 `/build` 第 7 步各一句） |
| C | registry 檢查：同一端各 stack 的 `.feature` 檔逐字相同 |
| D | Hono：限流改成骨架自寫的固定時間窗、升 Hono 5、`server.ts` 補 graceful shutdown |
| E | .NET：開發用連線字串不再是 production 的退路（`security.md` §1） |
| F | 精簡：`CLAUDE.md`〈下一步〉、`tech-specs/hono-api.md`；scenario 可攜規則移到 stack 無關處 |

## 不做（與理由）

- **兩 core 比對工具（`scripts/core-parity`）**：
  1. 它守的是兩 core 一致到 418 的 title、`HEAD`、路徑結尾斜線這種程度的細節，沒有驗收 scenario 會依賴。
  2. 維護成本最高：要重做一份 init 的組裝（會與 init 分岔）、兩種語言的 probe 與 HSTS 測試、一份要與文件同步的預期差異清單，每次 5–10 分鐘且需要 .NET、Node、Docker 與網路。違反「只採用能少維護東西的工具」。
  3. 它服務的場景（升級 Hono／.NET）一年一兩次；升級時臨時寫一次性探針即可（Hono 5 的檢查就是這樣做的）。
  4. 比對只回答「兩邊一不一樣」，不回答「對不對」：上一輪逐筆比對全過，.NET 仍有 §1 違規（見 E）。「對不對」靠每個 core 自己的 smoke 對 `security.md` 檢查（A）。
- 不把 probe 路由（丟例外、回任意狀態碼）放進產出的專案；413、429、500、HSTS 因此不進 smoke。
- 不做靜態護欄（ESLint／analyzer）的負向探針。
- 延後（記錄，不在本塊）：
  - Hono 的 `onError` 只取 `HTTPException` 的狀態碼，例外自帶的回應標頭會丟掉（例：之後接 JWT 時 401 的 `WWW-Authenticate`）。接 auth 時再處理。
  - Hono 沒設 `NODE_ENV` 時視為 development（Node 慣例）；部署必設 `NODE_ENV=production` 已寫在 `hono-api.md`。

## 設計

### A. 骨架的 Tier 1 smoke

**檔案**：Hono `tests/smoke/security-baseline.feature`、.NET `Tests/Smoke/SecurityBaseline.feature`（檔名照各自慣例），內容逐字相同。兩個 runner 已自動帶入 smoke 目錄的 feature（Hono `cucumber.json` 的 `tests/smoke/**/*.feature`；.NET 預設 globbing），不改接線。

**內容（定稿）**：

```gherkin
Feature: Security baseline

  Every core answers with the same Tier 1 protections (security.md §0): the security headers on
  success and error responses, an RFC 9457 ProblemDetails body for an unknown route, and CORS for
  the allowed origin only. The same sentences run on every core stack.

  Scenario Outline: Responses carry the security headers
    Given the server is running
    When I send a GET request to "<path>"
    Then the response status should be <status>
    And the response should carry these headers:
      | name                              | value                                      |
      | X-Content-Type-Options            | nosniff                                    |
      | X-Frame-Options                   | DENY                                       |
      | X-XSS-Protection                  | 0                                          |
      | Referrer-Policy                   | strict-origin-when-cross-origin            |
      | Permissions-Policy                | camera=(), microphone=(), geolocation=()   |
      | X-Permitted-Cross-Domain-Policies | none                                       |
      | Content-Security-Policy           | default-src 'none'; frame-ancestors 'none' |

    Examples:
      | path           | status |
      | /health        | 200    |
      | /no-such-route | 404    |

  Scenario: An unknown route answers with ProblemDetails
    Given the server is running
    When I send a GET request to "/no-such-route"
    Then the response status should be 404
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.5" and title "Not Found"

  Scenario Outline: Only the allowed origin may read responses
    Given the server is running
    When I send a GET request to "<path>" from origin "http://localhost:3000"
    Then the response header "Access-Control-Allow-Origin" should be "http://localhost:3000"
    When I send a GET request to "<path>" from origin "http://evil.example"
    Then the response should not have the header "Access-Control-Allow-Origin"

    Examples:
      | path           |
      | /health        |
      | /no-such-route |
```

- 「a problem with …」同時斷言：media type 為 `application/problem+json`（只比 media type）、body 的 `type`、`title`，以及 `status` 等於回應狀態碼。
- 成功與錯誤兩條路都測：`/health` 走路由、未知路由走 not-found。Hono 裡註冊在路由之後的 middleware 不會作用在那條路由上，只測未知路由會漏掉「把 `securityHeaders` 或 `cors` 移到 `/health` 之後」這種退化。
- 測試主機鎖住環境：Hono 的 hook 已用明確的 env 物件建 config（`CORS_ORIGIN` 取預設 `http://localhost:3000`）。.NET 的 `Program.cs` 在 build 前就讀 `CORS_ORIGIN`，而 frame 的 justfile 有 `set dotenv-load`，開發者 `.env` 的值會經 `just test-core` 傳進測試；`AppFactory` 因此以 host configuration（`CreateHost`＋`ConfigureHostConfiguration`，經 args 傳入、優先於環境變數）鎖住 `CORS_ORIGIN=http://localhost:3000` 與環境 `Development`。
- .NET 現有的 regex `"(.*)"` 是貪婪的，也會吻合「from origin」句子，收緊成 `"([^"]*)"`。兩個步驟類別共用同一個回應（注入的共用物件）。
- scenario 數：Hono 1→6；.NET `Passed` 4→9（ArchUnit 3 個不變）。

### B. 護欄 G-8

- `security.md` §7 新增：**G-8** 禁止為了讓測試通過而修改或刪除 core 骨架的 Tier 1 smoke（`security-baseline.feature`／`SecurityBaseline.feature` 與其步驟）：紅了就修產品碼；只有使用者明確決定放寬某個 Tier 1 值時才隨之修改，且兩個 core 一起改。適用 dotnet-api、hono-api。
- `skills/build/SKILL.md` 第 7 步加一句：測試紅了就修產品碼；core 的 Tier 1 smoke 不得為了過測試而修改（G-8）。

### C. registry 檢查

`scripts/check-registry.ts` 的 `validateRegistry`：同一端有兩個以上 stack 時，比較各 stack `skeleton/` 底下的所有 `.feature`（略過 `node_modules`、`bin`、`obj`、`dist`）。以「正規化檔名」配對（檔名小寫、去掉 `-` 與 `_`）：某 stack 少一份就報錯，同名檔內容（換行統一成 LF）不同就報錯。單一 stack 的端不比較。

### D. Hono

- **限流**：`rate-limit.ts` 改成骨架自寫的固定時間窗（單一計數器，同 .NET 的 `FixedWindowRateLimiter`）：`/health` 不計；超過回 429 ProblemDetails＋`Retry-After`（至少 1 秒）；`RATE_LIMIT_PER_MINUTE` 照舊。移除 `hono-rate-limiter`（它的 peer 是 `hono ^4`，是 Hono 停在 4 的唯一原因）。per-IP 的做法註解保留、改寫成不依賴套件。
- **Hono 5**：`PLACEHOLDERS.md` 改 `npm view hono@5 version`。其他依賴已支援 5（`@hono/node-server@2` 的 peer `^4 || ^5.0.0-0`、`@hono/standard-validator@0.4` 的 peer `>=4.11.2`）；遷移指南的破壞性變更都沒碰到骨架用的 API。一次性探針（Hono 5.0.1＋自寫限流，14 項）已過；以 init Verify 為準。
- **graceful shutdown**：`server.ts` 收到 `SIGINT`／`SIGTERM` 時關閉 server（等進行中的請求結束）再關 pg 連線池，結束碼 0（Hono 官方 Node.js 文件的做法；.NET 的 host 預設就會）。

### E. .NET：§1

- 開發用連線字串從 `appsettings.json`（每個環境都載入，未設環境時預設 Production）移到 `appsettings.Development.json`。
- `Program.cs`：環境不是 Development 且沒有 `ConnectionStrings:DefaultConnection` 時，啟動即失敗並指出缺什麼（同 Hono `config.ts` 的檢查）。Development 照舊延遲解析，測試的覆寫不受影響。
- 新增 `Properties/launchSettings.json`（只設 `ASPNETCORE_ENVIRONMENT=Development`），讓本機 `dotnet run` 走 Development。不設 `applicationUrl`：Kestrel 預設就聽 `http://localhost:5000`，設了反而會蓋掉呼叫端的 `ASPNETCORE_URLS`（例如實體手機連線時要設的位址）。

### F. 精簡

- **`CLAUDE.md`〈下一步〉**：縮成現況、待辦、下一塊與 parked 的指標；只存在 `CLAUDE.md` 的決定先補進 `docs/重構計畫.md`（§7／§10）再刪。另記靜態測試指令。
- **`tech-specs/hono-api.md`**：〈已內建〉每列只留「什麼、在哪」，數值與機制指向 `security.md`；〈與 .NET core 的已知差異〉整節移到 `docs/2026-12-12-hono-core-design.md` 的附錄（維護者的實測紀錄）；同步 D 的變更與 smoke。
- **scenario 可攜規則**移到 `skills/gherkin-and-dsl/STANDARDS.md` §5.2（stack 無關，兩個 core 的專案都讀得到）；`dotnet-api.md` 的〈與 Hono core 的已知差異〉整節刪除。
- `security.md` §0「兩 core 安全等價」改成指向 A；`problem.ts` 的註解不再指向已移走的表。

## 驗證（閘門）

1. 靜態測試全綠：`node --test scripts/check-registry.test.ts scripts/check-skills.test.ts skills/gherkin-and-dsl/scripts/audit.test.ts`；負向：兩份 smoke 差一個字 → `check-registry` 報錯。
2. Hono（全新實例：frame＋core/hono）：`pnpm install` → 契約 generate → lint 0、typecheck 0、`6 scenarios (6 passed)`；smoke 先紅後綠：拿掉一個安全標頭、把 `securityHeaders` 移到 `/health` 之後、拿掉 `cors`、弄壞 `notFound` → 對應的 scenario 紅，還原 → 綠。
3. Hono 一次性探針（實例上）：限流 429＋`Retry-After`、413、415、400、500 的行為不變；graceful shutdown：觸發 `SIGTERM` 後行程以 0 結束。
4. .NET（全新實例：frame＋core/dotnet）：`dotnet test services/core` → `Passed: 9`、`Failed: 0`；smoke 先紅後綠（拿掉一個安全標頭 → 紅）；環境變數 `CORS_ORIGIN=http://other.example` 與 `ASPNETCORE_ENVIRONMENT=Production` 下測試仍綠。
5. .NET §1：Production 且沒有連線字串時啟動失敗、訊息指出 `ConnectionStrings:DefaultConnection`；`dotnet run`（launch profile）以 Development 啟動、`/health` 回 200。
6. 文件：repo 內（`docs/plans/` 的歷史計畫除外）不再出現 `hono-rate-limiter`、`HONO_RATE_LIMITER`、`hono@4`、指向〈已知差異〉的連結。

## 風險與退路

- **Hono 5 才發布幾天**：init 在使用者執行時才解析版本，之後拿到的是較成熟的 5.x；新版弄壞東西時 init Verify 會紅，照實回報。
- **smoke 在使用者專案誤紅**：只用骨架本來就有的 `/health` 與未知路由；`/build` 加必填環境變數時本來就要改 hook；放寬 Tier 1 是使用者的決定（G-8）。
- **.NET 的 host configuration 未生效**：以閘門 4 的環境變數測試確認；不生效就改用 `UseSetting`，仍以同一測試確認。
