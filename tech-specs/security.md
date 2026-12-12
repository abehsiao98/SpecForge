# 跨 boundary 資安守護規格

> 本文件定義所有 boundary 共用的資安守護基準。
> `implement` / `bdd` skill 在產生程式碼時**必須遵守**。
> 各 boundary 特有實作見對應 tech-spec 的「資安守護」章節。
> scaffold 本身**無 auth**（不含登入實作）；但定義 auth 來臨時的慣例（見 §0 Tier 2）與 token／密鑰禁令（§1、G-5）。

---

## 0. 整體方向與分層

**做到什麼程度**：app-independent 的安全基線做滿、從第一天就在；app-dependent 的只示範慣例、不替 app 實作；infra／ops／投機的明確不做。

**通則**：每個控制，**機制／管線屬 Tier 1，app 專屬的內容／閾值／規則屬 Tier 2**。
- 例（驗證）：「有沒有驗型別／必填／長度」是 Tier 1 管線；「訂單金額 ≤ 信用額度」是 Tier 2 業務規則。
- 例（rate limit）：「有機制＋拒絕時回 ProblemDetails(429)」是 Tier 1；「登入端點 5/分、查詢 100/分、以 tenant 分流」是 Tier 2。

| 層 | 意義 | 內容（細則見各節） |
|:---|:---|:---|
| **Tier 1 烘進骨架** | app 無關、便宜、事後補很痛；**所有 HTTP 邊界（兩 core＋兩 BFF）一致、從第一天就齊**；原生 client（mobile app／瀏覽器）另見 delta | TLS/HSTS（§3）、安全 header（§3）、CORS 白名單（§4，瀏覽器邊界才適用）、結構／schema 驗證管線（§5）、body size（§5）、rate limit 機制（in-process／單實例；proxy-safe 全域粗上限預設、per-IP 分流屬 Tier 2 opt-in）＋拒絕回 ProblemDetails(429)、錯誤衛生（§6）、密鑰走 env（§1、G-5）、禁 raw SQL（G-7）、依賴 pin＋lockfile、cookie SameSite 基線（§2） |
| **Tier 2 示範慣例、app 填** | app 相關；骨架定好慣例，功能來了 `/build` 接 | authN/Z（外部 IdP→驗 JWT→core 授權，見重構計畫 §7）、業務規則驗證、嚴格 CSP（nonce）、逐端點授權與 CSRF token、rate limit 閾值與分流 key、對外第三方 token（最小權限＋secret store） |
| **Tier 3 明確不做** | 投機／平台／營運層；app 或營運需求出現才談 | WAF/DDoS、COOP/CORP/COEP 跨源隔離、CI 漏洞掃描、審計日誌/SIEM、密鑰輪替機器 |

**升級觸發條件**（讓分層是活決策、非死禁令）：
- baseline CSP → 嚴格（nonce via middleware）：app 開始**嵌第三方 script／吃使用者產生內容／處理敏感表單**時。
- authN/Z 慣例 → 接上實作：**第一個需要使用者身分的功能**出現時。
- Tier 3 → 拉進 Tier 1：rate-limit 調參／WAF＝**出現真實流量或濫用**；審計日誌＝**合規要求**。

**跨端一致性**：雙 core（.NET-minimal／Hono 可換）＋雙 BFF（web／mobile），**換一端不改變安全姿態**。安全邊界其實是「所有 HTTP 伺服器面」（兩 core＋兩 BFF）共用 Tier 1，加上各原生 client（mobile app／瀏覽器）自己那組——不是 BDD 的三個 end。
- 兩 core **安全等價**（同一套 Tier 1，真實 server 逐筆比對一致；框架預設行為的已知差異都不涉及安全姿態，列在 [hono-api.md](./hono-api.md)〈與 .NET core 的已知差異〉）；錯誤形狀都是 **RFC 9457 ProblemDetails**：.NET 內建（`AddProblemDetails()`），Hono 由骨架的 `problem.ts`＋`onError`／`notFound` 產生（見 [hono-api.md](./hono-api.md)）。
- 錯誤／契約形狀全端共用（單一 OpenAPI、ProblemDetails）。
- **限流的分界是部署形態、不是 core/BFF**：單實例／in-process 機制＝Tier 1 基礎（core 現用這個）；跨多實例／serverless 需要的共享 store＋具體閾值／分流 key＝Tier 2／部署層（哪端都一樣——core 若多實例，in-memory 限流同樣要改共享 store）。改成依 IP 分流前，要先讓 core 看得到真實的 client IP（只信任已知 proxy 帶來的 `X-Forwarded-For`）；否則 proxy 後面所有請求都算成同一個 IP。

**各端 Tier-1 之上的 delta**：
- **core（.NET／Hono）**：純 JSON API；回應 CSP 用 `default-src 'none'`（§4；若某端點改供 HTML，該端點要自己放寬、別繼承）。
- **web（Next BFF）**：server 密鑰不漏到 client；route handler 用 Zod 驗；只走 serverFetch／clientFetch（G-1、G-3 擋 SSRF）；有 session 時 cookie 照 §2。
- **mobile（Expo）**：
  - app 內**不放私鑰／API secret／簽章金鑰**等機密憑證（binary 可反解）；公開識別碼（如 PKCE 的 OAuth `client_id`）可放；密鑰留 mobile-BFF。
  - token 存 secure-store（Keychain／Keystore），不放明文。
  - 只走 HTTPS（iOS ATS、Android 關 cleartext）；憑證釘選看需求。
  - 驗所有外來輸入：**deep link、WebView／原生橋接（postMessage／JS bridge）** payload。
  - **OTA 更新（EAS）走受控頻道＋簽章**（供應鏈邊界；EAS 帳號／管線層 ops 控制，非骨架實作）。
  - log／crash report 不帶敏感資料。

---

## 1. 密鑰管理

- 密鑰（connection string 密碼、API key 等）由環境變數、secrets manager 或 CI env 注入，**嚴禁 hardcode 或 commit**。
- Production 缺少必要密鑰 → **啟動時 throw**，不 fallback 至預設值。
- Development 的預設值只能是明顯的 dev-only 值，且不得與 production 相同。
- 禁止在 log 中記錄密鑰原文。

---

## 2. Cookie 安全屬性

所有 `Set-Cookie` 必須帶以下屬性：

| 屬性 | 值 | 說明 |
|:---|:---|:---|
| `HttpOnly` | `true` | 防 XSS 竊取（僅供 JS 讀取的 cookie 例外，須註明理由） |
| `Secure` | `true`（dev 可 `false`） | 僅透過 HTTPS 傳輸 |
| `SameSite` | `Lax` | 防 CSRF（允許 top-level GET 導航帶 cookie） |
| `Path` | `/` | 全站可用 |
| `Max-Age` | 明確設定 | 不使用無期限 cookie |

### 生產環境 Cookie Domain

開發環境（`localhost`）cookie 不含 port，同 domain 自動共享。**生產環境若前後端在不同 subdomain**，必須顯式設定 `Domain=.example.com`（leading dot = include subdomains）。

### 實作範例（ASP.NET Core）

```csharp
context.Response.Cookies.Append("name", value, new CookieOptions
{
    HttpOnly = true,
    Secure = !app.Environment.IsDevelopment(),
    SameSite = SameSiteMode.Lax,
    Path = "/",
    MaxAge = TimeSpan.FromDays(1),
});
```

---

## 3. 安全回應標頭

所有 boundary 的 HTTP 回應必須包含以下標頭：

| Header | Value | 說明 |
|:---|:---|:---|
| `X-Content-Type-Options` | `nosniff` | 防止 MIME type sniffing |
| `X-Frame-Options` | `DENY` | 防止 Clickjacking |
| `X-XSS-Protection` | `0` | 明確關閉瀏覽器 XSS filter |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | 控制 Referer header 洩漏 |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | 限制瀏覽器 API 存取 |
| `X-Permitted-Cross-Domain-Policies` | `none` | 禁止 Flash/PDF 跨域策略 |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | 強制 HTTPS（**僅生產環境**） |

| Boundary | 機制 | 備註 |
|:---|:---|:---|
| **dotnet-api** | inline middleware（`Response.OnStarting`，例外轉成的錯誤回應也帶）+ `AddHsts`（365 天、`includeSubDomains`）+ `UseHsts()` | HSTS 僅在 `!IsDevelopment()` 且 HTTPS 請求時送出；TLS 在 proxy 終結時需配 ForwardedHeaders（部署議題，刻意不加） |
| **hono-api** | inline middleware（`securityHeaders`，`await next()` 之後寫入，錯誤回應也帶） | HSTS 僅在 `NODE_ENV=production` 且 HTTPS 請求（排除 localhost）時送出；TLS 在 proxy 終結時同 dotnet-api（部署議題，刻意不處理） |
| **nextjs-web** | `next.config.ts` `headers()` + `poweredByHeader: false` | HSTS 由反向代理處理 |

---

## 4. CORS 策略

| 參數 | 值 | 說明 |
|:---|:---|:---|
| `origin` | 白名單（`CORS_ORIGIN` 環境變數） | **嚴禁 `*`**：兩 core 的 `CORS_ORIGIN` 含 `*` 就拒絕啟動 |
| `allowHeaders` | `Content-Type` | 僅允許必要 header |
| `allowMethods` | `GET`, `POST`, `PUT`, `DELETE`, `PATCH` | 僅允許必要 method |
| `maxAge` | `86400`（24 小時） | 減少 preflight 請求 |

CSP 高度依賴應用內容，故 scaffold **只預設與內容無關的指令**：nextjs-web 的 `next.config.ts` 預設 `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`（不碰 script/style 載入，對 Next 的 inline runtime 安全）。要收嚴（`script-src`／`style-src` + nonce）時，整份 CSP 搬進 `middleware.ts` 逐請求注入 nonce（Next 原生支援）。後端 API（無 HTML）用 `default-src 'none'`（**骨架已預設**於 core 的 header middleware，見 §0 core delta；某端點改供 HTML 時該端點自己放寬、別繼承）。

---

## 5. 輸入驗證邊界

| 邊界 | 規則 |
|:---|:---|
| HTTP Body（後端） | OpenAPI 生成的 schema 驗證。.NET：NSwag DTO＋`AddValidation()`，framework 層攔截；Hono：`validate()`＋contracts 生成的 Zod，並以 ESLint 禁止 features 讀原始 body |
| Body Size（後端） | 限制 1MB |
| Path/Query Param | .NET：framework 自動 binding＋驗證；Hono：`validate('param' \| 'query', …)`，非字串值需轉型（見 hono-api.md），並以 ESLint 禁止 features 直接讀 `c.req.param()`／`query()` |
| 前端 Route Handler | 必須用 Zod validate request body |

---

## 6. 錯誤回應衛生

| 環境 | 行為 |
|:---|:---|
| Development | `ProblemDetails.Detail` 含完整 exception message |
| Production | 領域例外（4xx）：受控 message；未預期例外（5xx）：generic message，**不含 stack trace** |

`AppExceptionHandler` 只處理 `AppException` 子類別；非 `AppException` 落入 `AddProblemDetails()` 預設 500（自動隱藏 stack trace）。framework 直接回的錯誤（未知路由 404、壞 JSON 400、Content-Type 不符 415、超過 body 上限 413）由 `UseStatusCodePages()` 補成 ProblemDetails；`CustomizeProblemDetails` 補上契約必填的 `type`。

Hono：`onError` 中 `HTTPException` 用其狀態碼回 ProblemDetails，其餘一律回 500 通用 ProblemDetails，不帶 detail 與 stack（例外只寫進 log；不分環境，開發時看 console）；`notFound` 回 404 ProblemDetails。

---

## 7. 禁止清單（AI Guardrail）

| 編號 | 規則 | 適用 Boundary |
|:---|:---|:---|
| **G-1** | 禁止原生 `fetch()`（前端）——必須用 `serverFetch` / `clientFetch` | nextjs-web |
| **G-2** | 禁止 `eval()` / `new Function()` | 全部 |
| **G-3** | Server-side fetch base URL 必須來自環境變數，禁止拼接 user input（SSRF） | nextjs-web |
| **G-4** | Cookie 設定必須符合 §2 規範 | 後端 |
| **G-5** | 禁止把密鑰／token 原文寫進 log、AI prompt 或產生的程式碼（密鑰一律依 §1 由環境變數／secret store 注入） | 全部 |
| **G-6** | 禁止在 error response 中返回 stack trace 或內部路徑 | 全部 |
| **G-7** | 禁止 Raw SQL（.NET：`FromSqlRaw` / `ExecuteSqlRaw`；Hono：`sql.raw` 與把字串直接傳給 `db.execute()`；測試 hooks 豁免） | dotnet-api、hono-api |
| **G-8** | 禁止為了讓測試通過而修改或刪除 core 的 Tier 1 smoke（`security-baseline.feature`／`SecurityBaseline.feature` 與其步驟）：紅了就修產品碼；只有使用者明確決定放寬某個 Tier 1 值時才隨之修改，且兩個 core 一起改 | dotnet-api、hono-api |
