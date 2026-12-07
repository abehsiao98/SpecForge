# Rule 1 - 需求與 techstack 衝突時必須問使用者，不得照單全收

- Level: `MUST`
- 需求若指定了儲存方式、執行環境、框架或部署形態，且與 `specs/truth/techstack.md` 不一致，必須以 Skill tool 呼叫 `specforge:clarify` 詢問使用者，不得自行採納需求、也不得自行改成 techstack 的選擇。
- 未收到回答前停止；回答後，以使用者決定為準寫入 spec（若決定改變 techstack，交給 `specforge:technical-research` 處理，本 skill 不寫 truth）。
- 需求未涉及上述面向，或與 `techstack.md` 一致，不必問。

## Good Example

需求寫「資料存 LocalStorage」，`techstack.md` 為 PostgreSQL 後端：這是衝突，呼叫 `specforge:clarify` 問「要改用 LocalStorage，還是維持後端資料庫？」。

## Bad Example

直接寫成 NFR「不依賴後端」。這等於無聲接受與 techstack 矛盾的需求。
