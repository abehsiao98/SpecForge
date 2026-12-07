# Tech reference loading and minimal context

1. `MUST` 實作前先讀精確參照：`Feature File` phase 或 `NFR 重構` phase 讀該 phase 的 `Shared Must Read` 指定文件與具體部位；`Setup`、`Foundational` 或其他一般 phase 讀該 task 的 `Read`。要求是精確載入，只讀同檔其他位置不算滿足；同輪有多個合法 `[P]` task 時，須分別確認每個 task 的必要參照都已覆蓋。
2. `MUST` `Extra Read` 與其他 artifacts 只在需要時補讀：task 真的列出額外文件，或需補足共享檔案約束、視覺細節、驗證方式、整合決策時才讀。不得把 `tasks.md`、`plan.md`、`research.md`、`contracts/`、`data/`、`ui/` 全部預先全文載入。`Shared Must Read` 已列的文件（如 `ui/ui-plan.md`、`ui/index.html`）是必讀，不是 Extra Read。
3. `SHOULD` 只有當前 task 會修改與前後 task 共用的檔案、共用狀態模型或共用驗證面時，才補讀相鄰 task 的描述與參照；獨立且邊界清楚的單點 task 不必通讀相鄰 task。
4. `MUST` 當前 task 對應 truth-delta 的 `MODIFY` 或 `DELETE` 時，除 `Shared Must Read` 與 `Extra Read` 外，還必須載入或定位受影響的既有 feature scenarios、step definitions、fixtures、helpers、focused tests 與產品分支。`tasks.md` 已列落點就讀指定檔案；未列則先做最小範圍查找並回報 `tasks.md` 缺口。不得只讀最新版 truth feature/dsl 就實作，因為舊測試可能仍在保護過期 truth。
5. `MUST` 寫 code 前依序讀規範（只讀本 task 碰到的端，維持 minimal context）：(1) `specs/truth/techstack.md`；(2) 對應的 `${CLAUDE_PLUGIN_ROOT}/tech-specs/{dotnet-api,nextjs-web,csharp,typescript,security}.md`，只讀本 task 實際碰到的那幾份；(3) `.claude/constitution/`，存在時才讀，且與 tech-spec 衝突時以憲法為準（憲法優先於 tech-spec）。
   - Good：只改 Next.js 頁面 → 讀 `techstack.md`、`nextjs-web.md`、`typescript.md`、`security.md`；有 `.claude/constitution/` 就再讀並以它為準。
   - Bad：不論 task 為何把所有 tech-spec 全讀；或憲法與 tech-spec 衝突時照 tech-spec 做。
