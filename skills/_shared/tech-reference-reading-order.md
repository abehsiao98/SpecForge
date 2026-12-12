# 技術規範讀取順序

所有「寫 code 前要讀規範」的 skill（`specforge:implement`、`specforge:bdd`）共用這一份；各 skill 只補自己的觸發時機與委派關係。

寫 code 前依序讀（只讀本 task／本輪實際碰到的端，維持 minimal context）：

1. `specs/truth/techstack.md`
2. 對應的 `${CLAUDE_PLUGIN_ROOT}/tech-specs/{dotnet-api,hono-api,nextjs-web,csharp,typescript,security}.md`：只讀本 task 實際碰到的那幾份，不因 task 無關就全讀。後端依 techstack.md 的後端分類對應：core=.NET 讀 `dotnet-api`＋`csharp`，core=Hono 讀 `hono-api`＋`typescript`。
3. `.claude/constitution/`：存在時才讀；與 tech-spec 衝突時以憲法為準（憲法優先於 tech-spec）。
