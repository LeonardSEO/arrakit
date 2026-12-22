import { validateAdapters } from "./exceptions.js";
import { inventory } from "./skills.js";
import { readFileSync, readdirSync } from "node:fs";
import { cases, reviewDiff } from "./coverage.js";
import { join } from "node:path";
import assert from "node:assert/strict";
const read = (file) => readFileSync(file, "utf8");
validateAdapters(JSON.parse(read("arrakit.adapters.json")));
const expected = JSON.parse(read("skills-lock.json"));
const current = inventory();
const locked = new Set(expected.skills.map((file) => file.replace(/SKILL\.md$/, "")));
const bundled = (file) =>
  !/^\.agents\/skills\//.test(file) || locked.has(file.split("/").slice(0, 3).join("/") + "/");
for (const source of expected.extensions) {
  const pinned = current.extensions.find((entry) => entry.repository === source.repository);
  assert.equal(source.commit, pinned?.commit, "Unexpected revision of " + source.repository);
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
for (const key of new Set([
  ...Object.keys(expected.files),
  ...Object.keys(current.files).filter(bundled),
])) {
  assert.deepEqual(current.files[key], expected.files[key], "Upstream drift in " + key);
}
assert.deepEqual(
  current.unresolvedRelativeLinks.filter(({ file }) => bundled(file)),
  expected.unresolvedRelativeLinks,
  "Check relative links",
);
assert.deepEqual(current.skills.filter(bundled), expected.skills);
assert.ok(current.files[".agents/LICENSE"] && current.files[".agents/LICENSE-cursor-team-kit"]);
for (const adapter of ["CLAUDE.md", "opencode.json", ".cursor/rules/arrakit.mdc"])
  assert.ok(read(adapter).includes("AGENTS.md"));
for (const folder of ["apps/web/src", "tooling/tests"]) {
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
console.log(
  expected.skills.length,
  "verified skills,",
  current.skills.length - expected.skills.length,
  "of your own",
);
