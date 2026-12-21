import assert from "node:assert/strict";
import test from "node:test";
import { pending, validateManifest, validateRelease } from "./npm-release.mjs";

const version = "0.4.0";
const env = {
  GITHUB_REPOSITORY: "LeonardSEO/arrakit",
  GITHUB_EVENT_NAME: "release",
  GITHUB_REF: "refs/tags/v" + version,
  ACTIONS_ID_TOKEN_REQUEST_URL: true,
  ACTIONS_ID_TOKEN_REQUEST_TOKEN: true,
};

test("only the exact stable tag in the source repository may request publication", () => {
  validateRelease(version, env, true);
  validateRelease(version, { GITHUB_EVENT_NAME: "workflow_dispatch" }, false);
  for (const change of [
    { GITHUB_REF: "refs/tags/v0.1.0" },
    { GITHUB_REPOSITORY: "example/arrakit" },
    { GITHUB_EVENT_NAME: "workflow_dispatch" },
    { ACTIONS_ID_TOKEN_REQUEST_URL: undefined },
    { NODE_AUTH_TOKEN: true },
  ])
    assert.throws(() => validateRelease(version, { ...env, ...change }, true));
  assert.throws(() => validateRelease("0.4.0-rc.1", {}, false));
});

test("reject unexpected packages and dependencies before publishing", () => {
  const pkg = {
    name: "@arrakit/cli",
    version,
    private: false,
    repository: { url: "git+https://github.com/LeonardSEO/arrakit.git" },
    dependencies: { "@arrakit/core": version },
  };
  validateManifest(pkg, pkg.name, version);
  for (const change of [
    { private: true },
    { name: "other" },
    { version: "0.1.0" },
    { repository: {} },
    { publishConfig: {} },
    { scripts: {} },
    { dependencies: { "@arrakit/verify": version } },
    { dependencies: { "@arrakit/core": "workspace:*" } },
  ])
    assert.throws(() => validateManifest({ ...pkg, ...change }, pkg.name, version));
});

test("resume only identical releases with provenance and never downgrade latest", () => {
  const pkg = { name: "arrakit", integrity: "expected" };
  const meta = { "dist-tags": { latest: "0.1.10" }, versions: {} };
  assert.equal(pending(pkg, version, meta), true);
  assert.throws(() => pending(pkg, "0.1.9", meta));
  meta["dist-tags"].latest = version;
  const dist = { integrity: pkg.integrity };
  meta.versions[version] = { dist };
  assert.throws(() => pending(pkg, version, meta));
  dist.attestations = { provenance: {} };
  assert.equal(pending(pkg, version, meta), false);
  dist.integrity = "unexpected";
  assert.throws(() => pending(pkg, version, meta));
});
