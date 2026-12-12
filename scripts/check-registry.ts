import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const REQUIRED = ["end", "id", "title", "slot", "bdd_runner", "prereqs", "summary", "test_command"];
// Headings init reads (Step 4–6); matched as whole lines so "## Installation" does not count.
const REQUIRED_SECTIONS = ["## Install", "## Verify", "## techstack 片段"];
const TECHSTACK_SECTION = "## techstack 片段";
const BASIC_QUESTIONS = "### 三個基礎問題";
// The three answers init copies into techstack.md (init SKILL.md Step 4): the text after each prefix.
const BASIC_ANSWERS = ["- BDD：", "- 端：", "- 驗收 feature："];

type Value = string | string[];

function isDir(p: string): boolean {
  return existsSync(p) && statSync(p).isDirectory();
}

function subdirs(p: string): string[] {
  return readdirSync(p, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

// Minimal frontmatter parser: `key: value`, `key: [a, b]`, or `key:` + `  - a` lines.
function parseFrontmatter(text: string): Record<string, Value> | null {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines[0]?.trim() !== "---") return null;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end < 0) return null;
  const out: Record<string, Value> = {};
  let listKey: string | null = null;
  for (const line of lines.slice(1, end)) {
    const item = line.match(/^\s+-\s*(.*)$/);
    if (item && listKey) {
      const v = item[1].trim();
      if (v) (out[listKey] as string[]).push(v);
      continue;
    }
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    const [, key, raw] = kv;
    const val = raw.trim();
    if (val === "") {
      out[key] = [];
      listKey = key;
    } else if (val.startsWith("[") && val.endsWith("]")) {
      out[key] = val.slice(1, -1).split(",").map((s) => s.trim()).filter(Boolean);
      listKey = null;
    } else {
      out[key] = val;
      listKey = null;
    }
  }
  return out;
}

// Body lines after the frontmatter's closing '---', right-trimmed (call only when the frontmatter parsed).
function bodyLines(text: string): string[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  return lines.slice(end + 1).map((l) => l.trimEnd());
}

// The lines of `## techstack 片段` up to the next `## ` heading, or null when the section is absent.
function techstackRegion(body: string[]): string[] | null {
  const start = body.indexOf(TECHSTACK_SECTION);
  if (start < 0) return null;
  const rest = body.slice(start + 1);
  const stop = rest.findIndex((l) => l.startsWith("## "));
  return stop < 0 ? rest : rest.slice(0, stop);
}

// The lines under `### 三個基礎問題` up to the next `### ` heading (the region already ends at `## `).
function basicQuestionLines(region: string[]): string[] {
  const rest = region.slice(region.indexOf(BASIC_QUESTIONS) + 1);
  const stop = rest.findIndex((l) => l.startsWith("### "));
  return stop < 0 ? rest : rest.slice(0, stop);
}

export function validateRegistry(stacksDir: string): string[] {
  const problems: string[] = [];
  if (!isDir(stacksDir)) return [`${stacksDir}: stacks directory does not exist`];

  for (const end of subdirs(stacksDir)) {
    const ids = subdirs(join(stacksDir, end));
    if (ids.length === 0) problems.push(`${end}: no stacks`);
    for (const id of ids) {
      const dir = join(stacksDir, end, id);
      const where = `${end}/${id}`;
      const profilePath = join(dir, "profile.md");

      if (!isDir(join(dir, "skeleton"))) {
        problems.push(`${where}: missing skeleton/ directory next to profile.md`);
      }
      if (!existsSync(profilePath)) {
        problems.push(`${where}: missing profile.md`);
        continue;
      }
      const text = readFileSync(profilePath, "utf8");
      const fm = parseFrontmatter(text);
      if (!fm) {
        problems.push(`${where}/profile.md: missing or unterminated '---' frontmatter block`);
        continue;
      }
      const body = bodyLines(text);
      for (const section of REQUIRED_SECTIONS) {
        if (!body.includes(section)) problems.push(`${where}/profile.md: missing section '${section}'`);
      }
      const region = techstackRegion(body);
      if (region && !region.includes(BASIC_QUESTIONS)) {
        problems.push(`${where}/profile.md: missing '${BASIC_QUESTIONS}' under '${TECHSTACK_SECTION}'`);
      } else if (region) {
        const lines = basicQuestionLines(region);
        for (const prefix of BASIC_ANSWERS) {
          const answers = lines.filter((l) => l.startsWith(prefix));
          if (answers.length !== 1 || (answers[0] ?? "").slice(prefix.length).trim() === "") {
            problems.push(`${where}/profile.md: '${BASIC_QUESTIONS}' needs exactly one non-empty '${prefix}' line`);
          }
        }
      }
      for (const key of REQUIRED) {
        if (!(key in fm)) problems.push(`${where}/profile.md: missing frontmatter key '${key}'`);
      }
      if ("end" in fm && fm.end !== end) {
        problems.push(`${where}/profile.md: frontmatter end '${fm.end}' does not match parent directory '${end}'`);
      }
      if ("id" in fm && fm.id !== id) {
        problems.push(`${where}/profile.md: frontmatter id '${fm.id}' does not match directory '${id}'`);
      }
      if ("prereqs" in fm && (!Array.isArray(fm.prereqs) || fm.prereqs.length === 0)) {
        problems.push(`${where}/profile.md: prereqs must be a non-empty list`);
      }
      if ("slot" in fm && (typeof fm.slot !== "string" || fm.slot === "")) {
        problems.push(`${where}/profile.md: slot must be a non-empty string`);
      }
    }
  }
  return problems;
}
