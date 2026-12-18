import type { StackDefinition } from '../../registry.ts'
import { nuget } from './nuget.ts'

export default {
  title: '.NET 10 Minimal API (Reqnroll)',
  summary: 'C# / .NET 10 Minimal API；編譯期分析器與內建輸入驗證',
  slot: 'services/core',
  tools: [
    {
      id: 'dotnet',
      label: '.NET SDK',
      major: 10,
      probe: 'dotnet --list-sdks',
      install: 'https://dotnet.microsoft.com/download/dotnet/10.0',
      purpose: '.NET 的 core（`services/core`）',
    },
  ],
  // dotnet translates its test summary into the UI language; the count pattern reads the English one.
  env: { DOTNET_CLI_UI_LANGUAGE: 'en' },
  // The namespace `Program` would clash with the skeleton's Program class.
  reservedNames: ['program'],
  packages: nuget,
  // The Tier 1 pipeline, the settings, the clock and the banned APIs, the baseline steps, the test
  // harness, the architecture tests and the analyzer, warning and package settings.
  protected: [
    'Api/Program.cs',
    'Api/BannedSymbols.txt',
    'Api/Infrastructure/Settings/**',
    'Api/Infrastructure/Time/**',
    'Api/Infrastructure/ErrorHandling/**',
    'Api/Infrastructure/Observability/**',
    'Api/Infrastructure/Routing/**',
    // appsettings*.json, and Api.settings*.json, which .NET 10 also reads.
    'Api/*settings*.json',
    'Tests/Smoke/**',
    'Tests/Architecture/**',
    'Tests/Hooks/ContainerHooks.cs',
    'Tests/Hooks/ScenarioHooks.cs',
    'Tests/Fixtures/AppFactory.cs',
    'Tests/Fixtures/ClockSteps.cs',
    // The solution file decides which projects `dotnet test` runs; global.json, which SDK builds.
    'Core.slnx',
    '/global.json',
    '/.config/dotnet-tools.json',
    // At any depth: build and analyzer settings (SuppressionTests also checks the folders above the
    // slot) and the version list.
    '**/*.csproj',
    '**/*.rsp',
    '**/Directory.Build.*',
    '**/Directory.Packages.props',
    '**/.editorconfig',
    '**/.globalconfig',
  ],
  // Each writes a version into Directory.Packages.props or the tool manifest.
  packageCommands: ['dotnet add *package *', 'dotnet package add *', 'dotnet package update*', 'dotnet tool install*', 'dotnet tool update*'],
  ignore: ['bin', 'obj', '/Api/Generated', 'TestResults', '*.feature.cs'],
  test: 'dotnet test services/core',
  // Its own build output: the running app locks its files, and `just check` may build beside it.
  dev: 'dotnet watch --non-interactive --project services/core/Api --artifacts-path services/core/Api/bin/watch',
  migration: 'dotnet ef migrations add {{name}} --project services/core/Api --output-dir Infrastructure/Data/Migrations',
  testServer: {
    run: 'dotnet run --project services/core/Api --no-launch-profile',
    env: {
      // In Development the core applies the migrations when it starts.
      ASPNETCORE_ENVIRONMENT: 'Development',
      ASPNETCORE_URLS: 'http://localhost:5100',
      ConnectionStrings__DefaultConnection:
        'Host=localhost;Port=5433;Database={{PROJECT_DB_NAME}};Username=postgres;Password=dev-only-postgres-password',
      CORS_ORIGIN: 'http://localhost:3100',
    },
  },
  install: ['dotnet restore services/core', 'dotnet tool restore'],
  // The NuGet packages, the ones they bring in included.
  audit: ['dotnet package list --project services/core --vulnerable --include-transitive'],
  // Counted apart, so the architecture tests cannot stand in for zero scenarios.
  verify: [
    {
      run: 'dotnet test services/core --filter "FullyQualifiedName~.Tests.Architecture."',
      count: { pattern: /Passed:\s+(\d+)/, sample: 'Passed!  - Failed:     0, Passed:     3, Skipped:     0, Total:     3' },
    },
    {
      run: 'dotnet test services/core --filter "FullyQualifiedName!~.Tests.Architecture."',
      count: { pattern: /Passed:\s+(\d+)/, sample: 'Passed!  - Failed:     0, Passed:     6, Skipped:     0, Total:     6' },
    },
  ],
  techstack: {
    bdd: '核心 `core`：**Reqnroll**（xUnit + WebApplicationFactory）',
    end: '**`core`**（`services/core`）',
    features: '`specs/truth/features/core/` 由後端 Reqnroll 執行',
    section: `### 後端（\`services/core\`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | 依功能切片，切片只依賴共用層與 codegen 產物 |
| 執行環境 | \`.NET\` Minimal API | 後端執行環境與路由（\`IEndpointModule\` 自動註冊） |
| Request 驗證 | \`NSwag\` DTO（由契約生成）+ \`AddValidation()\` | API 邊界的格式與必填驗證 |
| 錯誤格式 | ProblemDetails（RFC 9457） | \`AppExceptionHandler\` 將領域例外轉成標準錯誤回應；資料衝突回 409 |
| 日誌 | \`ILogger\`（console 每行一個 JSON） | 每個請求一行，帶追蹤編號；未預期錯誤帶例外 |
| 時間 | 注入的 \`TimeProvider\`；\`GetBusinessToday()\` | 業務時區的「今天」；讀系統時間與本機時區的 API 由 BannedApiAnalyzers 禁掉 |`,
    data: [
      '| 主鍵產生 | `Guid.CreateVersion7()` | UUID v7，應用層產生 |',
      '| ORM | `EF Core` + `Npgsql` | 資料存取與 entity configuration |',
    ],
    tests: [
      '| 後端 BDD techstack | `Reqnroll` + `xUnit` + `WebApplicationFactory` + `Testcontainers.PostgreSql` + `FakeTimeProvider` | 後端 E2E：跑 `specs/truth/features/core/` Gherkin，in-process 打 API 並驗 DB 權威狀態；時間由「現在時間是…」設定 |',
      '| 架構守門（後端） | `ArchUnitNET` | VSA 切片隔離；業務程式不讀設定 |',
      '| Lint / Format（後端） | Roslyn analyzers（含 `BannedApiAnalyzers`）+ `dotnet format`（SDK 內建） | 程式碼規則與排版；禁用的 API 列在 `Api/BannedSymbols.txt` |',
    ],
    toolchain: [
      '| 契約 codegen（後端） | `NSwag` | 由 `specs/truth/contracts/openapi.yaml` 生成 .NET DTO |',
      '| NuGet 套件（後端） | Central Package Management | 版本都在 `services/core/Directory.Packages.props` |',
    ],
  },
} satisfies StackDefinition
