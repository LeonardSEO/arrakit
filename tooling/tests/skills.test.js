import { assertDistributable, collect } from "../distribution.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSkill } from "../skills.js";
import { readFileSync } from "node:fs";

const skill = (name, body) => "---\nname: " + name + "\n---\n" + body;
test("skill IDs match folders and repeated IDs or identical bodies fail", () => {
  const seen = new Map();
  checkSkill("skills/unslop/SKILL.md", skill("unslop", "Edit prose"), seen);
  checkSkill("skills/unslop-design/SKILL.md", skill("unslop-design", "Design interfaces"), seen);
  assert.throws(
    () => checkSkill("other/unslop/SKILL.md", skill("unslop", "New text"), seen),
    /Duplicate/,
  );
  assert.throws(
    () => checkSkill("skills/copy/SKILL.md", skill("copy", "Edit prose\r\n"), seen),
    /Duplicate/,
  );
  assert.throws(
    () => checkSkill("skills/wrong/SKILL.md", skill("another", "Other"), seen),
    /Invalid/,
  );
});
test("local-only additions never enter the distribution", () => {
  const { files } = JSON.parse(readFileSync("skills-lock.json", "utf8"));
  const paths = Object.keys(files);
  for (const id of ["new-feature", "evidence-driven-testing"])
    assert.ok(!paths.some((p) => p.startsWith(".agents/skills/" + id + "/")));
  for (const id of [
    "lean4",
    "create-verification-skill",
    "thermo-nuclear-code-quality-review",
    "unslop",
    "unslop-ui",
    "unslop-design",
  ])
    assert.ok(files[".agents/skills/" + id + "/SKILL.md"]);
});

test("distribution checks reject local files and unlicensed skill folders", () => {
  for (const name of [
    "artifacts/run.json",
    "research/findings.md",
    "package/Research/sources.json",
    "docs/audit/baseline.md",
    "benchmarks/results/run.json",
    "tooling/evals/README.md",
    "tooling/fixtures/example.ts",
    "packages/architecture/index.js",
    "tooling/registry.js",
    "tooling/candidate.js",
    "tooling/starter-lock.js",
    ".github/workflows/publish.yml",
    "src/.env.local",
    "src/.npmrc",
    ".git/config",
    "../secret",
    "a/.opentmp/x",
    "sub/.stryker-tmp/data",
    "reports/output",
    ".agents/skills/new-feature/SKILL.md",
    ".agents/skills/evidence-driven-testing/refs/a",
    "path/.arrakit-tmp/thing",
    "node_modules/example/index.js",
  ])
    assert.throws(() => assertDistributable(name), /Unsafe package path/);
  for (const name of [
    ".gitignore",
    ".github/workflows/quality.yml",
    "docs/media/invoices.gif",
    ".agents/skills/architect/SKILL.md",
  ])
    assert.doesNotThrow(() => assertDistributable(name));
});

test("the starter leaves out the optional design collection and its lock entries", () => {
  const files = collect(false);
  const lock = JSON.parse(
    Buffer.from(files.find(([name]) => name === "skills-lock.json")[1], "base64").toString(),
  );
  const optional = (path) => path.includes("skills/design-taste-frontend/");
  assert.ok(!files.some(([name]) => optional(name)));
  assert.ok(![...lock.skills, ...Object.keys(lock.files)].some(optional));
  assert.equal(lock.skills.length, 82);
  assert.ok(collect(true).some(([name]) => optional(name)));
});
