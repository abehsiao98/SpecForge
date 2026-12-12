import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  deriveNames,
  filesUnder,
  highestRelease,
  passedIn,
  renderTechstack,
  rewriteRanges,
  unpinned,
} from "../skills/init/scripts/init.ts";
import { loadStacks } from "../skills/init/scripts/stacks.ts";

const INIT = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "init");
const TEMPLATES = join(INIT, "templates");

type Seen = { registry: string; name: string; range: string };

function rangesIn(path: string, text: string): Seen[] {
  const seen: Seen[] = [];
  rewriteRanges(path, text, (pin) => {
    seen.push({ ...pin });
    return undefined;
  });
  return seen;
}

test("names derive from the title", () => {
  assert.deepEqual(deriveNames("  My Shop 2 "), {
    title: "My Shop 2",
    description: "My Shop 2 Platform",
    name: "my-shop-2",
    namespace: "MyShop2",
    dbName: "my_shop_2_dev",
  });
});

test("a title with no English name needs --name, which must be kebab-case", () => {
  assert.throws(() => deriveNames("我的商店"), /--name/);
  assert.equal(deriveNames("我的商店", "my-shop").namespace, "MyShop");
  assert.throws(() => deriveNames("我的商店", "My_Shop"), /不合格/);
  assert.throws(() => deriveNames('a "quoted" title'), /不可含/);
});

test("the project cannot take the name of an end's package", () => {
  assert.throws(() => deriveNames("Web", undefined, ["core", "web"]), /--name/);
  assert.throws(() => deriveNames("Shop", "core", ["core", "web"]), /不可是/);
});

test("names refuses what any stack reserves, chosen or not", () => {
  const result = spawnSync(process.execPath, [join(INIT, "scripts", "init.ts"), "names", "Program"], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /program/);
});

test("the highest stable release wins by number, not by publish order", () => {
  assert.equal(highestRelease(["19.3.1", "19.1.10", "20.0.0-rc.1"]), "19.3.1");
  assert.equal(highestRelease(["10.0.0-rc.2"]), undefined);
});

test("package.json: dependency ranges are pinned in place; peer, workspace, catalog and exact stay", () => {
  const text = [
    "{",
    '  "name": "web",',
    '  "dependencies": {',
    '    "@proj/shared": "workspace:*",',
    '    "hono": "^5.0.0",',
    '    "zod": "catalog:"',
    "  },",
    '  "devDependencies": {',
    '    "server-only": "latest",',
    '    "pg": "8.16.3"',
    "  },",
    '  "peerDependencies": {',
    '    "eslint": ">=9.0.0"',
    "  }",
    "}",
    "",
  ].join("\n");
  assert.deepEqual(rangesIn("x/package.json", text), [
    { registry: "npm", name: "hono", range: "^5.0.0" },
    { registry: "npm", name: "server-only", range: "latest" },
  ]);
  const pinned = rewriteRanges("x/package.json", text, (pin) => (pin.name === "hono" ? "5.0.3" : "0.0.1"));
  assert.equal(pinned, text.replace('"^5.0.0"', '"5.0.3"').replace('"latest"', '"0.0.1"'));
});

test("pnpm-workspace.yaml: only the catalog's entries are ranges; comments survive", () => {
  const text = [
    "packages:",
    '  - "apps/*"',
    'savePrefix: ""',
    "catalog: # shared toolchain",
    "  # why",
    "  typescript: ~6.0.0",
    "# a comment at column 0 does not end the catalog",
    '  "@types/node": ^26.0.0 # node 26',
    "allowBuilds:",
    "  esbuild: false",
    "",
  ].join("\r\n");
  assert.deepEqual(rangesIn("pnpm-workspace.yaml", text), [
    { registry: "npm", name: "typescript", range: "~6.0.0" },
    { registry: "npm", name: "@types/node", range: "^26.0.0" },
  ]);
  const pinned = rewriteRanges("pnpm-workspace.yaml", text, (pin) => (pin.name === "typescript" ? "6.0.3" : "26.1.0"));
  assert.equal(pinned, text.replace("~6.0.0", "6.0.3").replace("^26.0.0", "26.1.0"));
});

test("csproj: NuGet floating versions are ranges, exact versions are not", () => {
  const text = [
    '<PackageReference Include="Microsoft.EntityFrameworkCore" Version="10.*" />',
    '<PackageReference Include="xunit" Version="2.9.3" />',
    '<PackageReference Include="NSwag.MSBuild" Version="*">',
  ].join("\n");
  assert.deepEqual(rangesIn("services/core/DotnetApi.csproj", text), [
    { registry: "nuget", name: "Microsoft.EntityFrameworkCore", range: "10.*" },
    { registry: "nuget", name: "NSwag.MSBuild", range: "*" },
  ]);
});

test("after pinning, a range in a line rewriteRanges does not read is still caught", () => {
  const packageJson = '{ "dependencies": { "a": "1.2.3", "b": "workspace:*" }, "devDependencies": { "c": "^1.0.0" } }';
  assert.deepEqual(unpinned({ path: "package.json", text: packageJson }), ["package.json：c ^1.0.0"]);
  const workspace = [
    "catalog: # shared",
    "    zod: ^4.0.0",
    "# web",
    "  '@types/node': 26.1.0",
    "  next: ^16.0.0",
    "catalogs:",
    "  legacy:",
    "    react: ^18.0.0",
    "allowBuilds:",
    "  esbuild: false",
    "",
  ];
  assert.deepEqual(unpinned({ path: "pnpm-workspace.yaml", text: workspace.join("\r\n") }), [
    "pnpm-workspace.yaml：zod ^4.0.0",
    "pnpm-workspace.yaml：next ^16.0.0",
    "pnpm-workspace.yaml：react ^18.0.0",
  ]);
  assert.deepEqual(unpinned({ path: "pnpm-workspace.yaml", text: "catalog: { zod: ^4.0.0 }\n" }), [
    "pnpm-workspace.yaml：catalog { zod: ^4.0.0 }",
  ]);
  const csproj = [
    '<PackageReference Include="xunit" Version="2.9.3" />',
    '<PackageReference Include="NSwag.MSBuild" PrivateAssets="all" Version="*" />',
    "<PackageReference Include='Reqnroll' Version='3.*' />",
    '<PackageReference Include="Npgsql">',
    "  <Version>10.*</Version>",
    "</PackageReference>",
  ].join("\n");
  assert.deepEqual(unpinned({ path: "a.csproj", text: csproj }), [
    "a.csproj：NSwag.MSBuild *",
    "a.csproj：Reqnroll 3.*",
    "a.csproj：Npgsql 10.*",
  ]);
  const props = '<PackageVersion Include="xunit" Version="2.*" />';
  assert.deepEqual(unpinned({ path: "Directory.Packages.props", text: props }), ["Directory.Packages.props：xunit 2.*"]);
});

test("every check that counts reads its own sample summary", async () => {
  const stacks = await loadStacks(join(TEMPLATES, "stacks"));
  for (const stack of stacks) {
    for (const { run, count } of stack.verify) {
      if (count !== undefined) assert.ok(passedIn(`\x1b[32m${count.sample}\x1b[0m`, count.pattern) > 0, `${stack.id}: ${run}`);
    }
  }
});

test("create neither overwrites a file nor writes into an existing slot", () => {
  const root = mkdtempSync(join(tmpdir(), "init-create-"));
  const create = () =>
    spawnSync(process.execPath, [join(INIT, "scripts", "init.ts"), "create", "My Shop", "--core", "hono", "--dir", root], {
      encoding: "utf8",
    });
  try {
    writeFileSync(join(root, "package.json"), "{}");
    mkdirSync(join(root, "services", "core"), { recursive: true });
    const result = create();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /已存在/);
    assert.match(result.stderr, /package\.json/);
    assert.match(result.stderr, /services[\\/]core/);
    assert.equal(existsSync(join(root, "pnpm-workspace.yaml")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("generated files and build output are not copied", () => {
  const root = mkdtempSync(join(tmpdir(), "init-files-"));
  try {
    for (const path of ["Tests/Smoke/Health.feature", "Tests/Smoke/Health.feature.cs", "obj/x.json", "Program.cs"]) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), "");
    }
    assert.deepEqual([...filesUnder(root)].map((p) => p.replaceAll("\\", "/")).sort(), [
      "Program.cs",
      "Tests/Smoke/Health.feature",
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("every stack directory loads, and its techstack fills the template", async () => {
  const stacks = await loadStacks(join(TEMPLATES, "stacks"));
  assert.deepEqual(stacks.map((s) => `${s.end}/${s.id}`), ["core/dotnet", "core/hono", "web/nextjs"]);
  for (const stack of stacks) assert.ok(existsSync(stack.skeleton), stack.skeleton);
  const chosen = stacks.filter((s) => s.id !== "dotnet");
  const techstack = renderTechstack(deriveNames("My Shop"), chosen);
  assert.doesNotMatch(techstack, /\{\{/);
  assert.match(techstack, /cucumber-js/);
  assert.match(techstack, /playwright-bdd/);
});
