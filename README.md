# specforge

一個 Claude Code plugin。你用自然語言談想法，AI 產出規格、程式和測試，做出能一輪一輪加功能的系統。

你只需要思考、決定和審查，不用讀程式。

> 開發中。這份寫的是設計的樣子，標「🚧」的還沒做好，進度在 [docs/plan.md](docs/plan.md)。

## 開始使用

### 環境需求

| 工具 | 版本 | 用途 |
| --- | --- | --- |
| Claude Code | 最新版 | 執行這個 plugin |
| Node.js | 26 以上 | 跑腳本和 TypeScript 的程式 |
| pnpm | 11 以上 | 裝套件 |
| Docker Desktop | 要先啟動 | 開發和測試用的 PostgreSQL |
| just | 1.42 以上 | 執行專案的指令，例如 `just check` |
| Git | 2 以上 | 記錄每一輪改了什麼 |
| .NET SDK | 10 | .NET 後端用。目前選 Hono 也會檢查，所以都要裝 |

`/new-project` 一開始會全部檢查一次，缺的會告訴你怎麼裝。

### 啟動

先把這個 repo 抓下來，再到一個空的資料夾（不能在別的 git repo 裡）執行：

```
claude --plugin-dir <specforge 的位置> --permission-mode auto
```

`--permission-mode auto` 讓一般的動作不逐一問你，裝套件和改受保護的檔案還是會問。

### 三個指令

| 指令 | 做什麼 | 你要做的 |
| --- | --- | --- |
| `/new-project` | 建立專案，一個專案跑一次 | 取名稱、選技術 |
| `/discuss-requirements` | 把想法談成規格 | 回答問題，最後審一次 |
| `/build-product` | 照規格做到測試全部通過 | 確認大的結構變更，做完操作成品 |

之後要加功能或改需求，就再跑一次後面兩個。成品不對，直接跟 `/build-product` 說哪裡不對。

### 可以選的技術

| 端 | 技術 |
| --- | --- |
| 後端（選一種） | .NET 10 Minimal API、Hono |
| 前端（🚧 可以複選） | Next.js、🚧 Expo |

資料庫用 PostgreSQL。

## 為什麼這樣設計

AI 寫程式很快，但常見三個問題：猜錯你的意思、測試是綠的但東西是錯的、越改越亂。這個框架針對這三件事。

### 1. 規格是唯一真相

先談成規格，再寫程式。每一種規格只有一份：

| 要管的事 | 寫在哪裡 |
| --- | --- |
| 業務規則 | Gherkin |
| API 的形狀和限制 | OpenAPI |
| 資料表和關聯 | DBML |
| 畫面 | 點得動的 HTML 雛形 |

規格不綁技術，所以同一份規格可以換一種後端重做，也可以再加一種前端。

### 2. 技術寫進模板，AI 只寫業務

| 誰 | 寫什麼 |
| --- | --- |
| 模板 | 架構、資安、錯誤處理、通用測試（🚧）這類每個系統都一樣的 |
| AI | 功能資料夾裡的業務程式 |
| 腳本 | 固定、重複的工作 |

架構用 VSA（Vertical Slice Architecture）：一個功能的程式放在一起，加功能就是加資料夾，不用改共用的檔案。

### 3. 不為每個功能寫測試 🚧

測試程式只有一支，用 TypeScript 寫，放在模板裡。它直接跑你審過的 Gherkin，從外面操作產品：對後端送請求、查資料庫，對網頁開瀏覽器。

```
Gherkin ─┐
         ├─→ 通用測試 ─┬─→ 後端（.NET 或 Hono）＋ PostgreSQL
綁定 ────┘             └─→ 網頁（Next.js）
```

「綁定」是一份對照表，寫明一句 Gherkin 對應哪個 API、哪個欄位、畫面上的哪個按鈕。所以改需求時改的是規格和綁定，不是測試程式；重構和換技術時，測試也不用跟著改。

### 4. 一層一層把關

| 把關 | 擋什麼 |
| --- | --- |
| 測試先紅再綠 | 沒做到的規則 |
| 突變測試 🚧 | 假綠：故意改壞程式，測試沒紅就是驗得不夠 |
| lint、型別檢查、架構測試 | 過時的寫法、分層錯誤、不必要的公開 |
| 資安基線 | 模板的防禦被改壞 |
| 重構 | 工具看不出來的，例如職責混在一起。先用最簡單的改法，不夠才套設計模式 |

能用工具擋的就不寫成規範，因為規範只是提醒，AI 可能沒照做。

## 流程

```
/new-project            建立專案
      ↓
/discuss-requirements   一直問到你說停 → 驗收 Gherkin → 雛形 → 【你審】
      ↓
/build-product
  1. 設計資料表和 API → 【大的結構變更你確認】
  2. 寫綁定，由另一個 AI 審 🚧
  3. 先做後端，再做網頁，一個功能一個功能來：
       紅燈 → 綠燈 → 重構 → 突變測試（只有後端 🚧）
  4. 畫面和雛形比對
  5. 全部檢查通過 → commit → 完成報告
      ↓
【你操作成品】→ 想改或想加功能，回到 /discuss-requirements
```

第 2 步現在是舊做法：AI 替每一端各寫一份 Gherkin 和測試程式，再由另一個 AI 審測試。

## 每個 skill 做什麼

一個 skill 只負責一件事，要改那件事只動那一個。你直接用的只有三個，其他的由它們叫，各自在新的對話裡跑，只靠檔案交接。

| skill | 誰叫它 | 做什麼 | 產出 |
| --- | --- | --- | --- |
| `new-project` | 你 | 檢查環境、產生專案、跑過全部檢查 | 整個專案、`techstack.md` |
| `discuss-requirements` | 你 | 問清楚需求，交給你審 | 審過的規格 |
| `write-acceptance-rules` | `discuss-requirements` | 把需求寫成 Gherkin | `acceptance/` |
| `draw-prototype` | `discuss-requirements` | 畫點得動的雛形 | `ui/` |
| `build-product` | 你 | 照 `tasks.md` 一步一步做完 | `tasks.md`、commit、完成報告 |
| `design-database` | `build-product` | 設計資料表 | `data-model.dbml` |
| `design-api` | `build-product` | 設計 API | `openapi.yaml` 和它引用的檔案 |
| `write-bindings` | `build-product` | 🚧 寫綁定。現在是替每一端寫 Gherkin 和說明 | 🚧 `bindings.yaml`，現在是 `.feature` 和 `dsl.md` |
| `write-test-code` | `build-product` | 寫測試程式，通用測試做好後刪掉 | 測試程式 |
| `review-bindings` | `build-product` | 🚧 審綁定。現在是審測試會不會假綠 | 只回報，不改檔案 |
| `write-product-code` | `build-product` | 寫業務程式到測試變綠，照雛形改畫面 | 產品程式 |
| `refactor-product-code` | `build-product` | 測試通過後整理程式，改壞就還原 | 整理過的程式 |

每個 skill 的結構都一樣，後三個資料夾需要才有：

| 檔案 | 放什麼 |
| --- | --- |
| `SKILL.md` | 什麼時候用、流程的每一步 |
| `rules/` | 這個 skill 的規定，做到那一步才載入 |
| `templates/` | 產出的格式，AI 只填 placeholder |
| `scripts/` | 固定的工作，由程式做 |

流程的每一步都用標籤開頭，例如 `[READ]`、`[ASK]`、`[RUN]`。標籤的意思寫在[憲法](shared-rules/constitution.md)，每個 skill 都照它，所以 AI 知道每一步要做什麼，人也看得懂。

## 中間產物

都在你的專案裡：

```
specs/
├── truth/                     系統現在的樣子，每一種規格只有這一份
│   ├── techstack.md           用了哪些技術
│   ├── features/              Gherkin 和綁定（🚧）
│   ├── contracts/             API（OpenAPI）
│   └── data/                  資料表（DBML）
├── baseline/                  資安基線，AI 要改得先經你同意
└── plans/
    └── 001-discount-code/     每一輪一個資料夾，做完就不再改
        ├── acceptance/        你審的 Gherkin
        ├── ui/                你審的雛形，用瀏覽器打開
        └── tasks.md           做到哪裡，中斷了可以接著做

services/core/                 後端
apps/web/                      網頁
packages/contracts/            從 API 契約產生的程式，不手寫
```

你要看的只有 `acceptance/` 和 `ui/`，加上結構變更時的說明。

## 不做的

- 不支援 Claude 以外的模型。
- 只支援用 `/new-project` 建立的專案，不升級舊專案，只有通用測試碼有錯時更新測試碼。
- 不做微服務、桌面版和 PWA。

## 想改這個框架

| 想知道 | 看哪裡 |
| --- | --- |
| 要做成什麼樣子 | [docs/intent.md](docs/intent.md) |
| 做到哪裡、接下來做什麼 | [docs/plan.md](docs/plan.md) |
| 為什麼這樣做 | [docs/decisions.md](docs/decisions.md) |
| 怎麼加一種技術 | [docs/adding-a-stack.md](docs/adding-a-stack.md) |
| 給 AI 的工作規定 | [CLAUDE.md](CLAUDE.md) |
