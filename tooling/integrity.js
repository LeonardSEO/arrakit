import { validateAdapters } from "./exceptions.js";
import { inventory } from "./skills.js";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { cases, reviewDiff } from "./coverage.js";
import { join } from "node:path";
import assert from "node:assert/strict";
const read = (file) => readFileSync(file, "utf8");
validateAdapters(JSON.parse(read("arrakit.adapters.json")));
const expected = JSON.parse(read("skills-lock.json"));
const current = inventory();
assert.equal(current.skills.length, 83);
assert.deepEqual(current.extensions, expected.extensions);
for (const source of current.extensions) {
  for (const name of source.skills) {
    const dir = ".agents/skills/" + name + "/";
    assert.ok(current.skills.includes(dir + "SKILL.md"), name);
    assert.ok(
      current.files[dir + "LICENSE"] || current.files[dir + "LICENSE.txt"],
      "Missing license for " + name,
    );
  }
}
assert.equal(current.commit, expected.commit);
assert.equal(current.repository, expected.repository);
assert.equal(current.unresolvedRelativeLinks.length, 0);
for (const key of new Set([...Object.keys(expected.files), ...Object.keys(current.files)])) {
  assert.deepEqual(current.files[key], expected.files[key], "Upstream drift in " + key);
}
assert.deepEqual(
  current.unresolvedRelativeLinks,
  expected.unresolvedRelativeLinks,
  "Check relative links",
);
assert.deepEqual(current.skills, expected.skills);
assert.ok(current.files[".agents/LICENSE"] && current.files[".agents/LICENSE-cursor-team-kit"]);
for (const adapter of ["CLAUDE.md", "opencode.json", ".cursor/rules/arrakit.mdc"])
  assert.ok(read(adapter).includes("AGENTS.md"));
for (const folder of ["apps/web/src", "tooling/tests", "packages/core"]) {
  for (const file of readdirSync(folder, { recursive: true }).filter((p) => /\.[jt]sx?$/.test(p))) {
    const text = read(join(folder, file));
    cases(file, text);
    if (folder !== "tooling/tests")
      assert.doesNotMatch(
        text,
        /(?:\/\/|\/\*)\s*(?:eslint-disable|@ts-(?:ignore|nocheck|expect-error))/,
        "Resolve suppression in " + file,
      );
  }
}
const base = process.env.BASE_SHA;
if (base) {
  const protectedPaths = reviewDiff(base);
  if (protectedPaths.length) console.log("Independent review requested for", protectedPaths);
}
const ids = new Set();
for (const category of ["architecture", "react", "typescript", "testing", "verification"]) {
  for (const row of JSON.parse(read("research/rules/" + category + ".json"))) {
    assert.equal(row.category, category);
    assert.ok(
      !ids.has(row.id) &&
        row.source.url &&
        row.alternatives.length &&
        row.good &&
        row.bad &&
        existsSync(row.test),
      row.id,
    );
    ids.add(row.id);
  }
}
console.log(current.skills.length, "skills,", ids.size, "registered controls");
