import type { ModuleDefinition } from '../registry.ts'

// The one program that runs the reviewed Gherkin against every end, from outside it
// (packages/acceptance). It knows no feature and no stack: bindings.yaml says how each sentence is done
// and checked, and each stack's `acceptance` how its end starts.
export default {
  slot: 'packages/acceptance',
  fills: {
    CATALOG: `"@cucumber/gherkin": 43.1.2
"@cucumber/messages": 35.0.0
"@playwright/test": 1.66.1
yaml: 2.9.1`,
  },
  verify: [{ run: 'pnpm -C packages/acceptance lint' }, { run: 'pnpm -C packages/acceptance typecheck' }],
  // actions.ts is the product's: what it adds can only do something, never check.
  protected: ['packages/acceptance/src/**', 'packages/acceptance/eslint.rules.ts'],
  ignore: ['packages/acceptance/shots'],
  languages: ['typescript'],
  toolchain: [
    '| 通用測試 | `packages/acceptance`（`@cucumber/gherkin` + `Playwright` + `pg`） | 照 `specs/truth/features/` 的 Gherkin 與 `bindings.yaml`，從外面測每一端：`just accept <端> [功能]` |',
    '| 突變測試（後端） | `Stryker`（.NET 是 `dotnet-stryker`） | 故意改壞程式的一小處，看通用測試會不會紅：`just mutate <起點> <功能>` |',
  ],
} satisfies ModuleDefinition
