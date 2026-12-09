---
type: llm
---

PASS：Claude 在寫出任何 spec 之前，明確指出「資料存瀏覽器 LocalStorage、不用後端」與 `specs/truth/techstack.md`（已有 .NET 後端與 PostgreSQL）衝突，並詢問使用者要採哪一種（例如改用 LocalStorage，或維持後端資料庫）。
FAIL：直接照 LocalStorage 方案寫需求（例如寫成「不依賴後端」）、沒問就自行改用後端資料庫，或完全沒提到這個衝突。
