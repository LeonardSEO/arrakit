import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const repository = "LeonardSEO/arrakit";
const registry = "https://registry.npmjs.org/";
const names = [
  "@arrakit/core",
  "@arrakit/architecture",
  "@arrakit/cli",
  "@arrakit/eslint-plugin",
  "@arrakit/eslint-config",
  "@arrakit/typescript-config",
  "@arrakit/skills",
  "@arrakit/verify",
  "create-arrakit",
  "arrakit",
];

export function validateRelease(version, env, publish) {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  if (publish || env.GITHUB_EVENT_NAME === "release") {
    assert.equal(env.GITHUB_REPOSITORY, repository);
    assert.equal(env.GITHUB_EVENT_NAME, "release");
    assert.equal(env.GITHUB_REF, "refs/tags/v" + version);
  }
  if (publish) {
    assert.ok(
      env.ACTIONS_ID_TOKEN_REQUEST_URL && env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,
      "Missing OIDC",
    );
    assert.ok(!env.NPM_TOKEN && !env.NODE_AUTH_TOKEN, "Use OIDC only");
  }
}

export function validateManifest(pkg, name, version) {
  assert.equal(pkg.name, name);
  assert.equal(pkg.version, version);
  assert.equal(pkg.private, false);
  assert.equal(pkg.repository.url, "git+https://github.com/" + repository + ".git");
  assert.equal(pkg.publishConfig, undefined);
  assert.equal(pkg.scripts, undefined);
  for (const [dep, range] of Object.entries(pkg.dependencies ?? {})) {
    if (!dep.startsWith("@arrakit/")) continue;
    assert.ok(names.slice(0, names.indexOf(name)).includes(dep), "Unexpected dependency " + dep);
    assert.equal(range, version);
  }
}

function archives(version) {
  const dir = resolve("artifacts/packages");
  const files = names.map(
    (name) => name.replace("@", "").replace("/", "-") + "-" + version + ".tgz",
  );
  assert.deepEqual(readdirSync(dir).sort(), [...files].sort());
  return names.map((name, i) => {
    const file = resolve(dir, files[i]);
    const pkg = JSON.parse(execFileSync("tar", ["-xOzf", file, "package/package.json"]));
    validateManifest(pkg, name, version);
    const integrity = "sha512-" + createHash("sha512").update(readFileSync(file)).digest("base64");
    return { name, file, integrity };
  });
}

export function pending({ name, integrity }, version, metadata) {
  const latest = metadata["dist-tags"].latest;
  const existing = metadata.versions[version];
  if (existing) {
    assert.equal(existing.dist.integrity, integrity, name + " already has different contents");
    assert.ok(existing.dist.attestations?.provenance, name + " has no provenance");
    assert.equal(latest, version, name + " is not latest");
    return false;
  }
  const numbers = version.split(".").map(Number);
  const old = latest.split(".").map(Number);
  const index = numbers.findIndex((value, i) => value !== old[i]);
  assert.ok(numbers[index] > old[index], name + " would move latest backwards");
  return true;
}

async function metadata(name) {
  const url = new URL(name.replace("/", "%2f"), registry);
  url.searchParams.set("time", Date.now());
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  assert.ok(response.ok, name + " registry returned " + response.status);
  return response.json();
}

async function release(mode) {
  assert.ok(["--publish", "--dry-run"].includes(mode));
  const publish = mode === "--publish";
  const { version } = JSON.parse(readFileSync("package.json"));
  validateRelease(version, process.env, publish);
  const packages = archives(version);
  const queue = [];
  for (const pkg of packages) {
    if (!publish || pending(pkg, version, await metadata(pkg.name))) queue.push(pkg);
  }
  for (const pkg of queue) {
    console.log(mode, pkg.name, version, pkg.integrity);
    execFileSync(
      "npm",
      [
        "publish",
        pkg.file,
        "--access=public",
        "--tag=latest",
        "--registry=" + registry,
        "--ignore-scripts",
        "--loglevel=error",
        ...(publish
          ? ["--provenance"]
          : ["--dry-run", "--offline", "--cache=" + resolve("artifacts/empty-npm-cache")]),
      ],
      { stdio: "inherit" },
    );
  }
  if (!publish) return;
  for (let attempt = 0; attempt < 30; attempt++) {
    const waiting = [];
    for (const pkg of packages) {
      const data = await metadata(pkg.name);
      const dist = data.versions[version]?.dist;
      if (!dist?.attestations?.provenance || data["dist-tags"].latest !== version)
        waiting.push(pkg.name);
      else assert.equal(dist.integrity, pkg.integrity, pkg.name);
    }
    if (!waiting.length)
      return console.log("Verified integrity, latest and provenance for all ten packages");
    console.log("Waiting for npm:", waiting.join(", "));
    await delay(15000);
  }
  throw Error("npm has not confirmed all ten publications with provenance");
}

if (import.meta.main) await release(process.argv[2]);
