# `packages/contracts` brick Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract the OpenAPI-generated TS typed client out of `apps/web` into a shared frame package `packages/contracts`, so web (and later mobile/BFF) consume one generated `@{{PROJECT_NAME}}/contracts` instead of each regenerating.

**Architecture:** New frame package generates `types + @hey-api/client-fetch` from the core contract (`specs/truth/contracts/openapi.yaml`) via openapi-ts; output is a gitignored, init-generated TS source barrel consumed by workspace siblings (no build step, mirroring `packages/shared`). web drops its own generation and depends on the package. `init` generates the client after install, before the web smoke.

**Tech Stack:** pnpm workspace, TypeScript, `@hey-api/openapi-ts` (bundles `@hey-api/client-fetch`), Next.js (consumer).

**Spec:** `docs/2026-12-11-packages-contracts-design.md` (approved 2026-12-11). Parent architecture: `docs/2026-12-08-multi-stack-design.md` decisions C & H.

## Global Constraints

- Versions resolved at init, exact pinned (no `^`/`~`); `client-fetch` ships inside openapi-ts → **no separate package/placeholder**.
- Generated output is a build product: **gitignored, init-generated, never hand-edited** (mirror web's current `lib/api`).
- ASCII filenames; content may be Chinese.
- Do **not** touch `services/core` (.NET's NSwag codegen is independent).
- Package layout mirrors `packages/shared`: `@{{PROJECT_NAME}}/<name>`, `private`, `"type":"module"`, exports `.ts` source, no build.
- web's existing `server-only` / fetch discipline is unchanged; this brick does not add BFF, mobile, or client config (runtime base-URL config is a `/build`-time concern).

## Review Focus

- **Empty-paths starter contract:** the shipped `openapi.yaml` has `paths: {}` plus a `$ref` to `components/schemas/shared.yaml`; `generate` must succeed and resolve the external `$ref` (not error on empty paths). → Task 2 verify runs `generate` on the real frame contract and asserts it exits 0 with output files emitted.
- **Generate-before-typecheck ordering:** web's `tsc`/smoke assume `@{{PROJECT_NAME}}/contracts` already resolves; if init generates after the web smoke, a fresh scaffold fails. → Task 2 places the generate step before web ops in `init` Step 5, and the verify runs generate→web gate in that order.
- **web lint false-positive from the new dep:** the generated client uses `fetch` internally; web's `no-restricted-globals`/boundaries must not fire on web *importing* the package (fetch lives inside the lint-ignored generated package, not web source). → Task 2 verify asserts `web lint` stays green.
- **Stale ignore references:** after removing web's `lib/api` from biome/eslint/tsconfig, web no longer emits `lib/api`; confirm no stale-ignore/"path not found" and the web gate is green. → Task 2 verify.
- **Core-only project (no web):** `{{OPENAPI_TS_VERSION}}` in `packages/contracts` is resolved via the web stack's `PLACEHOLDERS.md`; a web-less project would leave it unresolved. Out of current scope — v1 always selects web. Not tested; recorded here so the coupling is explicit when a web-less path is added.

---

### Task 1: Create `packages/contracts` and prove generation

**Files:**
- Create: `skills/init/templates/frame/packages/contracts/package.json`
- Create: `skills/init/templates/frame/packages/contracts/openapi-ts.config.ts`
- Create: `skills/init/templates/frame/packages/contracts/tsconfig.json`
- Modify: `skills/init/templates/frame/.gitignore` (ignore the generated output dir)

**Interfaces:**
- Produces: a workspace package named `@{{PROJECT_NAME}}/contracts` with a `generate` script (`openapi-ts`) and a root export `.` → the generated barrel; consumed by Task 2's web rewire.

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "@{{PROJECT_NAME}}/contracts",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": {
    "generate": "openapi-ts",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "@hey-api/openapi-ts": "{{OPENAPI_TS_VERSION}}",
    "@{{PROJECT_NAME}}/tsconfig": "workspace:*",
    "typescript": "{{TYPESCRIPT_VERSION}}"
  }
}
```

- [ ] **Step 2: Write `openapi-ts.config.ts`**

```ts
import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../specs/truth/contracts/openapi.yaml',
  output: { path: 'src/', clean: true },
  plugins: ['@hey-api/client-fetch'],
})
```

- [ ] **Step 3: Write `tsconfig.json`** — extends `@{{PROJECT_NAME}}/tsconfig/base`, add `moduleResolution: "bundler"`, `module: "ESNext"`, `noEmit: true`, `include: ["src"]`. (Base lacks module settings; the generated ESM client needs them to typecheck standalone.)

- [ ] **Step 4: Add the generated dir to `frame/.gitignore`** — mirror the existing `lib/api` entry; ignore `packages/contracts/src/` (match whatever glob form the file already uses for `lib/api`).

- [ ] **Step 5: Prove generation (throwaway, Docker-free)** — instantiate a minimal workspace (`frame` + `packages/contracts`, placeholders resolved), `pnpm install`, then `pnpm --filter "@<proj>/contracts" run generate`.
Run: `node D:/_sf_verify/instantiate-core.js`-style replica is .NET-only; reuse the web throwaway path instead — fold this into Task 2's full instantiate rather than a separate mini-workspace if that's lighter.
Expected: `generate` exits 0; `src/` contains the emitted files incl. a barrel. **Observe the barrel filename**; if it is not `src/index.ts`, set `exports["."]` to the real barrel. Then `pnpm --filter "@<proj>/contracts" run typecheck` exits 0.

- [ ] **Step 6: Commit**

```bash
git add skills/init/templates/frame/packages/contracts skills/init/templates/frame/.gitignore
git commit -m "feat(init): add packages/contracts (shared openapi-ts client)"
```

---

### Task 2: Rewire web to consume contracts, wire init generation, verify Docker-free green

**Files:**
- Modify: `skills/init/templates/stacks/web/nextjs/skeleton/package.json` (drop `generate` script + `@hey-api/openapi-ts` devDep; add `"@{{PROJECT_NAME}}/contracts": "workspace:*"` to dependencies)
- Delete: `skills/init/templates/stacks/web/nextjs/skeleton/openapi-ts.config.ts`
- Modify: `skills/init/templates/stacks/web/nextjs/skeleton/biome.json` (remove `!**/lib/api`)
- Modify: `skills/init/templates/stacks/web/nextjs/skeleton/eslint.config.mjs` (remove `lib/api/**` from `ignores`)
- Modify: `skills/init/templates/stacks/web/nextjs/skeleton/tsconfig.json` (remove `lib/api` from `exclude`)
- Modify: `skills/init/SKILL.md` (Step 5: add contracts generate before web smoke)
- Modify: `skills/init/templates/stacks/web/nextjs/skeleton/PLACEHOLDERS.md` (annotate that `{{OPENAPI_TS_VERSION}}` now feeds `packages/contracts`, not web)

**Interfaces:**
- Consumes: `@{{PROJECT_NAME}}/contracts` from Task 1.

- [ ] **Step 1: Edit web `package.json`** — remove `"generate": "openapi-ts"` and the `@hey-api/openapi-ts` devDependency; add `"@{{PROJECT_NAME}}/contracts": "workspace:*"` under dependencies (alongside `@{{PROJECT_NAME}}/shared`).

- [ ] **Step 2: Delete web `openapi-ts.config.ts`.**

- [ ] **Step 3: Remove the three `lib/api` ignore references** — `biome.json` (`"!**/lib/api"`), `eslint.config.mjs` (`'lib/api/**'`), `tsconfig.json` (`"lib/api"`).

- [ ] **Step 4: Edit `init` SKILL.md Step 5** — after `pnpm install` and before the web smoke, add: `pnpm --filter "@{{PROJECT_NAME}}/contracts" run generate` (so the typed client exists before web typecheck/BDD). Keep the step's "any failure stops & reports" discipline.

- [ ] **Step 5: Annotate web `PLACEHOLDERS.md`** — note `{{OPENAPI_TS_VERSION}}` now resolves the dep in `packages/contracts` (frame), consumed by web; keep the resolution command line.

- [ ] **Step 6: Verify full web gate, Docker-free** — instantiate a fresh throwaway (`frame` incl. `packages/contracts` + web, placeholders resolved), `pnpm install`, `pnpm --filter "@<proj>/contracts" run generate`, then the web gate:
Run: `pnpm --filter web lint` → 0 warnings/errors; `pnpm --filter web typecheck` → exit 0; `pnpm --filter web exec bddgen && pnpm --filter web exec playwright test` → `passed ≥ 1`, no failed.
Expected: all green — proving web no longer self-generates, imports resolve, the removed ignores cause no stale-config issue, the starter contract (empty paths + `$ref`) generates cleanly, and the baseline CSP still renders.

- [ ] **Step 7: Commit**

```bash
git add skills/init
git commit -m "refactor(init): web consumes @proj/contracts instead of self-generating"
```

---

## Self-Review notes

- **Spec coverage:** design's "新套件" → Task 1; "web 改動" (5 points) → Task 2 Steps 1–3; "init SOP" → Task 2 Step 4; "placeholder" → Task 2 Step 5; "驗證(Docker-free)" → Task 2 Step 6. All covered.
- **Proportion:** plan ≈ spec length; code blocks are the two pinned config files only (values the implementer can't invent). Barrel/exports left to observe at generate — the one genuinely generator-dependent value.
- **Type consistency:** package name `@{{PROJECT_NAME}}/contracts` and the dep string are identical across Task 1 (package.json name), Task 2 Step 1 (web dep), and Task 2 Step 4 (init filter).
