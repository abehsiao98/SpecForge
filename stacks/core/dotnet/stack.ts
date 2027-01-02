import type { StackDefinition } from '../../registry.ts'
import { nuget } from './nuget.ts'

export default {
  title: '.NET 11 Minimal API',
  summary: 'C# / .NET 11 Minimal API；編譯期分析器與內建輸入驗證',
  slot: 'services/core',
  languages: ['csharp'],
  tools: [
    {
      id: 'dotnet',
      label: '.NET SDK',
      major: 11,
      probe: 'dotnet --list-sdks',
      install: 'https://dotnet.microsoft.com/download/dotnet/11.0',
      purpose: '.NET 的 core（`services/core`）',
    },
  ],
  // dotnet translates its test summary into the UI language; the count pattern reads the English one.
  env: { DOTNET_CLI_UI_LANGUAGE: 'en' },
  // The namespace `Program` would clash with the skeleton's Program class.
  reservedNames: ['program'],
  packages: nuget,
  // The Tier 1 pipeline, the settings, the clock and the banned APIs, the data access, the migrations,
  // the baseline steps, the test harness, the architecture tests and the build, warning and package
  // settings. The analyzers' .editorconfig and .globalconfig are the C# module's.
  protected: [
    'Api/Program.cs',
    'Api/BannedSymbols.txt',
    'Api/Infrastructure/Settings/**',
    'Api/Infrastructure/Time/**',
    'Api/Infrastructure/ErrorHandling/**',
    'Api/Infrastructure/Http/**',
    'Api/Infrastructure/Observability/**',
    'Api/Infrastructure/Routing/**',
    // The data conventions, the row stamps and the shared writes; the tables' configurations are not.
    'Api/Infrastructure/Data/*.cs',
    // Written by `just migration`; a hand edit (a value for the rows already there) is the user's call.
    '**/Infrastructure/Data/Migrations/**',
    // appsettings*.json, and Api.settings*.json, which .NET also reads.
    'Api/*settings*.json',
    'ArchitectureTests/**',
    'AcceptanceHost/**',
    'MutationTests/**',
    'Tests/Smoke/**',
    'Tests/Hooks/ContainerHooks.cs',
    'Tests/Hooks/ScenarioHooks.cs',
    'Tests/Fixtures/AppFactory.cs',
    'Tests/Fixtures/ClockSteps.cs',
    // The solution file decides which projects `dotnet test` runs; global.json, which SDK builds and how the tests run.
    'Core.slnx',
    '/global.json',
    '/.config/dotnet-tools.json',
    // How the contract becomes the C# types the endpoints read and answer.
    'Api/nswag.json',
    // At any depth: build settings (SuppressionTests also checks the folders above the slot) and the
    // version list.
    '**/*.csproj',
    '**/*.rsp',
    '**/Directory.Build.*',
    '**/Directory.Packages.props',
  ],
  // Each writes a version into Directory.Packages.props or the tool manifest.
  packageCommands: ['dotnet add *package *', 'dotnet package add *', 'dotnet package update*', 'dotnet tool install*', 'dotnet tool update*'],
  ignore: ['bin', 'obj', '/Api/Generated', 'TestResults', '*.feature.cs'],
  test: 'dotnet test --solution services/core/Core.slnx',
  acceptance: 'dotnet run --project services/core/AcceptanceHost',
  mutation: {
    run: 'node services/core/MutationTests/mutation.ts',
    code: ['services/core/Api/*.cs', ':(exclude)services/core/Api/Infrastructure/Data/Migrations'],
  },
  // Its own build output: the running app locks its files, and `just check` may build beside it.
  dev: 'dotnet watch --non-interactive --project services/core/Api --artifacts-path services/core/Api/bin/watch',
  migration: {
    add: 'dotnet ef migrations add {{name}} --project services/core/Api --output-dir Infrastructure/Data/Migrations',
    files: ['Api/Infrastructure/Data/Migrations/*.cs'],
    except: ['Api/Infrastructure/Data/Migrations/*.Designer.cs', 'Api/Infrastructure/Data/Migrations/*ModelSnapshot.cs'],
    until: 'override void Down(',
    risks: [
      { pattern: /\.DropTable\(/, means: '刪除資料表：表裡的資料一起刪掉' },
      { pattern: /\.DropColumn\(/, means: '刪除欄位：欄位裡的資料一起刪掉' },
      { pattern: /\.Rename(Table|Column)\(/, means: '改資料表或欄位的名稱：還用舊名稱的查詢會失敗' },
      { pattern: /\.AlterColumn</, means: '改欄位的型別、長度或必填：舊資料可能轉不過去，或要先補值' },
      // Each call ends at its semicolon; a column for the rows already there that needs a value.
      { pattern: /\.AddColumn<[^;]*nullable: false/, means: '既有的資料表加必填欄位：舊資料要補值（沒寫就補 0 或空字串）' },
      // A table this migration creates has no rows yet: (?<!…) skips the keys of one created above.
      {
        pattern:
          /\.(?:AddUniqueConstraint\(|CreateIndex\((?=[^;]*unique: true))\s*name: "[^"]+",\s*(?:schema: "[^"]+",\s*)?table: "([^"]+)"(?<!\.CreateTable\(\s*name: "\1"[\s\S]*)/,
        means: '既有的資料表加唯一鍵：舊資料不能有重複的值，否則套用時失敗',
      },
      {
        pattern:
          /\.AddForeignKey\(\s*name: "[^"]+",\s*(?:schema: "[^"]+",\s*)?table: "([^"]+)"(?<!\.CreateTable\(\s*name: "\1"[\s\S]*)/,
        means: '既有的資料表加外鍵：舊資料參照的資料都要存在，否則套用時失敗',
      },
    ],
  },
  testServer: {
    run: 'dotnet run --project services/core/Api --no-launch-profile',
    env: {
      // In Development the core applies the migrations when it starts.
      ASPNETCORE_ENVIRONMENT: 'Development',
      ASPNETCORE_URLS: 'http://localhost:5100',
      ConnectionStrings__DefaultConnection:
        'Host=localhost;Port=5433;Database={{PROJECT_DB_NAME}};Username=postgres;Password=dev-only-postgres-password',
      CORS_ORIGIN: 'http://localhost:3100',
      // The tests send far more in a second than a person does.
      RATE_LIMIT_PER_SECOND: '1000000',
    },
  },
  install: ['dotnet restore services/core', 'dotnet tool restore'],
  // The NuGet packages, the ones they bring in included.
  audit: ['dotnet package list --project services/core --vulnerable --include-transitive'],
  // Counted apart, so the architecture tests cannot stand in for zero scenarios. They need no Docker.
  verify: [
    {
      run: 'dotnet test --project services/core/ArchitectureTests',
      count: { pattern: /succeeded: (\d+)/, sample: 'Test run summary: Passed!\n  total: 3\n  failed: 0\n  succeeded: 3\n  skipped: 0' },
    },
    {
      run: 'dotnet test --project services/core/Tests',
      count: { pattern: /succeeded: (\d+)/, sample: 'Test run summary: Passed!\n  total: 6\n  failed: 0\n  succeeded: 6\n  skipped: 0' },
    },
    { run: 'just accept core' },
  ],
  techstack: {
    end: '**`core`**（`services/core`）',
    section: `### 後端（\`services/core\`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | 依功能切片，切片只依賴共用層與 codegen 產物 |
| 執行環境 | \`.NET\` Minimal API | 後端執行環境與路由（\`IEndpointModule\` 自動註冊） |
| Request 驗證 | 嵌進組件的契約 | 照契約檢查請求、去掉單行文字的前後空白、回契約寫的提示；DTO 由 \`NSwag\` 從契約生成 |
| 登入（預留） | \`Microsoft.AspNetCore.Authentication.JwtBearer\` | 只驗 token，照契約決定哪個 API 要登入 |
| 錯誤格式 | ProblemDetails（RFC 9457） | \`AppExceptionHandler\` 將領域例外轉成標準錯誤回應；資料衝突回 409 |
| 日誌 | \`ILogger\`（console 每行一個 JSON） | 每個請求一行，帶追蹤編號；未預期錯誤帶例外 |
| 時間 | 注入的 \`TimeProvider\`；\`GetBusinessToday()\` | 業務時區的「今天」；讀系統時間與本機時區的 API 由 BannedApiAnalyzers 禁掉 |`,
    data: [
      '| 主鍵產生 | `Guid.CreateVersion7()` | UUID v7，應用層產生 |',
      '| ORM | `EF Core` + `Npgsql` | 資料存取與 entity configuration |',
    ],
    tests: [
      '| 基線測試（後端） | `Reqnroll` + `xUnit` + `WebApplicationFactory` | 只跑 `specs/baseline/core/`：資安、時鐘、資料慣例 |',
      '| 架構守門（後端） | `ArchUnitNET` | VSA 切片隔離；`Domain` 不用框架；業務程式不讀設定 |',
      '| Lint / Format（後端） | Roslyn analyzers（含 `BannedApiAnalyzers`、`SonarAnalyzer.CSharp`）+ `dotnet format`（SDK 內建） | 程式碼規則與排版；禁用的 API 列在 `Api/BannedSymbols.txt` |',
    ],
    toolchain: [
      '| 契約 codegen（後端） | `NSwag` | 由 `specs/truth/contracts/openapi.yaml` 生成 .NET DTO |',
      '| NuGet 套件（後端） | Central Package Management | 版本都在 `services/core/Directory.Packages.props` |',
    ],
  },
} satisfies StackDefinition
