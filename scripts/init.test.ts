import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  assemble,
  deriveNames,
  filesUnder,
  fill,
  highestRelease,
  passedIn,
  pinVersions,
  STACKS,
  unpinned,
} from "../skills/init/scripts/init.ts";
import { loadFrame, loadStacks, type PackageSource } from "../stacks/registry.ts";
import { npm } from "../stacks/frame/npm.ts";
import { nuget } from "../stacks/core/dotnet/nuget.ts";

const INIT = join(import.meta.dirname, "..", "skills", "init", "scripts", "init.ts");

type Seen = { name: string; range: string };

function rangesIn(source: PackageSource, path: string, text: string): Seen[] {
  const seen: Seen[] = [];
  source.rewrite(path, text, (name, range) => {
    seen.push({ name, range });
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
  const result = spawnSync(process.execPath, [INIT, "names", "Program"], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /program/);
});

test("the highest stable release wins by number, not by publish order", () => {
  assert.equal(highestRelease(["19.3.1", "19.1.10", "20.0.0-rc.1"]), "19.3.1");
  assert.equal(highestRelease(["10.0.0-rc.2"]), undefined);
});

test("npm: only the catalog's ranges are pinned, and comments survive", () => {
  const text = [
    "packages:",
    '  - "apps/*"',
    'savePrefix: ""',
    "catalog: # shared toolchain",
    "  # why",
    "  typescript: ~6.0.0",
    "# a comment at column 0 does not end the catalog",
    '  "@types/node": ^26.0.0 # node 26',
    "  pg: 8.16.3",
    "allowBuilds:",
    "  esbuild: false",
    "",
  ].join("\r\n");
  assert.deepEqual(rangesIn(npm, "pnpm-workspace.yaml", text), [
    { name: "typescript", range: "~6.0.0" },
    { name: "@types/node", range: "^26.0.0" },
  ]);
  const pinned = npm.rewrite("pnpm-workspace.yaml", text, (name) => (name === "typescript" ? "6.0.3" : "26.1.0"));
  assert.equal(pinned, text.replace("~6.0.0", "6.0.3").replace("^26.0.0", "26.1.0"));
});

test("npm: a range in package.json is never pinned there, so it fails init", () => {
  const text = '{ "dependencies": { "a": "catalog:", "b": "workspace:*", "c": "^1.0.0" }, "peerDependencies": { "d": ">=9" } }';
  assert.deepEqual(rangesIn(npm, "package.json", text), []);
  assert.deepEqual(npm.ranges("package.json", text), [["c", "^1.0.0"]]);
});

test("npm: the loose reading finds ranges the catalog rewrite does not", () => {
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
  ].join("\r\n");
  assert.deepEqual(npm.ranges("pnpm-workspace.yaml", workspace), [
    ["zod", "^4.0.0"],
    ["next", "^16.0.0"],
    ["react", "^18.0.0"],
  ]);
  assert.deepEqual(npm.ranges("pnpm-workspace.yaml", "catalog: { zod: ^4.0.0 }\n"), [["catalog", "{ zod: ^4.0.0 }"]]);
});

test("NuGet: Directory.Packages.props versions are pinned; project files hold none", () => {
  const props = [
    "<Project>",
    '  <ItemGroup>',
    '    <PackageVersion Include="Microsoft.EntityFrameworkCore" Version="10.*" />',
    '    <PackageVersion Include="xunit" Version="2.9.3" />',
    '    <PackageVersion Include="NSwag.MSBuild" Version="*" />',
    "  </ItemGroup>",
    "</Project>",
  ].join("\n");
  assert.deepEqual(rangesIn(nuget, "Directory.Packages.props", props), [
    { name: "Microsoft.EntityFrameworkCore", range: "10.*" },
    { name: "NSwag.MSBuild", range: "*" },
  ]);
  const pinned = nuget.rewrite("Directory.Packages.props", props, (name) => (name === "NSwag.MSBuild" ? "14.8.0" : "10.0.16"));
  assert.equal(pinned, props.replace('"10.*"', '"10.0.16"').replace('Version="*"', 'Version="14.8.0"'));
  assert.deepEqual(nuget.ranges("Directory.Packages.props", pinned), []);
  assert.deepEqual(rangesIn(nuget, "Tests/Tests.csproj", '<PackageReference Include="xunit" />'), []);
});

test("NuGet: the loose reading finds ranges the rewrite does not", () => {
  const csproj = [
    '<PackageReference Include="xunit" Version="2.9.3" />',
    '<PackageReference Include="NSwag.MSBuild" PrivateAssets="all" Version="*" />',
    "<PackageVersion Include='Reqnroll' Version='3.*' />",
    '<PackageReference Include="Npgsql">',
    "  <Version>10.*</Version>",
    "</PackageReference>",
    '<PackageReference Include="Npgsql" VersionOverride="10.*" />',
  ].join("\n");
  assert.deepEqual(nuget.ranges("a.csproj", csproj), [
    ["NSwag.MSBuild", "*"],
    ["Reqnroll", "3.*"],
    ["Npgsql", "10.*"],
    ["Npgsql", "10.*"],
  ]);
});

test("a placeholder alone on its line indents each line of its value; an empty value removes the line", () => {
  const text = "catalog:\n  zod: ^4.0.0\n  {{CATALOG}}\nallowBuilds:\n  {{ALLOW_BUILDS}}\ncheck:\n    {{CHECK}}\nname: {{NAME}}\n";
  const values = { CATALOG: "hono: ^5.0.0\n# why\npg: ^8.0.0", ALLOW_BUILDS: "", CHECK: "a\nb", NAME: "shop" };
  assert.equal(
    fill(text, values),
    "catalog:\n  zod: ^4.0.0\n  hono: ^5.0.0\n  # why\n  pg: ^8.0.0\nallowBuilds:\ncheck:\n    a\n    b\nname: shop\n",
  );
});

test("pinning takes the newest release in the range and reports a newer one outside it", async () => {
  const fake: PackageSource = {
    ...npm,
    releases: async (name) =>
      name === "hono"
        ? { all: ["5.0.0", "5.3.1", "6.0.0", "7.0.0-rc.1"], inRange: ["5.0.0", "5.3.1"] }
        : { all: ["8.16.3"], inRange: ["8.16.3"] },
  };
  const file = { path: "pnpm-workspace.yaml", text: "catalog:\n  hono: ^5.0.0\n  pg: ^8.0.0\n" };
  const pinned = await pinVersions([file], [fake], tmpdir());
  assert.equal(pinned.files[0]?.text, "catalog:\n  hono: 5.3.1\n  pg: 8.16.3\n");
  assert.deepEqual(pinned.newer, ["hono：範圍 ^5.0.0 鎖定 5.3.1，最新 6.0.0"]);
  assert.deepEqual(unpinned(pinned.files, [fake], ""), []);
});

test("every check that counts reads its own sample summary", async () => {
  const frame = await loadFrame(STACKS);
  for (const stack of await loadStacks(STACKS, frame)) {
    for (const { run, count } of stack.verify) {
      if (count !== undefined) assert.ok(passedIn(`\x1b[32m${count.sample}\x1b[0m`, count.pattern) > 0, `${stack.id}: ${run}`);
    }
  }
});

test("a project gets its norms, protected paths, checks, root files and every stack's catalog entries", async () => {
  const frame = await loadFrame(STACKS);
  const all = await loadStacks(STACKS, frame);
  assert.deepEqual(all.map((s) => `${s.end}/${s.id}`), ["core/dotnet", "core/hono", "web/nextjs"]);
  const build = (core: string) =>
    assemble(frame, all.filter((s) => s.end !== "core" || s.id === core), [npm, nuget], deriveNames("My Shop"), "/p");
  const dotnetProject = build("dotnet");
  const dotnet = dotnetProject.outputs;
  const outputs = build("hono").outputs;
  assert.ok(dotnetProject.verbatim.some((c) => c.to.replaceAll("\\", "/") === "/p/global.json"));
  for (const { path, text: body } of [...dotnet, ...outputs]) assert.doesNotMatch(body, /\{\{[A-Z]/, path);
  const csharp = dotnet.find((o) => o.path.replaceAll("\\", "/") === "/p/.claude/rules/core/csharp.md");
  assert.match(csharp?.text ?? "", /namespace MyShop\.Features\./);

  const text = (path: string): string => {
    const found = outputs.find((o) => o.path.replaceAll("\\", "/") === `/p/${path}`);
    assert.ok(found, path);
    return found.text;
  };

  const ask = (JSON.parse(text(".claude/settings.json")) as { permissions: { ask: string[] } }).permissions.ask;
  assert.ok(ask.includes("Edit(/specs/baseline/**)"));
  assert.ok(ask.includes("Edit(/services/core/src/app.ts)"));
  assert.ok(ask.includes("Edit(/apps/web/next.config.ts)"));
  assert.ok(ask.includes("Edit(/**/eslint.config.*)"));
  assert.ok(!ask.some((rule) => rule.includes("Program.cs")));
  assert.ok(ask.includes("Edit(/**/package.json)"));
  assert.ok(ask.includes("Bash(pnpm* add *)"));
  assert.ok(ask.includes("PowerShell(pnpm* add *)"));
  assert.ok(ask.includes("Bash(npx *shadcn*)"));
  assert.ok(!ask.some((rule) => rule.includes("(dotnet")));
  const dotnetSettings = dotnet.find((o) => o.path.replaceAll("\\", "/") === "/p/.claude/settings.json")?.text ?? "";
  assert.ok(dotnetSettings.includes('"Edit(/services/core/**/.editorconfig)"'));
  assert.ok(dotnetSettings.includes('"Edit(/global.json)"'));
  assert.ok(dotnetSettings.includes('"Edit(/services/core/Api/Program.cs)"'));
  assert.ok(dotnetSettings.includes('"Bash(dotnet add *package *)"'));
  assert.ok(dotnetSettings.includes('"PowerShell(dotnet add *package *)"'));

  assert.match(text(".claude/rules/core/hono-api.md"), /^---\npaths:\n {2}- "services\/core\/\*\*"\n---\n\n# /);
  assert.match(text(".claude/rules/web/nextjs-web.md"), /^---\npaths:\n {2}- "apps\/web\/\*\*"\n/);
  assert.match(text(".claude/rules/security.md"), /^---\npaths:\n/);

  assert.match(text("justfile"), /\ncheck:\n {4}just lint-contracts\n {4}pnpm --filter core lint\n/);
  const workspace = text("pnpm-workspace.yaml");
  assert.match(workspace, /\n {2}hono: \^5\.0\.0\n/);
  assert.match(workspace, /\n {2}next: \^16\.0\.0\n/);
  assert.match(workspace, /\n {2}sharp: true\n/);
  assert.match(text("specs/truth/techstack.md"), /cucumber-js/);
});

test("create neither overwrites a file nor writes into an existing slot", () => {
  const root = mkdtempSync(join(tmpdir(), "init-create-"));
  try {
    writeFileSync(join(root, "package.json"), "{}");
    mkdirSync(join(root, "services", "core"), { recursive: true });
    const result = spawnSync(process.execPath, [INIT, "create", "My Shop", "--core", "hono", "--dir", root], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /已存在/);
    assert.match(result.stderr, /package\.json/);
    assert.match(result.stderr, /services[\\/]core/);
    assert.equal(existsSync(join(root, "pnpm-workspace.yaml")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the output a skeleton declares is not copied", () => {
  const root = mkdtempSync(join(tmpdir(), "init-files-"));
  try {
    const paths = [
      "Tests/Smoke/Health.feature",
      "Tests/Smoke/Health.feature.cs",
      "OBJ/x.json",
      "Program.cs",
      "Generated/Contracts.g.cs",
      "Features/Generated/Kept.cs",
    ];
    for (const path of paths) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), "");
    }
    assert.deepEqual([...filesUnder(root, ["bin", "obj", "/Generated", "*.feature.cs"])].sort(), [
      "Features/Generated/Kept.cs",
      "Program.cs",
      "Tests/Smoke/Health.feature",
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
