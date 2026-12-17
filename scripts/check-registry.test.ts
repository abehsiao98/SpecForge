import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { validateStacks } from "./check-registry.ts";

const STACKS = join(import.meta.dirname, "..", "stacks");

// Runs the checks on a copy of the real stacks/ tree after `change` edits it.
async function run(change: (root: string) => void): Promise<string[]> {
  const root = mkdtempSync(join(tmpdir(), "check-registry-"));
  try {
    cpSync(STACKS, root, { recursive: true, filter: (src) => !/[\\/](obj|bin|node_modules)$/.test(src) });
    change(root);
    return await validateStacks(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

function replace(path: string, from: string, to: string): void {
  const text = readFileSync(path, "utf8");
  assert.ok(text.includes(from), `${path} has no ${from}`);
  writeFileSync(path, text.replace(from, to));
}

test("the real stacks pass", async () => {
  assert.deepEqual(await validateStacks(STACKS), []);
});

test("features live only in the frame's baseline, which every end has", async () => {
  const problems = await run((root) => {
    write(join(root, "core", "hono", "skeleton", "tests", "smoke", "extra.feature"), "Feature: x\n");
    rmSync(join(root, "frame", "skeleton", "specs", "baseline", "web"), { recursive: true });
  });
  assert.deepEqual(problems, [
    "frame: no baseline features for the web end (skeleton/specs/baseline/web/)",
    "core/hono: tests/smoke/extra.feature is a feature; baseline features live in the frame",
  ]);
});

test("npm versions live only in the catalog, each name once", async () => {
  const problems = await run((root) => {
    const manifest = join(root, "web", "nextjs", "skeleton", "package.json");
    replace(manifest, '"next": "catalog:"', '"next": "^16.0.0"');
    replace(manifest, '"zustand": "catalog:"', '"zustand": "catalog:",\n    "left-pad": "catalog:"');
    replace(join(root, "core", "hono", "stack.ts"), "drizzle-kit: 0.31.11", "drizzle-kit: 0.31.11\nzod: 4.6.7\nzustand: 5.1.0");
  });
  assert.deepEqual(problems, [
    'web/nextjs: package.json: next is "^16.0.0"; write "catalog:" and put the range in the catalog',
    "web/nextjs: package.json: left-pad is not in the frame's catalog or this stack's CATALOG fill",
    "core/hono: zod is in the frame's catalog already",
    "core/hono and web/nextjs both list zustand; move it to the frame's catalog",
  ]);
});

test("every version is written exact; a range anywhere is caught", async () => {
  const problems = await run((root) => {
    replace(join(root, "frame", "skeleton", "pnpm-workspace.yaml"), "pg: 8.23.1", "pg: ^8.0.0");
    replace(join(root, "core", "hono", "stack.ts"), "hono: 5.0.3", "hono: ^5.0.0");
    replace(join(root, "core", "dotnet", "skeleton", "Directory.Packages.props"), 'Include="xunit" Version="2.9.3"', 'Include="xunit" Version="2.*"');
    replace(join(root, "frame", "skeleton", "compose.yaml"), "image: postgres:17.12", "image: postgres:17");
  });
  const note = "write an exact version (ranges change only through the upgrade-stacks skill)";
  assert.deepEqual([...problems].sort(), [
    `core/dotnet: Directory.Packages.props: xunit is "2.*"; ${note}`,
    `core/hono: CATALOG fill: hono is "^5.0.0"; ${note}`,
    `frame: compose.yaml: postgres is "17"; ${note}`,
    `frame: pnpm-workspace.yaml: pg is "^8.0.0"; ${note}`,
  ].sort());
});

test("a core stack makes migrations, named by {{name}}", async () => {
  await assert.rejects(
    run((root) => replace(join(root, "core", "hono", "stack.ts"), " --name {{name}}'", "'")),
    /stacks\/core\/hono\/stack\.ts 的欄位缺少或寫錯：migration/,
  );
});

test("a core stack says how the web tests start it, in values just can quote", async () => {
  await assert.rejects(
    run((root) => replace(join(root, "core", "hono", "stack.ts"), "  testServer: {", "  testServers: {")),
    /stacks\/core\/hono\/stack\.ts 的欄位缺少或寫錯：testServer/,
  );
  await assert.rejects(
    run((root) => replace(join(root, "core", "dotnet", "stack.ts"), "Username=postgres;", "Username=\\'postgres\\';")),
    /stacks\/core\/dotnet\/stack\.ts 的欄位缺少或寫錯：testServer/,
  );
});

test("a protected glob that matches no file is reported", async () => {
  const problems = await run((root) => {
    replace(join(root, "core", "dotnet", "stack.ts"), "'Api/Program.cs',", "'Api/Programs.cs',");
    replace(join(root, "core", "dotnet", "stack.ts"), "'/global.json',", "'/globals.json',");
    replace(join(root, "frame", "frame.ts"), "'justfile',", "'Justfile',");
  });
  assert.deepEqual(problems, [
    "frame: protected Justfile matches no file",
    "core/dotnet: protected Api/Programs.cs matches no file",
    "core/dotnet: protected /globals.json matches no file",
  ]);
});

test("no project gets two files on one path, case ignored", async () => {
  const problems = await run((root) => {
    write(join(root, "core", "dotnet", "root", "Justfile"), "");
    write(join(root, "core", "hono", "root", ".claude", "settings.json"), "{}");
  });
  assert.deepEqual(problems, [
    "core/dotnet + web/nextjs: 兩個來源都寫到 justfile",
    "core/hono + web/nextjs: 兩個來源都寫到 .claude/settings.json",
  ]);
});

test("norms do not link to each other; only the frame's carry paths:", async () => {
  const problems = await run((root) => {
    replace(join(root, "frame", "rules", "security.md"), "---\npaths:\n", "---\nglobs:\n");
    write(join(root, "core", "hono", "rules", "extra.md"), "---\npaths: x\n---\n\nSee [the norm](./hono-api.md).\n");
  });
  assert.deepEqual(problems, [
    "frame: rules/security.md needs a paths: frontmatter",
    "core/hono: rules/extra.md links to another file; name it instead",
    "core/hono: rules/extra.md has frontmatter; init adds paths: from the slot",
  ]);
});
