import { readFileSync, readdirSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { cases } from "./coverage.js";
import { inventory } from "./skills.js";
const read = (file) => readFileSync(file, "utf8");
for (const file of readdirSync("packages/core", { recursive: true }).filter((p) =>
  /\.[jt]sx?$/.test(p),
)) {
  const text = read("packages/core/" + file);
  cases(file, text);
  assert.doesNotMatch(
    text,
    /(?:\/\/|\/\*)\s*(?:eslint-disable|@ts-(?:ignore|nocheck|expect-error))/,
    "Resolve suppression in " + file,
  );
}
const { skills, extensions } = inventory();
const lock = JSON.parse(read("skills-lock.json"));
assert.deepEqual({ skills, extensions }, { skills: lock.skills, extensions: lock.extensions });
const ids = new Set();
for (const category of ["architecture", "react", "typescript", "testing", "verification"]) {
  for (const row of JSON.parse(read("tooling/policy/rules/" + category + ".json"))) {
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
console.log(ids.size, "registered controls");
