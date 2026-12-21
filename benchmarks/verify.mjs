import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const root = new URL("./results/v0.2.0/", import.meta.url);
const hashes = JSON.parse(readFileSync(new URL("hashes.json", root)));
function input(file) {
  const bytes = readFileSync(new URL(file + ".json", root));
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    hashes[file],
    file + " changed. Record a new benchmark instead of overwriting history.",
  );
  return JSON.parse(bytes);
}
const cal = input("trials/calibration");
assert.equal(Object.keys(cal.starts).length, 50);
assert.equal(input("static").rows.length, 50);
assert.equal(cal.agentRuns, 0);
assert.equal(cal.results.length, 60);
const expected = new Set([
  ...Object.keys(cal.starts),
  ...Array.from({ length: 10 }, (_, i) => "broken/" + (i + 1)),
]);
for (const row of cal.results) {
  if (row.broken) assert.equal(row.arm, "vite");
  assert.ok(expected.delete((row.broken ? "broken" : row.arm) + "/" + row.scenario));
  assert.equal(row.outcome.behavior.passed, !row.broken);
  assert.ok(
    row.matched &&
      row.outcome.behavior.home &&
      !row.outcome.errors.length &&
      !row.outcome.violations.length,
  );
}
assert.equal(expected.size, 0);
console.log("Matched 50 starts and 60 calibration observations. The 0.2.0 calibration contains no model runs.");
const after = input("candidate");

for (const r of [input("scale").scale, after]) {
  assert.ok(r.endedAt);
  assert.deepEqual(
    r.projects.map((p) => p.count),
    [10, 50, 100, 500],
  );
  for (const project of r.projects) {
    assert.deepEqual(
      project.passes.map((p) => p.state),
      ["cold", "warm"],
    );
    assert.equal(project.passes[0].bundle.sha256, project.passes[1].bundle.sha256);
    for (const pass of project.passes) assert.ok(pass.results.every((s) => s.code === 0));
  }
  assert.equal(r.projects.flatMap((p) => p.passes.flatMap((pass) => pass.results)).length, 124);
}
console.log("All 248 scale samples exited zero.");
const before = input("before");
const updated = input("after");
assert.equal(updated.rows.length, 50);
assert.deepEqual(
  before.rows.map((r) => [r.arm, r.repeat, r.variant, r.hash]),
  updated.rows.map((r) => [r.arm, r.repeat, r.variant, r.hash]),
);
assert.equal(input("pilot").trials.filter((r) => r.passed).length, 3);
console.log(
  "Static comparison inputs agree across all batches. Three generator repetitions passed.",
);

await import("./pilot.mjs");
