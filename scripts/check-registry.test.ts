import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validateRegistry } from "./check-registry.ts";

type Fm = Record<string, string | string[]>;
// files: skeleton-relative path → content.
type Stack = { fm?: Fm; raw?: string; body?: string; skeleton?: boolean; files?: Record<string, string> };
type Spec = Record<string, Record<string, Stack>>;

function validFm(end: string, id: string, runner = "Reqnroll"): Fm {
  return {
    end,
    id,
    title: "t",
    slot: "services/core",
    bdd_runner: runner,
    prereqs: ["docker"],
    summary: "s",
    test_command: "run",
  };
}

const VALID_BODY = [
  "# profile",
  "",
  "## Install",
  "",
  "無",
  "",
  "## Verify",
  "",
  "run",
  "",
  "## techstack 片段",
  "",
  "### 三個基礎問題",
  "",
  "- BDD：x",
  "- 端：y",
  "- 驗收 feature：z",
  "",
].join("\n");

function render(fm: Fm, body = VALID_BODY): string {
  const lines = Object.entries(fm).map(([k, v]) =>
    Array.isArray(v) ? `${k}: [${v.join(", ")}]` : `${k}: ${v}`,
  );
  return `---\n${lines.join("\n")}\n---\n\n${body}`;
}

function scaffold(spec: Spec): string {
  const root = mkdtempSync(join(tmpdir(), "check-registry-"));
  for (const [end, stacks] of Object.entries(spec)) {
    for (const [id, s] of Object.entries(stacks)) {
      const d = join(root, end, id);
      mkdirSync(d, { recursive: true });
      writeFileSync(join(d, "profile.md"), s.raw ?? render(s.fm ?? validFm(end, id), s.body));
      if (s.skeleton !== false) mkdirSync(join(d, "skeleton"));
      for (const [rel, content] of Object.entries(s.files ?? {})) {
        const p = join(d, "skeleton", rel);
        mkdirSync(dirname(p), { recursive: true });
        writeFileSync(p, content);
      }
    }
  }
  return root;
}

function run(spec: Spec): string[] {
  const root = scaffold(spec);
  try {
    return validateRegistry(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("valid single-stack end has no problems", () => {
  assert.deepEqual(run({ core: { dotnet: {} } }), []);
});

test("two stacks under one end are still valid", () => {
  const problems = run({
    core: { dotnet: {}, hono: { fm: validFm("core", "hono", "cucumber") } },
  });
  assert.deepEqual(problems, []);
});

test("multi-line prereqs list is accepted", () => {
  const raw =
    "---\nend: core\nid: dotnet\ntitle: t\nslot: services/core\nbdd_runner: Reqnroll\nsummary: s\ntest_command: run\nprereqs:\n  - docker\n  - dotnet>=10\n---\n" +
    VALID_BODY;
  assert.deepEqual(run({ core: { dotnet: { raw } } }), []);
});

test("blank bullet in multi-line prereqs is skipped (no empty prereq)", () => {
  const onlyBlank =
    "---\nend: core\nid: dotnet\ntitle: t\nslot: services/core\nbdd_runner: Reqnroll\nsummary: s\ntest_command: run\nprereqs:\n  - \n---\n" +
    VALID_BODY;
  const problems = run({ core: { dotnet: { raw: onlyBlank } } });
  assert.ok(problems.some((p) => p.includes("prereqs")), problems.join("\n"));
  const mixed =
    "---\nend: core\nid: dotnet\ntitle: t\nslot: services/core\nbdd_runner: Reqnroll\nsummary: s\ntest_command: run\nprereqs:\n  - docker\n  - \n  - dotnet>=10\n---\n" +
    VALID_BODY;
  assert.deepEqual(run({ core: { dotnet: { raw: mixed } } }), []);
});

test("end directory with no stack subdir is reported", () => {
  const root = mkdtempSync(join(tmpdir(), "check-registry-"));
  try {
    mkdirSync(join(root, "core"), { recursive: true });
    const problems = validateRegistry(root);
    assert.ok(problems.some((p) => p.includes("core") && p.includes("no stacks")), problems.join("\n"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("missing frontmatter key is reported with path", () => {
  const fm = validFm("core", "dotnet");
  delete fm.slot;
  const problems = run({ core: { dotnet: { fm } } });
  assert.ok(problems.some((p) => p.includes("slot") && p.includes("dotnet")), problems.join("\n"));
});

test("missing skeleton dir is reported", () => {
  const problems = run({ core: { dotnet: { skeleton: false } } });
  assert.ok(problems.some((p) => p.includes("skeleton")), problems.join("\n"));
});

test("end mismatching its directory is reported", () => {
  const problems = run({ core: { dotnet: { fm: validFm("web", "dotnet") } } });
  assert.ok(problems.some((p) => p.includes("end") && p.includes("web") && p.includes("core")), problems.join("\n"));
});

test("id mismatching its directory is reported", () => {
  const problems = run({ core: { dotnet: { fm: validFm("core", "other") } } });
  assert.ok(problems.some((p) => p.includes("id") && p.includes("other")), problems.join("\n"));
});

test("missing frontmatter block is reported", () => {
  const problems = run({ core: { dotnet: { raw: "# no frontmatter\n" } } });
  assert.ok(problems.some((p) => p.includes("frontmatter")), problems.join("\n"));
});

test("empty prereqs and empty slot are reported", () => {
  const fm = { ...validFm("core", "dotnet"), prereqs: [] as string[], slot: "" };
  const problems = run({ core: { dotnet: { fm } } });
  assert.ok(problems.some((p) => p.includes("prereqs")), problems.join("\n"));
  assert.ok(problems.some((p) => p.includes("slot")), problems.join("\n"));
});

test("missing profile.md is reported", () => {
  const root = mkdtempSync(join(tmpdir(), "check-registry-"));
  try {
    mkdirSync(join(root, "core", "dotnet", "skeleton"), { recursive: true });
    const problems = validateRegistry(root);
    assert.ok(problems.some((p) => p.includes("profile.md")), problems.join("\n"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("missing summary or test_command is reported", () => {
  for (const key of ["summary", "test_command"]) {
    const fm = validFm("core", "dotnet");
    delete fm[key];
    const problems = run({ core: { dotnet: { fm } } });
    assert.ok(
      problems.includes(`core/dotnet/profile.md: missing frontmatter key '${key}'`),
      problems.join("\n"),
    );
  }
});

test("missing required section is reported", () => {
  for (const section of ["## Install", "## Verify", "## techstack 片段"]) {
    const body = VALID_BODY.replace(`${section}\n`, "");
    const problems = run({ core: { dotnet: { body } } });
    assert.ok(
      problems.includes(`core/dotnet/profile.md: missing section '${section}'`),
      `${section}: ${problems.join("\n")}`,
    );
  }
});

test("section heading must match exactly", () => {
  const body = VALID_BODY.replace("## Install\n", "## Installation\n");
  const problems = run({ core: { dotnet: { body } } });
  assert.ok(problems.includes("core/dotnet/profile.md: missing section '## Install'"), problems.join("\n"));
});

test("techstack 片段 without 三個基礎問題 is reported", () => {
  const expected = "core/dotnet/profile.md: missing '### 三個基礎問題' under '## techstack 片段'";
  const removed = VALID_BODY.replace("### 三個基礎問題\n", "");
  assert.ok(run({ core: { dotnet: { body: removed } } }).includes(expected), "removed");
  const misplaced = removed.replace("## Verify\n", "## Verify\n\n### 三個基礎問題\n");
  assert.ok(run({ core: { dotnet: { body: misplaced } } }).includes(expected), "outside 片段 must not count");
});

test("三個基礎問題 missing one of its three bullets is reported", () => {
  for (const [line, prefix] of [
    ["- BDD：x\n", "- BDD："],
    ["- 端：y\n", "- 端："],
    ["- 驗收 feature：z\n", "- 驗收 feature："],
  ]) {
    const body = VALID_BODY.replace(line, "");
    const expected = `core/dotnet/profile.md: '### 三個基礎問題' needs exactly one non-empty '${prefix}' line`;
    assert.ok(run({ core: { dotnet: { body } } }).includes(expected), `${prefix}: ${expected}`);
  }
});

test("an empty, duplicated or misplaced 三個基礎問題 bullet is reported", () => {
  const expected = "core/dotnet/profile.md: '### 三個基礎問題' needs exactly one non-empty '- 端：' line";
  const empty = VALID_BODY.replace("- 端：y\n", "- 端：\n");
  assert.ok(run({ core: { dotnet: { body: empty } } }).includes(expected), "empty");
  const twice = VALID_BODY.replace("- 端：y\n", "- 端：y\n- 端：w\n");
  assert.ok(run({ core: { dotnet: { body: twice } } }).includes(expected), "duplicated");
  const misplaced = `${VALID_BODY.replace("- 端：y\n", "")}\n### 資料\n\n- 端：y\n`;
  assert.ok(run({ core: { dotnet: { body: misplaced } } }).includes(expected), "under another ### heading");
});

const HONO = validFm("core", "hono", "cucumber");
const HEALTH = "Feature: Health\n\n  Scenario: ok\n    Given the server is running\n";
const RULE = "(each end's stacks ship the same .feature files)";

test("same .feature files across an end's stacks pass", () => {
  const problems = run({
    core: {
      dotnet: { files: { "Tests/Smoke/Health.feature": HEALTH } },
      hono: { fm: HONO, files: { "tests/smoke/health.feature": HEALTH } },
    },
  });
  assert.deepEqual(problems, []);
});

test("a .feature missing from one stack is reported", () => {
  const problems = run({
    core: { dotnet: { files: { "Tests/Smoke/Health.feature": HEALTH } }, hono: { fm: HONO } },
  });
  const expected = `core/hono: no counterpart of core/dotnet's Tests/Smoke/Health.feature ${RULE}`;
  assert.ok(problems.includes(expected), problems.join("\n"));
});

test("differing .feature text is reported", () => {
  const problems = run({
    core: {
      dotnet: { files: { "Tests/Smoke/Health.feature": HEALTH } },
      hono: { fm: HONO, files: { "tests/smoke/health.feature": HEALTH.replace("ok", "OK") } },
    },
  });
  const expected = `core: core/dotnet's Tests/Smoke/Health.feature and core/hono's tests/smoke/health.feature differ ${RULE}`;
  assert.ok(problems.includes(expected), problems.join("\n"));
});

test("two .feature files of one stack with one name are reported", () => {
  // The reviewer's case: an untouched copy must not hide an edited smoke file.
  const problems = run({
    core: {
      dotnet: { files: { "Tests/Smoke/Health.feature": HEALTH } },
      hono: {
        fm: HONO,
        files: { "tests/smoke/health.feature": HEALTH.replace("ok", "OK"), "tests/zz-copy/health.feature": HEALTH },
      },
    },
  });
  const expected = `core/hono: tests/smoke/health.feature and tests/zz-copy/health.feature share a file name ${RULE}`;
  assert.ok(problems.includes(expected), problems.join("\n"));
});

test("line endings alone are not a difference", () => {
  const problems = run({
    core: {
      dotnet: { files: { "Tests/Smoke/Health.feature": HEALTH.replace(/\n/g, "\r\n") } },
      hono: { fm: HONO, files: { "tests/smoke/health.feature": HEALTH } },
    },
  });
  assert.deepEqual(problems, []);
});

test(".feature files under bin, obj or node_modules are ignored", () => {
  const leftovers = { "obj/X.feature": "a", "bin/Debug/Y.feature": "b", "node_modules/pkg/Z.feature": "c" };
  assert.deepEqual(run({ core: { dotnet: { files: leftovers }, hono: { fm: HONO } } }), []);
});

test("real registry (skills/init/templates/stacks) is valid", () => {
  const stacks = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "init", "templates", "stacks");
  assert.deepEqual(validateRegistry(stacks), []);
});
