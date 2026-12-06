# 跨 boundary 資安守護規格

> 本文件定義所有 boundary 共用的資安守護基準。
> AIBDD skill（`/green`、`/red`）在產生程式碼時**必須遵守**。
> 各 boundary 特有實作見對應 tech-spec 的「資安守護」章節。
> 整體 Auth 策略見本文件 §5 及各 boundary tech-spec 的「資安守護」章節。

---

## 1. 密鑰管理

### JWT_SECRET

| 環境 | 行為 |
|:---|:---|
| Production（`NODE_ENV !== 'development'` / `!IsDevelopment()`） | 環境變數未設 → **啟動時 throw**，不 fallback |
| Development | Fallback 至 `"dev-only-jwt-secret-not-for-production!!"` |

- 最低長度 32 字元（HS256 需要 256-bit key）
- 生產密鑰由 secrets manager / CI env 注入，**嚴禁 hardcode 或 commit**

### JWT_ISSUER / JWT_AUDIENCE

- 三端統一預設：`iss` = `{{PROJECT_NAME}}-api`、`aud` = `{{PROJECT_NAME}}-client`（`/init` 替換為實際專案名稱）
- 可透過環境變數 `JWT_ISSUER`、`JWT_AUDIENCE` 覆寫
- **後端簽發時必須寫入** `iss` / `aud` claims
- **三端驗證時必須比對**：後端 JwtBearer、前端 `middleware.ts` 的 `jwtVerify`

---

## 2. Cookie 安全屬性

所有 `Set-Cookie: token=...` 必須帶以下屬性（`/green` 產出 auth login handler 時強制）：

| 屬性 | 值 | 說明 |
|:---|:---|:---|
| `HttpOnly` | `true` | 防 XSS 竊取 token |
| `Secure` | `true`（dev 可 `false`） | 僅透過 HTTPS 傳輸 |
| `SameSite` | `Lax` | 防 CSRF（允許 top-level GET 導航帶 cookie） |
| `Path` | `/` | 全站可用 |
| `Max-Age` | 與 JWT `exp` 對齊 | cookie 與 token 同時過期 |

`user_session` cookie（非 HttpOnly，RCC 渲染 UI 用）同樣設定 `Secure`、`SameSite=Lax`、`Path=/`。

### 生產環境 Cookie Domain

開發環境（`localhost:3000` ↔ `localhost:4000`）cookie 不含 port，同 domain 自動共享。**生產環境若前後端在不同 subdomain**（如 `app.example.com` / `api.example.com`），必須顯式設定 `Domain=.example.com`（leading dot = include subdomains），否則前端 Route Handler 設的 cookie 不會送到後端。

### 實作範例

**Node（Hono）**：
```ts
setCookie(c, 'token', jwt, {
  httpOnly: true,
  secure: process.env['NODE_ENV'] !== 'development',
  sameSite: 'Lax',
  path: '/',
  maxAge: 60 * 60 * 24, // align with JWT exp
})
```

**C#（ASP.NET Core）**：
```csharp
context.Response.Cookies.Append("token", jwt, new CookieOptions
{
    HttpOnly = true,
    Secure = !app.Environment.IsDevelopment(),
    SameSite = SameSiteMode.Lax,
    Path = "/",
    MaxAge = TimeSpan.FromDays(1), // align with JWT exp
});
```

---

## 3. 安全回應標頭

所有 boundary 的 HTTP 回應必須包含以下標頭：

| Header | Value | 說明 |
|:---|:---|:---|
| `X-Content-Type-Options` | `nosniff` | 防止 MIME type sniffing |
| `X-Frame-Options` | `DENY` | 防止 Clickjacking |
| `X-XSS-Protection` | `0` | 明確關閉瀏覽器 XSS filter（OWASP 建議——filter 本身可引發 XSS） |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | 控制 Referer header 洩漏 |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | 限制瀏覽器 API 存取 |
| `X-Permitted-Cross-Domain-Policies` | `none` | 禁止 Flash/PDF 跨域策略 |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | 強制 HTTPS（**僅生產環境**） |

### 各 boundary 實作方式

| Boundary | 機制 | 備註 |
|:---|:---|:---|
| **dotnet-api** | inline middleware + `UseHsts()` | HSTS 僅在 `!IsDevelopment()` 時啟用 |
| **node-api** | Hono 內建 `secureHeaders()` | 自訂 `xFrameOptions: 'DENY'` + `referrerPolicy` 對齊其他兩棧 |
| **nextjs-web** | `next.config.ts` `headers()` + `poweredByHeader: false` | HSTS 由反向代理處理 |

---

## 4. 速率限制

Auth 相關 endpoint（`/api/v1/auth/register`、`/api/v1/auth/login`）**必須**套用速率限制。

| 參數 | 值 |
|:---|:---|
| 演算法 | Fixed Window |
| 分區鍵 | Client IP（`X-Forwarded-For` 首項 / `RemoteIpAddress`） |
| 窗口 | 1 分鐘 |
| 限額 | 10 次 / 窗口 |
| 回應 | `429 Too Many Requests` + RFC 9457 ProblemDetails |
| 標頭 | `X-RateLimit-Limit`、`X-RateLimit-Remaining`、`X-RateLimit-Reset`、`Retry-After` |

### 各 boundary 實作方式

| Boundary | 機制 | `/green` 掛載方式 |
|:---|:---|:---|
| **dotnet-api** | `AddRateLimiter()` + `AddPolicy("auth", ...)` | auth endpoint 鍊 `.RequireRateLimiting("auth")` |
| **node-api** | `src/shared/middleware/rate-limit.ts`（in-memory Fixed Window） | auth router 掛載 `rateLimiter({ windowMs: 60_000, limit: 10 })` |

---

## 5. CORS 策略

| 參數 | 值 | 說明 |
|:---|:---|:---|
| `origin` | 白名單（`CORS_ORIGIN` 環境變數） | **嚴禁 `*`** |
| `credentials` | `true` | cookie 傳遞 |
| `allowHeaders` | `Content-Type`, `Authorization` | 僅允許必要 header |
| `allowMethods` | `GET`, `POST`, `PUT`, `DELETE`, `PATCH` | 僅允許必要 method |
| `maxAge` | `86400`（24 小時） | 減少 preflight 請求 |

---

### Content-Security-Policy（CSP）

CSP 高度依賴應用內容（inline script、CDN 資源、第三方 embed），**scaffold 不預設 CSP**。部署前應手動配置：

- 後端 API：`default-src 'none'`（API 不回傳 HTML）
- 前端 Next.js：依實際使用的 script/style/font 來源設定，搭配 `nonce` 機制處理 inline script

---

## 6. 輸入驗證邊界

| 邊界 | 規則 |
|:---|:---|
| HTTP Body（後端） | OpenAPI 生成的 schema 驗證（Zod / .NET Validation），middleware 層攔截 |
| Body Size（後端） | 限制 1MB（Hono `bodyLimit` / ASP.NET Core 預設） |
| Path/Query Param | Framework 自動 binding + 驗證 |
| 前端 Route Handler | 必須用 Zod validate request body |

---

## 7. 錯誤回應衛生

| 環境 | 行為 |
|:---|:---|
| Development | `ProblemDetails.Detail` 含完整 exception message |
| Production | 領域例外（4xx）：受控 message；未預期例外（5xx）：generic message，**不含 stack trace** |

- .NET：`AppExceptionHandler` 只處理 `AppException` 子類別（受控 message）；非 `AppException` 落入 `AddProblemDetails()` 預設 500（自動隱藏 stack trace）
- Node：`onError` 的 500 response 使用 `toProblemDetails(500)`（不含 `err.message`），僅 `logger.error(err)` 記錄至日誌

---

## 8. 禁止清單（AI Guardrail）

以下規則供 `/green`、`/red` skill 遵守，防止 AI 生成不安全的程式碼：

| 編號 | 規則 | 適用 Boundary | OWASP / CWE |
|:---|:---|:---|:---|
| **G-1** | 禁止 `$queryRaw` / `$executeRaw`（Prisma） | node-api | A03:Injection |
| **G-2** | 禁止原生 `fetch()`（前端）——必須用 `serverFetch` / `clientFetch` | nextjs-web | Token 洩漏 |
| **G-3** | 禁止 `jwt-decode` | nextjs-web | CWE-347 |
| **G-4** | 禁止 `eval()` / `new Function()` | 全部 | A03:Injection |
| **G-5** | Server-side fetch base URL 必須來自環境變數，禁止拼接 user input | nextjs-web | SSRF |
| **G-6** | Cookie 設定必須符合 §2 規範 | 後端 | A01:Broken Access Control |
| **G-7** | Auth endpoint 必須掛載速率限制 | 後端 | A04:Insecure Design |
| **G-8** | JWT 簽發時必須寫入 `iss` + `aud` claims | 後端 | Token Confusion |
| **G-9** | 禁止在 log 中記錄密碼、token、secret 原文 | 全部 | CWE-532 |
| **G-10** | 禁止在 error response 中返回 stack trace 或內部路徑 | 全部 | CWE-209 |
