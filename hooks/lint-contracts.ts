#!/usr/bin/env node
// SpecForge PostToolUse hook: auto-lint the OpenAPI contract.
//
// Fires after Write/Edit; hooks.json's `if` filter already limits it to the
// contracts folder. If the edited file is under
// `specs/truth/contracts/`, run the same OpenAPI lint the definition-of-done
// rule requires (`npx --yes @redocly/cli@2 lint specs/truth/contracts/openapi.yaml`) and, on failure, feed
// the errors back to Claude (exit 2) so they get fixed immediately instead of
// relying on the model to remember the prose MUST rule.
//
// Cross-platform: pure Node + a shell-resolved `npx` (works on Windows cmd and
// POSIX sh). Runs from the project root so Redocly picks up the project's redocly.yaml.
// TypeScript, run directly by Node (type stripping): keep to erasable syntax only.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** The part of the PostToolUse event this hook reads. */
interface HookEvent {
  tool_input?: { file_path?: unknown };
}

const MARKER = 'specs/truth/contracts/';

function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let raw = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk: string) => (raw += chunk));
    process.stdin.on('end', () => resolve(raw));
    // If no stdin is attached, don't hang.
    setTimeout(() => resolve(raw), 2000).unref();
  });
}

const raw = await readStdin();

let data: HookEvent;
try {
  data = JSON.parse(raw || '{}') as HookEvent;
} catch {
  process.exit(0); // not our business if we can't parse the event
}

const filePath = data?.tool_input?.file_path;
if (typeof filePath !== 'string' || filePath.length === 0) process.exit(0);

// length-preserving normalization, so the index maps back onto the original path
const idx = filePath.replace(/\\/g, '/').indexOf(MARKER);
if (idx === -1) process.exit(0); // edit was not under specs/truth/contracts/ -> no-op

const root = filePath.slice(0, idx) || '.'; // project dir that holds specs/truth/contracts/
const rel = 'specs/truth/contracts/openapi.yaml';
const openapi = path.join(root, rel);
if (!existsSync(openapi)) process.exit(0); // nothing to lint against

// Mirror the definition-of-done command exactly: run from the project root, so
// Redocly discovers the project's redocly.yaml (its config lives at the root).
const res = spawnSync(`npx --yes @redocly/cli@2 lint ${rel}`, {
  cwd: root,
  encoding: 'utf8',
  shell: true,
});

if (res.error || res.status === null) {
  // Tooling couldn't run (e.g. npx/node missing). Surface it as a non-blocking
  // notice (exit 1) — don't fail the edit over an environment problem, and don't
  // exit 0 (a PostToolUse hook that exits 0 is silent). The DoD rule backstops.
  process.stderr.write(
    `[specforge] could not run OpenAPI contract lint (${res.error?.message ?? 'spawn failed'}); skipping.\n`,
  );
  process.exit(1);
}

const out = `${res.stdout ?? ''}${res.stderr ?? ''}`.trim();

if (res.status === 0) {
  // Pass: stay silent. A PostToolUse hook that exits 0 shows nothing to Claude.
  process.exit(0);
}

// Lint ran and failed: feed the errors back to Claude so it fixes the contract.
process.stderr.write(
  `[specforge] OpenAPI contract lint FAILED for ${openapi.replace(/\\/g, '/')}. Fix the contract before continuing:\n\n${out}\n`,
);
process.exit(2);
