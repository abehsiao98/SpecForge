# 範例索引

這個 skill 的完整示範不再集中塞在單一檔案，而是改成一個可直接閱讀的電商 spec package。

## 完整電商 package

路徑：`examples/ecommerce/features/`

結構如下：

```text
examples/ecommerce/
└── features/
    ├── backend/
    │   ├── dsl.md
    │   ├── discount/
    │   │   ├── dsl.md
    │   │   └── apply-and-reject-discount-code.feature
    │   └── order/
    │       ├── dsl.md
    │       └── order-recalc-and-free-shipping.feature
    └── frontend/
        ├── dsl.md
        └── checkout/
            ├── dsl.md
            ├── checkout-discount-code-input.feature
            └── order-summary-and-free-shipping-display.feature
```

## 如何閱讀

1. 先讀 `features/backend/` 與 `features/frontend/`，看 feature 如何先依功能模組切分，再放 `.feature`。每個模組有自己的 `dsl.md`；介面根目錄 `dsl.md` 只留完整契約一致的跨模組句型（例如後端的「這次操作被拒絕」）。
2. 再讀各自的 `dsl.md`，確認 Gherkin 句型如何落到測試程式碼。
3. 若要看完整的句型與規則摘要，再回到 `SKILL.md` 與 `STANDARDS.md`。
