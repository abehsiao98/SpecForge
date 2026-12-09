# SpecForge hooks

Plugin-level hooks. Whenever the SpecForge plugin is enabled, Claude Code merges
them with the user and project hooks, so they run in every session, not only
during `/build`. Declared in `hooks/hooks.json` under the required top-level `"hooks"`
key, in the same shape as `settings.json`.

## `lint-contracts.ts` — auto-lint the OpenAPI contract

**Event:** `PostToolUse`, matcher `Write|Edit`, with two handlers filtered by
`if`: `Edit(**/specs/truth/contracts/**)` and `Write(**/specs/truth/contracts/**)`.
One `if` holds exactly one permission rule, hence one handler per tool; the
leading `**/` matches the folder at any depth (`dir/**` would only match it
under the working directory). Other edits never start `node`. Verified on
Windows (backslash paths): writes elsewhere skip the hook, Write and Edit under
the contracts folder fire it.

After any edit whose `file_path` is under `specs/truth/contracts/`, the hook runs
the same lint the definition-of-done rule already requires
(`skills/implement/rules/definition-of-done-verify-and-writeback.md`, and
`重構計畫.md` §6):

```
npx --yes @redocly/cli@2 lint specs/truth/contracts/openapi.yaml   # cwd = project root; uses the project's redocly.yaml
```

**Why a hook:** that lint was previously enforced only as a prose `MUST`, which
the model can skip. The hook makes it a hard, automatic check at edit time.

**Behaviour (PostToolUse exit-code semantics):**
- Lint passes → exit 0 (silent).
- Lint fails → exit 2; the Redocly errors are written to stderr and fed back to
  Claude to fix (the tool already ran, so this doesn't block — it's feedback).
- Edit isn't under `specs/truth/contracts/`, or no `openapi.yaml` there → exit 0
  (no-op). The script keeps this path check as a second line of defence behind
  the `if` filter.
- `npx`/node can't run → exit 1 (non-blocking notice); the DoD rule is the backstop.

Cross-platform: pure Node + exec-form invocation (`node <script>` via `args`, no
shell), so it runs the same on Windows (PowerShell/Git Bash) and POSIX. The script
is TypeScript that Node runs directly (built-in type stripping, so no build step
and no dependency); keep it to erasable syntax (no `enum` or `namespace`). The lint
runs from the project root, so Redocly picks up the project's `redocly.yaml`
(extends `recommended`, with `no-empty-servers`/`info-license` off).

Validate after changes: `claude plugin validate .` from the plugin root, then
`/reload-plugins` or a new session.
