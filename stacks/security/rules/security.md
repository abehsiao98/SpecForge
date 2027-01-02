---
paths:
  - "apps/**"
  - "services/**"
  - "packages/**"
---

# 跨端資安規範

> 所有端共用的資安基準；各 stack 怎麼做到，見該 stack 規範的〈資安守護〉。
> 還沒有登入。core 只預留驗 token：每個 API 預設要登入，契約寫 `security: []` 的才公開。發 token 和登入畫面的慣例見 §0 Tier 2，密鑰的禁令見 §1、G-5。

---

## 0. 整體方向與分層

**做到什麼程度**：app-independent 的安全基線做滿、從第一天就在；app-dependent 的只示範慣例、不替 app 實作；infra／ops／投機的明確不做。

**通則**：每個控制，**機制／管線屬 Tier 1，app 專屬的內容／閾值／規則屬 Tier 2**。
- 例（驗證）：「有沒有驗型別／必填／長度」是 Tier 1 管線；「訂單金額 ≤ 信用額度」是 Tier 2 業務規則。
- 例（rate limit）：「有機制＋拒絕時回 ProblemDetails(429)」是 Tier 1；「登入端點 5/分、查詢 100/分、以 tenant 分流」是 Tier 2。

| 層 | 意義 | 內容（細則見各節） |
|:---|:---|:---|
| **Tier 1 烘進骨架** | app 無關、便宜、事後補很痛；**所有 HTTP 邊界（core＋各 BFF）從第一天就齊**；原生 client（mobile app／瀏覽器）另見 delta | TLS/HSTS（§3）、安全 header 與預設不快取（§3）、CORS 白名單（§4，瀏覽器邊界才適用）、結構／schema 驗證管線（§5）、body size（§5）、rate limit 機制（in-process／單實例；proxy-safe 全域粗上限預設、per-IP 分流屬 Tier 2 opt-in）＋拒絕回 ProblemDetails(429)、錯誤衛生、請求逾時、追蹤編號與 log（§6）、密鑰走 env（§1、G-5）、禁 raw SQL（G-7）、依賴 pin＋lockfile、不裝剛發布的版本、cookie SameSite 基線（§2） |
| **Tier 2 示範慣例、app 填** | app 相關；骨架定好慣例，功能來了 `/build-product` 接 | authN/Z（外部 IdP 發 token、core 做業務授權；驗 token 和預設擋下已在骨架）、業務規則驗證、嚴格 CSP（nonce）、逐端點授權與 CSRF token、rate limit 閾值與分流 key、對外第三方 token（最小權限＋secret store） |
| **Tier 3 明確不做** | 投機／平台／營運層；app 或營運需求出現才談 | WAF/DDoS、COOP/CORP/COEP 跨源隔離、CI 漏洞掃描、審計日誌/SIEM、密鑰輪替機器 |

**升級觸發條件**（讓分層是活決策、非死禁令）：
- baseline CSP → 嚴格（nonce）：app 開始**嵌第三方 script／吃使用者產生內容／處理敏感表單**時。
- authN/Z 慣例 → 接上實作：**第一個需要使用者身分的功能**出現時。
- Tier 3 → 拉進 Tier 1：rate-limit 調參／WAF＝**出現真實流量或濫用**；審計日誌＝**合規要求**。

**跨端一致性**：換 stack 不改變安全姿態：每個 stack 都要通過同一份資安基線（`specs/baseline/`）。安全邊界是「所有 HTTP 伺服器面」（core＋各 BFF）共用 Tier 1，加上各原生 client（mobile app／瀏覽器）自己那組——不是 BDD 的三個 end。
- 錯誤／契約形狀全端共用（單一 OpenAPI、RFC 9457 ProblemDetails）。
- **限流的分界是部署形態、不是 core/BFF**：單實例／in-process 機制＝Tier 1 基礎（core 現用這個）；跨多實例／serverless 需要的共享 store＋具體閾值／分流 key＝Tier 2／部署層（哪端都一樣——core 若多實例，in-memory 限流同樣要改共享 store）。改成依 IP 分流前，要先讓 core 看得到真實的 client IP（只信任已知 proxy 帶來的 `X-Forwarded-For`）；否則 proxy 後面所有請求都算成同一個 IP。

**各端 Tier-1 之上的 delta**：
- **core**：純 JSON API；回應 CSP 用 `default-src 'none'`（§4；若某端點改供 HTML，該端點要自己放寬、別繼承）。
- **web（BFF）**：server 密鑰不漏到 client；BFF 收到的輸入一律驗證；呼叫後端只用契約生成的 client（G-1、G-3 擋 SSRF）；有 session 時 cookie 照 §2。
- **mobile**：
  - app 內**不放私鑰／API secret／簽章金鑰**等機密憑證（binary 可反解）；公開識別碼（如 PKCE 的 OAuth `client_id`）可放；密鑰留 mobile-BFF。
  - token 存系統的安全儲存（Keychain／Keystore），不放明文。
  - 只走 HTTPS（iOS ATS、Android 關 cleartext）；憑證釘選看需求。
  - 驗所有外來輸入：**deep link、WebView／原生橋接（postMessage／JS bridge）** payload。
  - **OTA 更新走受控頻道＋簽章**（供應鏈邊界；屬發布管線的 ops 控制，非骨架實作）。
  - log／crash report 不帶敏感資料。

---

## 1. 密鑰管理

- 密鑰（connection string 密碼、API key 等）由環境變數、secrets manager 或 CI env 注入，**嚴禁 hardcode 或 commit**。
- Production 缺少必要密鑰 → **啟動時 throw**，不 fallback 至預設值。
- Development 的預設值只能是明顯的 dev-only 值，且不得與 production 相同。沒說是哪個環境時當作 Production。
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

**生產環境 Cookie Domain**：開發環境（`localhost`）cookie 不含 port，同 domain 自動共享。**生產環境若前後端在不同 subdomain**，必須顯式設定 `Domain=.example.com`（leading dot = include subdomains）。

---

## 3. 安全回應標頭

所有端的 HTTP 回應（含錯誤回應）必須包含以下標頭：

| Header | Value | 說明 |
|:---|:---|:---|
| `X-Content-Type-Options` | `nosniff` | 防止 MIME type sniffing |
| `X-Frame-Options` | `DENY` | 防止 Clickjacking |
| `X-XSS-Protection` | `0` | 明確關閉瀏覽器 XSS filter |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | 控制 Referer header 洩漏 |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | 限制瀏覽器 API 存取 |
| `X-Permitted-Cross-Domain-Policies` | `none` | 禁止 Flash/PDF 跨域策略 |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | 強制 HTTPS：**僅生產環境**、且只對 HTTPS 請求送出；TLS 在 proxy 終結時屬部署議題，骨架不處理 |
| `Cache-Control` | `no-store` | **core**：回應沒設時補上，預設不快取；能快取的 endpoint 自己設 |

---

## 4. CORS 策略

| 參數 | 值 | 說明 |
|:---|:---|:---|
| `origin` | 白名單（`CORS_ORIGIN` 環境變數） | **嚴禁 `*`**：core 的 `CORS_ORIGIN` 是空字串或含 `*` 就拒絕啟動 |
| `allowHeaders` | `Authorization`、`Content-Type` | 僅允許必要 header |
| `allowMethods` | `GET`, `POST`, `PUT`, `DELETE` | 僅允許必要 method；更新一律 PUT 送整筆，契約寫 PATCH 由契約 lint 擋 |
| `maxAge` | `86400`（24 小時） | 減少 preflight 請求 |

CSP 高度依賴應用內容，故骨架**只預設與內容無關的指令**：web 端 `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`（不碰 script／style 的載入）；要收嚴（`script-src`／`style-src` + nonce）時照該端規範的做法。後端 API（無 HTML）用 `default-src 'none'`（**骨架已預設**，見 §0 core delta；某端點改供 HTML 時該端點自己放寬、別繼承）。

---

## 5. 輸入驗證邊界

| 邊界 | 規則 |
|:---|:---|
| HTTP Body（後端） | 依契約生成的 schema 在框架層驗證；產品碼讀不到未經驗證的輸入（做法見該 stack 的規範） |
| Body Size（後端） | 限制 1MB |
| Path/Query Param | 同 HTTP Body：經驗證、轉成契約宣告的型別後才進產品碼 |
| HTTP 回應（後端） | 只送契約列出的欄位：一律經契約生成的型別或 schema 輸出（照原樣送出查到的資料列，會帶出內部欄位）；做法見該 stack 的規範 |
| BFF（web 自己的伺服器端點） | 必須驗證 request body |

---

## 6. 錯誤回應衛生

錯誤回應一律是 ProblemDetails，帶 `type`、`title`、`status`、`detail`、`traceId`；有欄位錯誤時再加 `errors`。`detail` 給使用者看，web 照原樣顯示，所以用介面語言寫：

| 錯誤 | `detail` |
|:---|:---|
| 業務上的拒絕（產品碼依驗收回的 403、404、409 等） | 產品碼寫的說明；`errors` 的欄位訊息也是 |
| 基礎設施的錯誤：框架直接回的（沒登入 401、未知路由 404、壞 JSON 400、Content-Type 不符 415、超過 body 上限 413、限流 429、逾時 504）、資料衝突的 409、未預期的 5xx | 模板寫好的固定文字；不分環境，不帶例外訊息、stack trace、表名、索引名稱與資料值 |

- **追蹤編號**：`traceId` 等於回應的 `X-Request-Id`，由 core 產生，不採用請求帶來的；錯誤的原因用它在 log 查。
- **資料衝突**：唯一鍵、外鍵（含新增時引用了不存在的資料、刪除還被引用的資料）與更新時帶的版本已經不是最新（別人先存了）由基礎設施轉 409，產品碼不自己抓資料庫的錯誤。唯一鍵要指出欄位時、更新怎麼帶版本，寫法見該 stack 的規範。
- **log**：每個請求一行 JSON（方法、路由樣板、狀態碼、耗時、追蹤編號），不記 query string、body 與登入資訊；資料庫錯誤只記錯誤代碼與約束名稱，不記資料值。
- **逾時**：每個請求 30 秒，逾時回 504。

---

## 7. 禁止清單（AI Guardrail）

| 編號 | 規則 | 適用端 |
|:---|:---|:---|
| **G-1** | 前端呼叫後端只用由契約生成的 client（位置見該端規範），後端位址只在該端規範指定的一處由環境變數設定；不直接用原生 `fetch()` 等自己發請求的方式 | web、mobile |
| **G-2** | 禁止 `eval()` / `new Function()` | 全部 |
| **G-3** | Server-side 對外請求的主機必須寫死或來自設定，請求帶來的值只能填在路徑裡（SSRF） | core、web 與 mobile 的 BFF |
| **G-4** | Cookie 設定必須符合 §2 規範 | 全部 |
| **G-5** | 禁止把密鑰／token 原文寫進 log、AI prompt 或產生的程式碼（密鑰一律依 §1 由環境變數／secret store 注入） | 全部 |
| **G-6** | 禁止在 error response 中返回 stack trace 或內部路徑 | 全部 |
| **G-7** | 禁止 Raw SQL：查詢一律參數化（各 stack 禁用的 API 見該 stack 的規範；測試 hooks 豁免） | core |
| **G-8** | 禁止為了讓測試通過而修改或刪除基線（`specs/baseline/` 與各端執行它的步驟）：紅了就修產品碼；只有使用者明確決定放寬某個 Tier 1 值時才隨之修改。這些檔案受保護，改之前 Claude Code 會先問使用者 | 全部 |
| **G-9** | 讀寫檔案的資料夾必須寫死或來自設定，請求帶來的檔名先去掉路徑再用 | core、web 與 mobile 的 BFF |

受保護的檔案列在 `.claude/settings.json` 的 `ask`：資安骨架、lint 與型別設定、架構測試、基線、migration 與版本清單；加套件、升套件的指令也在裡面。改這些檔案、跑這些指令前先說明原因，由使用者確認；不用其他指令或工具繞過這個確認。
