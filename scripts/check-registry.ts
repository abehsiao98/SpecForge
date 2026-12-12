import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { dependencySpecs } from "../skills/init/scripts/init.ts";

// What init and the stacks' own checks cannot see in the template tree:
// - every stacks/<end>/<id>/ has stack.ts and skeleton/, and every end has a stack;
// - the stacks of one end ship the same .feature files (e.g. both cores' Tier 1 smoke);
// - a package listed in the frame's pnpm catalog is referenced as "catalog:" everywhere.

const SKIP_DIRS = new Set(["node_modules", "bin", "obj", "dist", ".git"]);
const SAME_FEATURES = "(each end's stacks ship the same .feature files)";
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "optionalDependencies"];

function isDir(p: string): boolean {
  return existsSync(p) && statSync(p).isDirectory();
}

function subdirs(p: string): string[] {
  return readdirSync(p, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

// Every file under dir whose name passes `keep`, as '/'-separated paths relative to it.
function filesUnder(dir: string, keep: (name: string) => boolean, rel = ""): string[] {
  if (!isDir(dir)) return [];
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  return entries.flatMap((e) => {
    const path = rel === "" ? e.name : `${rel}/${e.name}`;
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : filesUnder(join(dir, e.name), keep, path);
    return keep(e.name) ? [path] : [];
  });
}

// Pairs one feature across stacks whatever each stack's file naming: SecurityBaseline.feature
// (.NET) and security-baseline.feature (Node) share the key securitybaseline.feature.
function featureKey(path: string): string {
  return (path.split("/").pop() ?? path).toLowerCase().replace(/[-_]/g, "");
}

function readText(path: string): string {
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

function sameFeatures(stacksDir: string, end: string, ids: string[]): string[] {
  if (ids.length < 2) return [];
  const skeleton = (id: string, path: string): string => join(stacksDir, end, id, "skeleton", path);
  const byKey = new Map<string, Map<string, string>>(); // key → stack id → path, ids in sorted order
  const problems: string[] = [];
  for (const id of ids) {
    for (const path of filesUnder(skeleton(id, ""), (name) => name.endsWith(".feature"))) {
      const holders = byKey.get(featureKey(path)) ?? new Map<string, string>();
      const earlier = holders.get(id);
      // Two files of one stack with one key: only one of them could be compared.
      if (earlier !== undefined) {
        problems.push(`${end}/${id}: ${earlier} and ${path} share a file name ${SAME_FEATURES}`);
        continue;
      }
      holders.set(id, path);
      byKey.set(featureKey(path), holders);
    }
  }
  for (const holders of byKey.values()) {
    const [refId, refPath] = [...holders.entries()][0] ?? ["", ""];
    const refText = readText(skeleton(refId, refPath));
    for (const id of ids) {
      const path = holders.get(id);
      if (path === undefined) {
        problems.push(`${end}/${id}: no counterpart of ${end}/${refId}'s ${refPath} ${SAME_FEATURES}`);
      } else if (id !== refId && readText(skeleton(id, path)) !== refText) {
        problems.push(`${end}: ${end}/${refId}'s ${refPath} and ${end}/${id}'s ${path} differ ${SAME_FEATURES}`);
      }
    }
  }
  return problems;
}

function catalogProblems(templatesDir: string): string[] {
  const workspace = join(templatesDir, "frame", "pnpm-workspace.yaml");
  if (!existsSync(workspace)) return [];
  const catalog = new Set(dependencySpecs(workspace, readText(workspace)).map(([name]) => name));
  const roots = [
    join(templatesDir, "frame"),
    ...(isDir(join(templatesDir, "stacks"))
      ? subdirs(join(templatesDir, "stacks")).flatMap((end) =>
          subdirs(join(templatesDir, "stacks", end)).map((id) => join(templatesDir, "stacks", end, id, "skeleton")),
        )
      : []),
  ];
  return roots.flatMap((root) =>
    filesUnder(root, (name) => name === "package.json").flatMap((path) => {
      const manifest = JSON.parse(readText(join(root, path))) as Record<string, Record<string, string> | undefined>;
      return DEPENDENCY_FIELDS.flatMap((field) => Object.entries(manifest[field] ?? {}))
        .filter(([name, spec]) => catalog.has(name) && spec !== "catalog:")
        .map(([name]) => `${root.slice(templatesDir.length + 1).replaceAll("\\", "/")}/${path}: ${name} is in the pnpm catalog, write "catalog:"`);
    }),
  );
}

export function validateTemplates(templatesDir: string): string[] {
  const stacksDir = join(templatesDir, "stacks");
  if (!isDir(stacksDir)) return ["stacks/: missing"];
  const problems: string[] = [];
  for (const end of subdirs(stacksDir)) {
    const ids = subdirs(join(stacksDir, end));
    if (ids.length === 0) problems.push(`stacks/${end}: no stacks`);
    for (const id of ids) {
      for (const part of ["stack.ts", "skeleton"]) {
        if (!existsSync(join(stacksDir, end, id, part))) problems.push(`stacks/${end}/${id}: missing ${part}`);
      }
    }
    problems.push(...sameFeatures(stacksDir, end, ids));
  }
  return [...problems, ...catalogProblems(templatesDir)];
}
