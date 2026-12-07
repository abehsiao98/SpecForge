# No skipping steps (One-Shot gates)

1. `MUST` One-Shot 每輪任務集恰好 1 個已解鎖且未完成的 task。當前 phase 有 `Parallel Hint` 時，改為 Hint 列出的 `[P]` 批次（不算跳步驟）。未標 `[P]` 的序列 task 即使都已解鎖也不得併輪。`don't stop until deliver` / One-Shot 只代表當前任務集驗證並回寫後再重算下一個 task，不是跳步驟的許可。
2. `MUST` 下列行為一律視為跳步驟，必須立即停止並改回逐步執行；為了「比較快」或使用者寫了 One-Shot 都不例外：
   1. **跳過前置**：略過仍未完成或被 `Dependencies`／phase 阻塞的 task，直接做後面的。
   2. **合併序列步驟**：把多個未標 `[P]`、也無 `Parallel Hint` 的已解鎖 task 併成同一輪實作或同一批回寫。
   3. **Phase 3 寫產品碼**：在 ALIGN / REMOVE / RED / review 寫入產品行為。
   4. **review 沒過就 Green**：Phase 3 review 仍有 issues 或尚未回寫，就開始 Feature Green。
   5. **跨 BDD 步驟**：把 `[BDD-GREEN]` 與 `[BDD-REFACTOR]` 混在同一輪；或讓 `specforge:bdd` 在當前 task 以外吞掉其他 step／後續 Feature phase。
   6. **預做後續交付**：執行當前任務集時順手寫入後續 task 才該交付的測試、實作、重構或整合內容。
   7. **未完成閘門就續跑**：當前任務集尚未驗證或尚未回寫 `[X]`，就開始下一個任務集。
   8. **提前／批次打勾**：未驗證完成就改 `[X]`，或一次把多個尚未各自驗證的 task 打勾。
   9. **越界吞責任**：在 Setup／Foundational／單一 Feature task 中偷做後續故事功能或其他 task 的完成條件。
3. `MUST` `[BDD-GREEN]` / `[BDD-REFACTOR]` 必須單步委派 `specforge:bdd`：本輪只執行對應那一個 `requested step`，以該 phase 的 `Test Scope` 為範疇；禁止同輪連續 Green 與 Refactor，或推進其他 Feature phase。`[BDD-GREEN]` 只做讓 `Test Scope` 轉綠的最小實作；`[BDD-REFACTOR]` 只在綠燈下做 behavior-preserving cleanup。Phase 3 的 ALIGN／REMOVE／RED 不走此規則，不委派 `specforge:bdd`。
4. `MUST` 當前任務集邊界外的交付物不得預做：只改與驗證當前任務集完成條件所必需的檔案；不得因共用模組方便而提前實作後續 task 的行為、測試案例、抽象層或整合接線。Setup 只做本輪新增技術的套件、配置、技術環境與 smoke-test，不寫 DSL 語意或產品行為；Foundational 只建立實作程式、測試共用元件、入口、fixture、helper 與落點骨架並停在「只做／不做」，不偷做完整 Feature，也不寫 Phase 3 的 ALIGN／REMOVE／RED 語意。
5. `MUST` 單一 task（或 `Parallel Hint` 批次中每一個 task）必須先驗證再回寫 `[X]`，回寫完成後才可回到選任務流程。平行批次須各自驗證、各自回寫，不得只驗證其中一個就整批打勾。
