import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { approved, snapshot } from "../../acceptance/evaluate.js";
import { digest } from "../../tooling/evals/trials/starts.js";
import { collect } from "../../tooling/distribution.js";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const input = (file) => read("research/evaluations/" + file + ".json");
const log = read("docs/audit/tracker.json");
assert.deepEqual(
  log.map((r) => r.phase),
  Array.from({ length: 16 }, (_, i) => i),
);
for (const phase of log) {
  for (const entry of phase.evidence) assert.ok(existsSync(entry), "Missing " + entry);
  for (const group of phase.checks)
    assert.ok(group.criteria.length && group.result && group.status);
}

const planner = input("planner");
const { review, ids } = approved("acceptance/planner");
assert.equal(planner.evaluator, digest(readFileSync("acceptance/evaluate.js")));
assert.equal(
  planner.build,
  snapshot("examples/planner/dist").digest,
  "Build the current planner before checking",
);
assert.deepEqual(planner.review, review);
assert.equal(planner.verdict, "passed");
assert.deepEqual(planner.errors, []);
assert.deepEqual(
  planner.results.map((r) => r.width),
  [1280, 390],
);
for (const view of planner.results) {
  assert.deepEqual(
    view.results.map((r) => r.id),
    ids,
  );
  assert.ok(view.verdict === "passed" && view.results.every((r) => r.verdict === "passed"));
}
console.log("Planner contract, probe and build match recorded observations");

const temp = mkdtempSync(join(tmpdir(), "arrakit-readback-"));
try {
  const cal = input("trials/calibration");
  execFileSync(process.execPath, ["tooling/evals/trials/index.js", "prepare", temp]);
  const manifest = read(join(temp, "manifest.json"));
  for (const k of ["browser", "node", "evaluator", "starts"])
    assert.deepEqual(manifest[k], cal[k], "Changed calibration input " + k);
  assert.equal(manifest.plan.planned.length, 300);
  assert.ok(manifest.plan.planned.every((j) => j.status === "unrun"));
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
  console.log(
    "Matched 50 starts and 60 calibration observations. All 300 agent jobs remain unrun.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
const after = input("candidate");
assert.equal(after.templateDigest, digest(collect(false)), "Generator payload drift");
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
console.log("All 248 scale samples exited zero. Current generator payload matches candidate.");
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
