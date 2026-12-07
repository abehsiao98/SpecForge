# OpenAPI 拆檔規則

- Level: `MUST`

## 根檔、api group 與 component

- `specs/truth/contracts/` 不得把全部 path 與全部 schema 寫進同一個 `openapi.yaml`。
- 根檔只放 `info`、`tags` 與 `$ref`；path 依 api group 分檔；parameter 與 schema 寫在 `components/`。根檔的 path 與 component 都以 `$ref` 指向分檔，不在根檔重寫操作本體。
- api group 用該組操作的 tag／業務邊界命名。跨 group 共用的 schema 放 `components/schemas/shared.yaml`；只屬於某一 group 的 schema 放同名檔。
- groups 預設一層：`groups/<api-group>.yaml`。

```text
specs/truth/contracts/
├── openapi.yaml            # paths: /operations/start: $ref: ./groups/工位終端.yaml#/startOperation
├── groups/
│   ├── 工位終端.yaml
│   └── 品檢.yaml
└── components/
    ├── parameters.yaml
    └── schemas/{shared,工位終端,品檢}.yaml
```

## groups 再開一層是 incremental

- groups 底下可再多一個階層區隔不同 groups，但**超過 10 個 yaml 才開**；不到門檻維持 `groups/<api-group>.yaml`，不可因「以後可能變多」或「看起來整齊」提前開層。
- 開層後，根檔 `$ref` 改成 `./groups/<區隔>/<api-group>.yaml#/<operation>`。`components/` 不套用這條，沒被要求時不要連 `components/` 一起加層。
