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
import { docker } from "../stacks/frame/docker.ts";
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

test("NuGet: the local tool manifest's versions are pinned too", () => {
  const manifest = [
    "{",
    '  "version": 1,',
    '  "isRoot": true,',
    '  "tools": {',
    '    "dotnet-ef": {',
    '      "version": "10.*",',
    '      "commands": ["dotnet-ef"]',
    "    }",
    "  }",
    "}",
  ].join("\n");
  assert.ok(nuget.holds("/p/.config/dotnet-tools.json"));
  assert.deepEqual(rangesIn(nuget, ".config/dotnet-tools.json", manifest), [{ name: "dotnet-ef", range: "10.*" }]);
  const pinned = nuget.rewrite(".config/dotnet-tools.json", manifest, () => "10.0.1");
  assert.equal(pinned, manifest.replace('"10.*"', '"10.0.1"'));
  assert.deepEqual(nuget.ranges(".config/dotnet-tools.json", pinned), []);
  // The loose reading parses the JSON, so a shape the rewrite misses is still reported.
  const nested = '{"tools": {"dotnet-ef": {"extra": {}, "version": "10.*"}, "other": {"commands": []}}}';
  assert.deepEqual(rangesIn(nuget, ".config/dotnet-tools.json", nested), []);
  assert.deepEqual(nuget.ranges(".config/dotnet-tools.json", nested), [["dotnet-ef", "10.*"], ["other", ""]]);
});

test("Docker: compose.yaml's major tags are pinned to a major.minor; any other tag floats", async () => {
  const compose = "services:\n  db:\n    image: postgres:17\n\n  cache:\n    image: redis\n";
  assert.ok(docker.holds("/p/compose.yaml"));
  assert.ok(!docker.holds("/p/docker-compose.yml"));
  assert.deepEqual(rangesIn(docker, "compose.yaml", compose), [{ name: "postgres", range: "17" }]);
  const pinned = docker.rewrite("compose.yaml", compose, () => "17.12");
  assert.equal(pinned, compose.replace("postgres:17", "postgres:17.12"));
  assert.deepEqual(docker.ranges("compose.yaml", pinned), [["redis", "latest"]]);
  await assert.rejects(docker.releases("postgres", "17-alpine", "/p"), /主版號/);
  // A comment or quotes keep the rewrite away, but the loose reading still reports the tag.
  assert.deepEqual(docker.ranges("compose.yaml", "    image: postgres:16  # old\n    image: \"redis:7\"\n"), [
    ["postgres", "16"],
    ["redis", "7"],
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
    assemble(frame, all.filter((s) => s.end !== "core" || s.id === core), [npm, docker, nuget], deriveNames("My Shop"), "/p");
  const dotnetProject = build("dotnet");
  const dotnet = dotnetProject.outputs;
  const outputs = build("hono").outputs;
  assert.ok(dotnetProject.verbatim.some((c) => c.to.replaceAll("\\", "/") === "/p/global.json"));
  // Its versions are pinned, so it is no plain copy.
  assert.ok(dotnet.some((o) => o.path.replaceAll("\\", "/") === "/p/.config/dotnet-tools.json"));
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
  assert.ok(dotnetSettings.includes('"Bash(dotnet tool install*)"'));
  assert.ok(dotnetSettings.includes('"Edit(/.config/dotnet-tools.json)"'));
  assert.ok(ask.includes("Edit(/compose.yaml)"));
  const dotnetJustfile = dotnet.find((o) => o.path.replaceAll("\\", "/") === "/p/justfile")?.text ?? "";
  assert.match(dotnetJustfile, /\nmigration name:\n {4}dotnet ef migrations add \{\{name\}\} --project services\/core\/Api /);
  // The project's names are filled into the core's test server too.
  assert.match(
    dotnetJustfile,
    /\ncore-for-tests \$ASPNETCORE_ENVIRONMENT='Development' [^\n]*\$ConnectionStrings__DefaultConnection='Host=localhost;Port=5433;Database=my_shop_dev;[^']*' [^\n]*: db-test\n {4}dotnet run --project services\/core\/Api --no-launch-profile\n/,
  );
  const dotnetWorkspace = dotnet.find((o) => o.path.replaceAll("\\", "/") === "/p/pnpm-workspace.yaml")?.text ?? "";
  assert.match(dotnetWorkspace, /\n {2}pg: \^8\.0\.0\n/);

  assert.match(text(".claude/rules/core/hono-api.md"), /^---\npaths:\n {2}- "services\/core\/\*\*"\n---\n\n# /);
  assert.match(text(".claude/rules/web/nextjs-web.md"), /^---\npaths:\n {2}- "apps\/web\/\*\*"\n/);
  assert.match(text(".claude/rules/security.md"), /^---\npaths:\n/);

  assert.match(text("justfile"), /\ncheck:\n {4}just lint-contracts\n {4}just generate\n {4}pnpm --filter core lint\n/);
  assert.match(text("justfile"), /\n\[parallel\]\n\[private\]\nservers: dev-core dev-web\n/);
  assert.match(text("justfile"), /\ndev-core:\n {4}pnpm --filter core dev\n\n# .*\ndev-web:\n {4}pnpm --filter web dev\n/);
  assert.match(text("justfile"), /\nmigration name:\n {4}pnpm --filter core exec drizzle-kit generate --name \{\{name\}\}\n/);
  assert.match(
    text("justfile"),
    /\n\[private\]\ncore-for-tests \$NODE_ENV='development' \$PORT='5100' \$DATABASE_URL='postgres:\/\/postgres:dev-only-postgres-password@localhost:5433\/my_shop_dev' \$CORS_ORIGIN='http:\/\/localhost:3100': db-test\n {4}pnpm --filter core start\n/,
  );
  assert.match(text("compose.yaml"), /\nname: my-shop\n[^]*\n {4}POSTGRES_DB: my_shop_dev\n/);
  assert.match(text("compose.yaml"), /\n {2}db-test:\n {4}<<: \*postgres\n {4}ports:\n {6}- "127\.0\.0\.1:5433:5432"\n/);
  assert.ok(ask.includes("Edit(/apps/web/lib/api.ts)"));
  assert.ok(ask.includes("Edit(/apps/web/e2e/hooks.ts)"));
  assert.ok(ask.includes("Edit(/apps/web/e2e/teardown.ts)"));
  assert.ok(ask.includes("Edit(/apps/web/app/backend-status/**)"));
  assert.ok(ask.includes("Edit(/.redocly.lint-ignore.yaml)"));
  assert.match(text("apps/web/e2e/hooks.ts"), /\n {2}database: 'my_shop_dev',\n/);
  const workspace = text("pnpm-workspace.yaml");
  assert.match(workspace, /\n {2}hono: \^5\.0\.0\n/);
  // pg is in the frame's catalog once: the web tests need it whatever the core.
  assert.equal(workspace.match(/\n {2}pg: /g)?.length, 1);
  assert.match(workspace, /\n {2}next: \^16\.0\.0\n/);
  assert.match(workspace, /\n {2}sharp: true\n/);
  assert.match(text("specs/truth/techstack.md"), /cucumber-js/);
});

test("the web tests, the core they start and the test database agree, apart from the dev database", async () => {
  const frame = await loadFrame(STACKS);
  const all = await loadStacks(STACKS, frame);
  for (const core of ["dotnet", "hono"]) {
    const chosen = all.filter((s) => s.end !== "core" || s.id === core);
    const { outputs, verbatim } = assemble(frame, chosen, [npm, docker, nuget], deriveNames("My Shop"), "/p");
    // A file with no names to fill is copied as it is.
    const text = (path: string): string =>
      [...outputs.map((o) => ({ at: o.path, text: o.text })), ...verbatim.map((c) => ({ at: c.to, text: c.text }))].find(
        (f) => f.at.replaceAll("\\", "/") === `/p/${path}`,
      )?.text ?? "";
    const compose = text("compose.yaml");
    const hostPort = (service: string): string =>
      compose.match(new RegExp(`\\n {2}${service}:\\n[^]*?- "127\\.0\\.0\\.1:(\\d+):5432"`))?.[1] ?? "";
    const [devPort, testPort] = [hostPort("db"), hostPort("db-test")];
    assert.ok(devPort !== "" && testPort !== "" && devPort !== testPort, `${core}: ${devPort} ${testPort}`);
    // The reset before each scenario empties every table: it must reach the test database alone.
    const hooks = text("apps/web/e2e/hooks.ts");
    assert.match(hooks, new RegExp(`\\n {2}port: ${testPort},\\n`), core);
    assert.match(hooks, /\n {2}database: 'my_shop_dev',\n/, core);
    const playwright = text("apps/web/playwright.config.ts");
    const coreUrl = playwright.match(/\nconst CORE = '(http:\/\/localhost:(\d+))'\n/);
    const webUrl = playwright.match(/\nconst WEB = '(http:\/\/localhost:(\d+))'\n/);
    assert.ok(coreUrl && webUrl, core);
    assert.ok(playwright.includes(`next dev --port ${webUrl[2]}'`), core);
    assert.ok(text("apps/web/e2e/fixtures.ts").includes(`baseUrl: '${coreUrl[1]}'`), core);
    const justfile = text("justfile");
    const recipe = justfile.match(/\ncore-for-tests ([^\n]*): db-test\n/)?.[1] ?? "";
    for (const part of [testPort, "my_shop_dev", coreUrl[2], webUrl[1]]) assert.ok(recipe.includes(part), `${core}: ${part}`);
    assert.ok(!recipe.includes(devPort), core);
    // Every project's test database takes the same port, so the tests remove it when they end.
    assert.ok(playwright.includes("globalTeardown: './e2e/teardown.ts'"), core);
    const stop = text("apps/web/e2e/teardown.ts").match(/execSync\('just ([\w-]+)'/)?.[1] ?? "";
    assert.match(justfile, new RegExp(`\\n${stop}:\\n {4}docker compose rm --stop --force db-test\\n`), core);
  }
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
