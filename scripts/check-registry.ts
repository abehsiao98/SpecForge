import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, matchesGlob } from "node:path";
import { isIgnored, loadFrame, loadStacks, type Stack } from "../stacks/registry.ts";
import { assemble, deriveNames, sourcesOf } from "../skills/init/scripts/init.ts";
import { catalogSpecs, manifestSpecs, npm } from "../stacks/frame/npm.ts";

// What init cannot see when it builds one project from the stacks/ tree:
// - the baseline features live only in the frame, one directory per end, and no stack ships its own;
// - every npm dependency is written "catalog:" or "workspace:", and each catalog name has one entry:
//   in the frame's catalog or in the CATALOG fill of the stack that uses it;
// - every protected glob names at least one skeleton file, but one that starts with **/ and so also
//   guards files that do not exist yet (one that starts with / names a file of the stack's root/);
// - no project, whichever stack it takes for each end, gets two files on one path;
// - norms carry no links to other norms, the frame's say where they load and the stacks' leave
//   that to init.

function isDir(p: string): boolean {
  return existsSync(p) && statSync(p).isDirectory();
}

// Every file under dir, as '/'-separated paths relative to it, but the output `ignore` names.
function filesUnder(dir: string, ignore: readonly string[] = [], rel = ""): string[] {
  if (!isDir(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = rel === "" ? e.name : `${rel}/${e.name}`;
    if (isIgnored(path, ignore)) return [];
    return e.isDirectory() ? filesUnder(join(dir, e.name), ignore, path) : [path];
  });
}

// Every choice of one stack per end.
function everyProject(stacks: readonly Stack[]): Stack[][] {
  const ends = [...new Set(stacks.map((s) => s.end))];
  return ends.reduce<Stack[][]>(
    (projects, end) => projects.flatMap((p) => stacks.filter((s) => s.end === end).map((s) => [...p, s])),
    [[]],
  );
}

function readText(path: string): string {
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

function catalogNames(text: string): string[] {
  return catalogSpecs(`catalog:\n${text.replace(/^/gm, "  ")}\n`).map(([name]) => name);
}

export async function validateStacks(stacksDir: string): Promise<string[]> {
  const frame = await loadFrame(stacksDir);
  const stacks = await loadStacks(stacksDir, frame);
  const problems: string[] = [];
  const frameFiles = filesUnder(frame.skeleton, frame.ignore);
  const skeletonFiles = new Map(stacks.map((s) => [s, filesUnder(s.skeleton, [...frame.ignore, ...(s.ignore ?? [])])]));
  const rootFiles = new Map(stacks.map((s) => [s, filesUnder(s.root, frame.ignore)]));

  // Baseline features: one directory per end in the frame, none in the stacks.
  for (const end of new Set(stacks.map((s) => s.end))) {
    if (!frameFiles.some((p) => p.startsWith(`specs/baseline/${end}/`) && p.endsWith(".feature"))) {
      problems.push(`frame: no baseline features for the ${end} end (skeleton/specs/baseline/${end}/)`);
    }
  }
  for (const stack of stacks) {
    for (const path of (skeletonFiles.get(stack) ?? []).filter((p) => p.endsWith(".feature"))) {
      problems.push(`${stack.end}/${stack.id}: ${path} is a feature; baseline features live in the frame`);
    }
  }

  // npm: versions only in the catalog, each name once.
  const workspace = join(frame.skeleton, "pnpm-workspace.yaml");
  const frameCatalog = existsSync(workspace) ? catalogSpecs(readText(workspace)).map(([name]) => name) : [];
  const fills = new Map(stacks.map((s) => [s, catalogNames(s.fills?.["CATALOG"] ?? "")]));
  const manifests = [
    { owner: "frame", root: frame.skeleton, files: frameFiles, known: frameCatalog },
    ...stacks.map((s) => ({
      owner: `${s.end}/${s.id}`,
      root: s.skeleton,
      files: skeletonFiles.get(s) ?? [],
      known: [...frameCatalog, ...(fills.get(s) ?? [])],
    })),
  ];
  for (const { owner, root, files, known } of manifests) {
    for (const path of files.filter((p) => p.split("/").pop() === "package.json")) {
      for (const [name, spec] of manifestSpecs(readText(join(root, path)))) {
        if (spec.startsWith("workspace:")) continue;
        if (spec !== "catalog:") problems.push(`${owner}: ${path}: ${name} is "${spec}"; write "catalog:" and put the range in the catalog`);
        else if (!known.includes(name)) problems.push(`${owner}: ${path}: ${name} is not in the frame's catalog or this stack's CATALOG fill`);
      }
    }
  }
  for (const stack of stacks) {
    const names = fills.get(stack) ?? [];
    for (const name of names.filter((n) => frameCatalog.includes(n))) {
      problems.push(`${stack.end}/${stack.id}: ${name} is in the frame's catalog already`);
    }
    for (const other of stacks.filter((s) => s.end > stack.end)) {
      for (const name of names.filter((n) => (fills.get(other) ?? []).includes(n))) {
        problems.push(`${stack.end}/${stack.id} and ${other.end}/${other.id} both list ${name}; move it to the frame's catalog`);
      }
    }
  }

  // Versions are written exact: a range changes only through the upgrade-stacks skill (重構計畫 §7).
  const sources = sourcesOf(frame, stacks);
  const note = "write an exact version (ranges change only through the upgrade-stacks skill)";
  const rangeProblems = (owner: string, root: string, paths: readonly string[]): string[] =>
    paths.flatMap((path) => {
      const full = join(root, path);
      const held = sources.filter((s) => s.holds(full));
      // package.json only says "catalog:"/"workspace:"; its placement is checked above.
      if (held.length === 0 || path.split("/").pop() === "package.json") return [];
      const text = readText(full);
      return held.flatMap((s) => s.ranges(full, text)).map(([name, spec]) => `${owner}: ${path}: ${name} is "${spec}"; ${note}`);
    });
  problems.push(...rangeProblems("frame", frame.skeleton, frameFiles));
  for (const stack of stacks) {
    const owner = `${stack.end}/${stack.id}`;
    problems.push(...rangeProblems(owner, stack.skeleton, skeletonFiles.get(stack) ?? []));
    problems.push(...rangeProblems(owner, stack.root, rootFiles.get(stack) ?? []));
    // The CATALOG fill is merged into the project's catalog, so check it where it lives.
    const wrapped = `catalog:\n${(stack.fills?.["CATALOG"] ?? "").replace(/^/gm, "  ")}\n`;
    for (const [name, spec] of npm.ranges("pnpm-workspace.yaml", wrapped)) {
      problems.push(`${owner}: CATALOG fill: ${name} is "${spec}"; ${note}`);
    }
  }

  // Protected globs must name files, or they protect nothing.
  const unmatched = (globs: readonly string[], files: readonly string[]): string[] =>
    globs.filter((glob) => !glob.startsWith("**/") && !files.some((file) => matchesGlob(file, glob)));
  for (const glob of unmatched(frame.protected, frameFiles)) problems.push(`frame: protected ${glob} matches no file`);
  for (const stack of stacks) {
    const fromRoot = stack.protected.filter((glob) => glob.startsWith("/")).map((glob) => glob.slice(1));
    const fromSlot = stack.protected.filter((glob) => !glob.startsWith("/"));
    const missing = [
      ...unmatched(fromSlot, skeletonFiles.get(stack) ?? []),
      ...unmatched(fromRoot, rootFiles.get(stack) ?? []).map((glob) => `/${glob}`),
    ];
    for (const glob of missing) problems.push(`${stack.end}/${stack.id}: protected ${glob} matches no file`);
  }

  for (const chosen of everyProject(stacks)) {
    try {
      assemble(frame, chosen, sourcesOf(frame, stacks), deriveNames("Registry Check"), "/p");
    } catch (error) {
      problems.push(`${chosen.map((s) => `${s.end}/${s.id}`).join(" + ")}: ${(error as Error).message}`);
    }
  }

  // Norms are copied into the project's .claude/rules/, where links between them would break.
  const norms = [
    { owner: "frame", dir: frame.rules, frontmatter: true },
    ...stacks.map((s) => ({ owner: `${s.end}/${s.id}`, dir: s.rules, frontmatter: false })),
  ];
  for (const { owner, dir, frontmatter } of norms) {
    const files = filesUnder(dir).filter((p) => p.endsWith(".md"));
    if (files.length === 0) problems.push(`${owner}: no norms in rules/`);
    for (const path of files) {
      const text = readText(join(dir, path));
      if (/\]\([^)]*\.md\b/.test(text)) problems.push(`${owner}: rules/${path} links to another file; name it instead`);
      const hasPaths = /^---\npaths:\n/.test(text);
      if (frontmatter && !hasPaths) problems.push(`${owner}: rules/${path} needs a paths: frontmatter`);
      if (!frontmatter && text.startsWith("---\n")) problems.push(`${owner}: rules/${path} has frontmatter; init adds paths: from the slot`);
    }
  }
  return problems;
}

if (import.meta.main) {
  const problems = await validateStacks(join(import.meta.dirname, "..", "stacks"));
  console.log(problems.length === 0 ? "OK" : problems.join("\n"));
  process.exitCode = problems.length === 0 ? 0 : 1;
}
