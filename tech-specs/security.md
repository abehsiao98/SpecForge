# 跨 boundary 資安守護規格

> 本文件定義所有 boundary 共用的資安守護基準。
> `implement` / `bdd` skill 在產生程式碼時**必須遵守**。
> 各 boundary 特有實作見對應 tech-spec 的「資安守護」章節。
> 本專案無驗證／授權（no auth），故不含登入、token 相關規範。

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
| **dotnet-api** | inline middleware + `UseHsts()` | HSTS 僅在 `!IsDevelopment()` 時啟用 |
| **nextjs-web** | `next.config.ts` `headers()` + `poweredByHeader: false` | HSTS 由反向代理處理 |

---

## 4. CORS 策略

| 參數 | 值 | 說明 |
|:---|:---|:---|
| `origin` | 白名單（`CORS_ORIGIN` 環境變數） | **嚴禁 `*`** |
| `allowHeaders` | `Content-Type` | 僅允許必要 header |
| `allowMethods` | `GET`, `POST`, `PUT`, `DELETE`, `PATCH` | 僅允許必要 method |
| `maxAge` | `86400`（24 小時） | 減少 preflight 請求 |

CSP 高度依賴應用內容，scaffold 不預設 CSP；部署前應手動配置（後端 API 用 `default-src 'none'`）。

---

## 5. 輸入驗證邊界

| 邊界 | 規則 |
|:---|:---|
| HTTP Body（後端） | OpenAPI 生成的 schema 驗證（.NET Validation），framework 層攔截 |
| Body Size（後端） | 限制 1MB |
| Path/Query Param | Framework 自動 binding + 驗證 |
| 前端 Route Handler | 必須用 Zod validate request body |

---

## 6. 錯誤回應衛生

| 環境 | 行為 |
|:---|:---|
| Development | `ProblemDetails.Detail` 含完整 exception message |
| Production | 領域例外（4xx）：受控 message；未預期例外（5xx）：generic message，**不含 stack trace** |

`AppExceptionHandler` 只處理 `AppException` 子類別；非 `AppException` 落入 `AddProblemDetails()` 預設 500（自動隱藏 stack trace）。

---

## 7. 禁止清單（AI Guardrail）

| 編號 | 規則 | 適用 Boundary |
|:---|:---|:---|
| **G-1** | 禁止原生 `fetch()`（前端）——必須用 `serverFetch` / `clientFetch` | nextjs-web |
| **G-2** | 禁止 `eval()` / `new Function()` | 全部 |
| **G-3** | Server-side fetch base URL 必須來自環境變數，禁止拼接 user input（SSRF） | nextjs-web |
| **G-4** | Cookie 設定必須符合 §2 規範 | 後端 |
| **G-5** | 禁止在 log 中記錄密鑰原文 | 全部 |
| **G-6** | 禁止在 error response 中返回 stack trace 或內部路徑 | 全部 |
| **G-7** | 禁止 Raw SQL（`FromSqlRaw` / `ExecuteSqlRaw`；測試 hooks 豁免） | dotnet-api |
