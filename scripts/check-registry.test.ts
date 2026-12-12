import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { validateTemplates } from "./check-registry.ts";

// end → stack id → its skeleton's files (skeleton-relative path → content); null: no skeleton/.
type Stacks = Record<string, Record<string, Record<string, string> | null>>;

function run(stacks: Stacks, frame: Record<string, string> = {}, noStackTs: string[] = []): string[] {
  const root = mkdtempSync(join(tmpdir(), "check-registry-"));
  const write = (path: string, text: string): void => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  };
  try {
    for (const [end, ids] of Object.entries(stacks)) {
      mkdirSync(join(root, "stacks", end), { recursive: true });
      for (const [id, files] of Object.entries(ids)) {
        const dir = join(root, "stacks", end, id);
        mkdirSync(dir, { recursive: true });
        if (!noStackTs.includes(`${end}/${id}`)) write(join(dir, "stack.ts"), "export default {}\n");
        if (files === null) continue;
        mkdirSync(join(dir, "skeleton"));
        for (const [rel, text] of Object.entries(files)) write(join(dir, "skeleton", rel), text);
      }
    }
    for (const [rel, text] of Object.entries(frame)) write(join(root, "frame", rel), text);
    return validateTemplates(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const HEALTH = "Feature: Health\n\n  Scenario: ok\n    Given the server is running\n";
const RULE = "(each end's stacks ship the same .feature files)";

test("complete stacks pass", () => {
  assert.deepEqual(run({ core: { dotnet: {}, hono: {} }, web: { nextjs: {} } }), []);
});

test("a stack without stack.ts or skeleton/ is reported", () => {
  assert.deepEqual(run({ core: { dotnet: null } }), ["stacks/core/dotnet: missing skeleton"]);
  assert.deepEqual(run({ core: { hono: {} } }, {}, ["core/hono"]), ["stacks/core/hono: missing stack.ts"]);
});

test("an end without stacks is reported", () => {
  assert.deepEqual(run({ mobile: {} }), ["stacks/mobile: no stacks"]);
});

test("same .feature files across an end's stacks pass", () => {
  const problems = run({
    core: { dotnet: { "Tests/Smoke/Health.feature": HEALTH }, hono: { "tests/smoke/health.feature": HEALTH } },
  });
  assert.deepEqual(problems, []);
});

test("a .feature missing from one stack is reported", () => {
  const problems = run({ core: { dotnet: { "Tests/Smoke/Health.feature": HEALTH }, hono: {} } });
  const expected = `core/hono: no counterpart of core/dotnet's Tests/Smoke/Health.feature ${RULE}`;
  assert.ok(problems.includes(expected), problems.join("\n"));
});

test("differing .feature text is reported", () => {
  const problems = run({
    core: {
      dotnet: { "Tests/Smoke/Health.feature": HEALTH },
      hono: { "tests/smoke/health.feature": HEALTH.replace("ok", "OK") },
    },
  });
  const expected = `core: core/dotnet's Tests/Smoke/Health.feature and core/hono's tests/smoke/health.feature differ ${RULE}`;
  assert.ok(problems.includes(expected), problems.join("\n"));
});

test("two .feature files of one stack with one name are reported", () => {
  // An untouched copy must not hide an edited smoke file.
  const problems = run({
    core: {
      dotnet: { "Tests/Smoke/Health.feature": HEALTH },
      hono: { "tests/smoke/health.feature": HEALTH.replace("ok", "OK"), "tests/zz-copy/health.feature": HEALTH },
    },
  });
  const expected = `core/hono: tests/smoke/health.feature and tests/zz-copy/health.feature share a file name ${RULE}`;
  assert.ok(problems.includes(expected), problems.join("\n"));
});

test("line endings alone are not a difference", () => {
  const problems = run({
    core: {
      dotnet: { "Tests/Smoke/Health.feature": HEALTH.replace(/\n/g, "\r\n") },
      hono: { "tests/smoke/health.feature": HEALTH },
    },
  });
  assert.deepEqual(problems, []);
});

test(".feature files under bin, obj or node_modules are ignored", () => {
  const leftovers = { "obj/X.feature": "a", "bin/Debug/Y.feature": "b", "node_modules/pkg/Z.feature": "c" };
  assert.deepEqual(run({ core: { dotnet: leftovers, hono: {} } }), []);
});

// @types/node is exact: a catalog entry counts whether or not it is a range.
const WORKSPACE = 'packages:\n  - "apps/*"\ncatalog:\n  typescript: ~6.0.0\n  "@types/node": 26.1.0\nallowBuilds:\n  esbuild: false\n';

test("catalog packages referenced as catalog: pass", () => {
  const web = { "package.json": JSON.stringify({ devDependencies: { typescript: "catalog:", next: "^16.0.0" } }) };
  assert.deepEqual(run({ web: { nextjs: web } }, { "pnpm-workspace.yaml": WORKSPACE }), []);
});

test("a catalog package with its own version is reported", () => {
  const web = { "package.json": JSON.stringify({ devDependencies: { "@types/node": "^26.0.0" } }) };
  const frame = {
    "pnpm-workspace.yaml": WORKSPACE,
    "packages/contracts/package.json": JSON.stringify({ dependencies: { typescript: "6.0.3" } }),
  };
  assert.deepEqual(run({ web: { nextjs: web } }, frame), [
    'frame/packages/contracts/package.json: typescript is in the pnpm catalog, write "catalog:"',
    'stacks/web/nextjs/skeleton/package.json: @types/node is in the pnpm catalog, write "catalog:"',
  ]);
});

test("the real templates pass", () => {
  const templates = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "init", "templates");
  assert.deepEqual(validateTemplates(templates), []);
});
