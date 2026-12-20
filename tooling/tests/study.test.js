import { test } from "node:test";
import assert from "node:assert/strict";
import { schedule, score } from "../evals/study.js";
const plan = schedule();
const sample = (job) => ({
  id: job.id,
  promptHash: job.promptHash,
  startDigest: "a".repeat(64),
  dataDigest: "b".repeat(64),
  evidenceDigest: "c".repeat(64),
  model: "fixture",
  hostVersion: "test",
  tokenCap: 1000,
  timeCapMs: 6000,
  status: "passed",
  correctness: 1,
  tokens: 100,
  firstPass: true,
  regressions: 0,
  violations: 0,
  interventions: 0,
  elapsedMs: 10,
  conflicts: 0,
  duplication: null,
  falsePositives: 0,
  mutationScore: null,
  gateMs: 3,
});
test("schedule is reproducible and every host has a full set of matched tasks", () => {
  assert.equal(new Set(plan.planned.map((r) => r.id)).size, 300);
  assert.deepEqual(plan, schedule());
  assert.notEqual(plan.planned[0].id, schedule("other").planned[0].id);
  const result = score(plan.planned.map(sample));
  assert.ok(result.complete);
  assert.equal(result.summary.length, 10);
  assert.ok(result.summary.every((x) => x.observed === 30));
});
test("cost per success includes failures and missing runs remain explicit", () => {
  const rows = plan.planned.filter((r) => r.host === "codex" && r.arm === "vite").map(sample);
  const failed = { ...rows[1], status: "timeout", firstPass: false, tokens: 300 };
  const partial = score([rows[0], failed]);
  assert.equal(partial.missing.length, 298);
  assert.equal(partial.complete, false);
  assert.equal(partial.summary[0].tokensPerSuccess, 400);
  assert.equal(score([failed]).summary[0].tokensPerSuccess, null);
  assert.equal(score([rows[0], { ...failed, tokens: null }]).summary[0].tokensPerSuccess, null);
});
test("reject repeated jobs, unmatched budgets, invalid metrics and unsupported success", () => {
  const rows = plan.planned.filter((r) => r.host === "codex" && r.scenario === 2).map(sample);
  assert.throws(() => score([rows[0], rows[0]]), /repeated/);
  for (const patch of [
    { tokenCap: 300 },
    { model: "other" },
    { violations: 1 },
    { promptHash: "edited" },
    { evidenceDigest: undefined },
    { tokens: -1 },
  ])
    assert.throws(() => score([rows[0], { ...rows[1], ...patch }]));
});
