// Structural validator for the skills/ tree.
// Usage: node scripts/check-skills.ts [skillsDir]   (exit 1 on any error)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// User-facing skills; they are created in later tasks, so absence is not an error.
const EXTERNAL = new Set(["specify", "build", "init"]);
const TEXT_EXT = /\.(md|ts|py|json|ya?ml|txt)$/i;

function parseFrontmatter(text: string): Record<string, string> | null {
  const m = text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  const out: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(p));
    else files.push(p);
  }
  return files;
}

function allPaths(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    out.push(p);
    if (entry.isDirectory()) out.push(...allPaths(p));
  }
  return out;
}

export function checkSkills(skillsDir: string): string[] {
  const errors: string[] = [];
  const root = resolve(skillsDir);
  const rel = (p: string) => relative(root, p).split(sep).join("/");

  // Non-ASCII names anywhere under skills/
  for (const p of allPaths(root)) {
    if (/[^\x00-\x7F]/.test(basename(p))) errors.push(`non-ASCII name: ${rel(p)}`);
  }

  const skillDirs = readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith("_"))
    .map((e) => e.name);

  for (const name of skillDirs) {
    const skillMd = join(root, name, "SKILL.md");
    if (!existsSync(skillMd)) {
      errors.push(`${name}: missing SKILL.md`);
      continue;
    }
    const fm = parseFrontmatter(readFileSync(skillMd, "utf8"));
    if (!fm) {
      errors.push(`${name}/SKILL.md: missing frontmatter`);
      continue;
    }
    if (fm.name !== name) {
      errors.push(`${name}/SKILL.md: frontmatter name "${fm.name}" does not match directory "${name}"`);
    }
    if (!EXTERNAL.has(name) && fm["user-invocable"] !== "false") {
      errors.push(`${name}/SKILL.md: internal skill must have "user-invocable: false"`);
    }
  }

  // Full-text checks over every text file under skills/
  for (const file of walk(root)) {
    if (!TEXT_EXT.test(file)) continue;
    const text = readFileSync(file, "utf8");
    const f = rel(file);
    // Every skill stays model-invocable (internal ones are called through the Skill tool;
    // /specify and /build may be triggered by Claude). Only init opts out: it scaffolds a
    // whole project, so it runs only when the user types /specforge:init.
    if (f.split("/")[0] !== "init" && text.includes("disable-model-invocation")) {
      errors.push(`${f}: contains "disable-model-invocation" (only init may be user-only)`);
    }
    if (text.includes(".agents/")) errors.push(`${f}: contains ".agents/"`);
    for (const m of text.matchAll(/specforge:([a-z0-9][a-z0-9-]*)/g)) {
      const target = m[1];
      if (!existsSync(join(root, target, "SKILL.md")) && !EXTERNAL.has(target)) {
        errors.push(`${f}: dangling reference specforge:${target}`);
      }
    }
    for (const m of text.matchAll(/_shared\/([A-Za-z0-9._-]+\.md)/g)) {
      const p = join(root, "_shared", m[1]);
      if (!existsSync(p) || !statSync(p).isFile()) errors.push(`${f}: dangling reference _shared/${m[1]}`);
    }
  }
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? resolve(fileURLToPath(import.meta.url), "..", "..", "skills");
  const errors = checkSkills(dir);
  if (errors.length) {
    for (const e of errors) console.error(`ERROR: ${e}`);
    console.error(`${errors.length} error(s)`);
    process.exit(1);
  }
  console.log("check-skills: 0 errors");
}
