import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { checkSkills } from "./check-skills.ts";

type Tree = Record<string, string>;

function fm(name: string, extra = "user-invocable: false"): string {
  return `---\nname: ${name}\ndescription: test skill\n${extra}\n---\n\n# ${name}\n`;
}

function build(tree: Tree): string {
  const root = mkdtempSync(join(tmpdir(), "check-skills-"));
  for (const [rel, content] of Object.entries(tree)) {
    const p = join(root, "skills", rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, content);
  }
  mkdirSync(join(root, "skills"), { recursive: true });
  return root;
}

function run(tree: Tree): string[] {
  const root = build(tree);
  try {
    return checkSkills(join(root, "skills"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("valid tree has 0 errors", () => {
  const errors = run({
    "alpha/SKILL.md": fm("alpha") + "see specforge:beta and _shared/policy.md\n",
    "beta/SKILL.md": fm("beta") + "see specforge:specify\n",
    "_shared/policy.md": "policy\n",
    "specify/SKILL.md": fm("specify", "description2: x"),
  });
  assert.deepEqual(errors, []);
});

test("absent whitelisted skills (specify/build/init) are not errors", () => {
  assert.deepEqual(run({ "alpha/SKILL.md": fm("alpha") }), []);
});

test("internal skill missing user-invocable: false", () => {
  const errors = run({ "alpha/SKILL.md": fm("alpha", "foo: bar") });
  assert.ok(errors.some((e) => e.includes("user-invocable")), errors.join("\n"));
});

test("disable-model-invocation is flagged", () => {
  const errors = run({
    "alpha/SKILL.md": fm("alpha", "user-invocable: false\ndisable-model-invocation: true"),
  });
  assert.ok(errors.some((e) => e.includes("disable-model-invocation")), errors.join("\n"));
});

test("init may set disable-model-invocation (user-only entry point)", () => {
  const errors = run({
    "init/SKILL.md": fm("init", "user-invocable: true\ndisable-model-invocation: true"),
  });
  assert.deepEqual(errors, []);
});

test("build may not set disable-model-invocation (only init is user-only)", () => {
  const errors = run({
    "build/SKILL.md": fm("build", "user-invocable: true\ndisable-model-invocation: true"),
  });
  assert.ok(errors.some((e) => e.includes("disable-model-invocation")), errors.join("\n"));
});

test(".agents/ is flagged", () => {
  const errors = run({ "alpha/SKILL.md": fm("alpha") + "read .agents/constitution/x.md\n" });
  assert.ok(errors.some((e) => e.includes(".agents/")), errors.join("\n"));
});

test("dangling specforge:<name> is flagged", () => {
  const errors = run({ "alpha/SKILL.md": fm("alpha") + "call specforge:ghost\n" });
  assert.ok(errors.some((e) => e.includes("specforge:ghost")), errors.join("\n"));
});

test("name mismatching directory is flagged", () => {
  const errors = run({ "alpha/SKILL.md": fm("other") });
  assert.ok(errors.some((e) => e.includes("name")), errors.join("\n"));
});

test("non-ASCII file or directory name is flagged", () => {
  const errors = run({
    "alpha/SKILL.md": fm("alpha"),
    "alpha/規則.md": "x\n",
  });
  assert.ok(errors.some((e) => e.toLowerCase().includes("non-ascii")), errors.join("\n"));
});

test("_-prefixed dir is not treated as a skill", () => {
  const errors = run({ "alpha/SKILL.md": fm("alpha"), "_shared/note.md": "x\n" });
  assert.deepEqual(errors, []);
});

test("dangling _shared/<file>.md reference is flagged", () => {
  const errors = run({
    "alpha/SKILL.md": fm("alpha") + "read _shared/clarify-and-gaps.md\n",
  });
  assert.ok(errors.some((e) => e.includes("_shared/clarify-and-gaps.md")), errors.join("\n"));
});

test("skill dir without SKILL.md is flagged", () => {
  const errors = run({ "alpha/rules/x.md": "x\n" });
  assert.ok(errors.some((e) => e.includes("SKILL.md")), errors.join("\n"));
});
