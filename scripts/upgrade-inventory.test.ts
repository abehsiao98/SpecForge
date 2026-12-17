import { test } from "node:test";
import assert from "node:assert/strict";
import { dockerNewer, formatReport, imagesOf, parseDotnet, parsePnpm } from "./upgrade-inventory.ts";

// pnpm outdated --format json: an object keyed by package name.
const PNPM = JSON.stringify({
  typescript: { current: "6.0.1", latest: "6.0.3", wanted: "6.0.3", dependencyType: "devDependencies" },
  next: { current: "16.5.2", latest: "17.0.0", wanted: "16.5.2", dependencyType: "dependencies" },
  hono: { current: "5.0.3", latest: "5.0.3", wanted: "5.0.3", dependencyType: "dependencies" },
});

test("parsePnpm keeps packages with a newer version and flags a major bump", () => {
  assert.deepEqual(parsePnpm(PNPM), [
    { ecosystem: "npm", name: "typescript", current: "6.0.1", latest: "6.0.3", major: false },
    { ecosystem: "npm", name: "next", current: "16.5.2", latest: "17.0.0", major: true },
  ]);
  assert.deepEqual(parsePnpm(""), []);
  assert.deepEqual(parsePnpm("{}"), []);
});

// dotnet list package --outdated --format json (output version 1).
const DOTNET = JSON.stringify({
  version: 1,
  parameters: "--outdated",
  projects: [
    {
      path: "Api.csproj",
      frameworks: [
        {
          framework: "net10.0",
          topLevelPackages: [
            { id: "Microsoft.EntityFrameworkCore.Relational", requestedVersion: "10.0.16", resolvedVersion: "10.0.16", latestVersion: "10.1.0" },
            { id: "xunit", requestedVersion: "2.9.3", resolvedVersion: "2.9.3", latestVersion: "3.0.0" },
          ],
        },
      ],
    },
    { path: "Tests.csproj", frameworks: [{ framework: "net10.0", topLevelPackages: [{ id: "xunit", resolvedVersion: "2.9.3", latestVersion: "3.0.0" }] }] },
  ],
});

test("parseDotnet reads every project's frameworks, dedupes a shared package, and tolerates a restore banner", () => {
  assert.deepEqual(parseDotnet(`Restore complete (0.6s)\nBuild succeeded\n${DOTNET}`), [
    { ecosystem: "nuget", name: "Microsoft.EntityFrameworkCore.Relational", current: "10.0.16", latest: "10.1.0", major: false },
    { ecosystem: "nuget", name: "xunit", current: "2.9.3", latest: "3.0.0", major: true },
  ]);
  assert.deepEqual(parseDotnet("no json here"), []);
});

test("imagesOf reads only the exact major.minor image tags of compose.yaml", () => {
  const compose = "services:\n  db:\n    image: postgres:17.12\n  cache:\n    image: redis\n  other:\n    image: nginx:1\n";
  assert.deepEqual(imagesOf(compose), [["postgres", "17.12"]]);
});

const fakeHub =
  (byMajor: Readonly<Record<number, readonly string[]>>): typeof fetch =>
  (async (url: string | URL): Promise<Response> => {
    const major = Number(String(url).match(/name=(\d+)\./)?.[1]);
    const results = (byMajor[major] ?? []).map((name) => ({ name }));
    return { ok: true, json: async () => ({ next: null, results }) } as Response;
  }) as typeof fetch;

test("dockerNewer flags a next major when Docker Hub has one", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = fakeHub({ 17: ["17.11", "17.12"], 18: ["18.0", "18.1"] });
  try {
    assert.deepEqual(await dockerNewer("postgres", "17.12"), {
      ecosystem: "docker",
      name: "postgres",
      current: "17.12",
      latest: "18.1",
      major: true,
    });
  } finally {
    globalThis.fetch = original;
  }
});

test("dockerNewer reports a newer minor without a major bump, and null when the current tag is newest", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = fakeHub({ 17: ["17.12", "17.13"], 18: [] });
    assert.deepEqual(await dockerNewer("postgres", "17.12"), {
      ecosystem: "docker",
      name: "postgres",
      current: "17.12",
      latest: "17.13",
      major: false,
    });
    globalThis.fetch = fakeHub({ 17: ["17.12"], 18: [] });
    assert.equal(await dockerNewer("postgres", "17.12"), null);
  } finally {
    globalThis.fetch = original;
  }
});

test("formatReport lists newer packages, flags only the majors, or says everything is current", () => {
  assert.match(formatReport([]), /都是最新/);
  const out = formatReport([
    { ecosystem: "npm", name: "next", current: "16.5.2", latest: "17.0.0", major: true },
    { ecosystem: "nuget", name: "xunit", current: "2.9.3", latest: "2.9.4", major: false },
  ]);
  const nextLine = out.split("\n").find((l) => l.includes("next")) ?? "";
  const xunitLine = out.split("\n").find((l) => l.includes("xunit")) ?? "";
  assert.match(nextLine, /16\.5\.2 → 17\.0\.0/);
  assert.match(nextLine, /主版號/);
  assert.match(xunitLine, /2\.9\.3 → 2\.9\.4/);
  assert.doesNotMatch(xunitLine, /主版號/);
});
