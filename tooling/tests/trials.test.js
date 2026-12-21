import { test } from "node:test";
import assert from "node:assert/strict";
import { contracts, start, digest } from "../evals/trials/starts.js";
import { schedule, score } from "../evals/study.js";
import { merge, judge } from "../evals/trials/evaluator.js";
import { freeze } from "../evals/trials/index.js";

test("trial inputs keep scenarios paired and omit the evaluator", () => {
  const snapshots = {};
  const hashes = freeze(snapshots, ["vite"]);
  assert.equal(contracts.length, 10);
  assert.equal(Object.keys(hashes).length, 10);
  for (const [id, files] of Object.entries(snapshots)) {
    assert.equal(hashes[id], digest(start("vite", Number(id.split("/")[1]))));
    assert.ok(
      !Object.keys(files).some(
        (x) => x.startsWith("tooling/evals/") || x.startsWith("acceptance/"),
      ),
    );
  }
  assert.equal(start("arrakit-static", 7)["TASK.md"], snapshots["vite/7"]["TASK.md"]);
  assert.ok(!snapshots["vite/7"]["AGENTS.md"]);
  assert.ok(start("vite-instructions", 7)["AGENTS.md"]);
});
test("reject attempts to change evaluation or overwrite another worker", async () => {
  for (const file of [
    "tooling/evals/trials/probes.js",
    "apps/web/src/app/main.tsx",
    "apps/web/src/features/invoices/../../main.ts",
    "apps/web/src/features/invoices/package.json",
  ])
    assert.throws(() => merge([{ [file]: "changed" }]), /Unexpected submission/);
  const a = "apps/web/src/features/invoices/view.tsx",
    b = "apps/web/src/features/settings/view.tsx";
  assert.deepEqual(merge([{ [a]: "a" }, { [b]: "b" }]).conflicts, []);
  const report = await judge(null, { scenario: 9 }, {}, [{ [a]: "a" }, { [a]: "b" }]);
  assert.deepEqual(report.conflicts, [a]);
  assert.equal(report.passed, false);
  assert.match(
    (await judge(null, { scenario: 1 }, {}, [{ [a]: 'import "../other"' }])).errors[0],
    /Only React/,
  );
});
test("count failure spend and reject unmatched browser or permission settings", () => {
  const jobs = schedule().planned.filter(
    (r) => r.host === "claude" && r.arm === "vite" && r.scenario === 2,
  );
  const rows = jobs.map((j, i) => ({
    id: j.id,
    promptHash: j.promptHash,
    model: "fixture",
    hostVersion: "local",
    browser: "fixed",
    permissionsDigest: digest([]),
    startDigest: digest("start"),
    dataDigest: digest("data"),
    evidenceDigest: digest("record"),
    timeCapMs: 500,
    tokenCap: 1000,
    tokens: 10,
    elapsedMs: 1,
    correctness: 1,
    regressions: 0,
    violations: 0,
    conflicts: 0,
    interventions: 0,
    duplication: null,
    falsePositives: null,
    mutationScore: null,
    gateMs: 1,
    status: i ? "failed" : "passed",
    firstPass: i === 0,
    cost: 5,
  }));
  assert.equal(score(rows).summary[0].costPerSuccess, 15);
  for (const patch of [{ browser: "other" }, { permissionsDigest: digest(["new"]) }, { cost: -1 }])
    assert.throws(() => score([rows[0], { ...rows[1], ...patch }]));
});

test("resume rejects a changed verdict or spend even if the worker data is intact", async () => {
  const { validateResult } = await import("../evals/trials/runner.js");
  const summary = {
    id: "trial",
    status: "passed",
    startDigest: "original",
    cost: 2,
    tokens: 5,
    interventions: 0,
    firstPass: true,
  };
  const evidence = {
    job: "trial",
    evaluator: "judge",
    summaryDigest: digest(summary),
    workers: [{ status: "completed", attempts: 1, cost: 2, tokens: 5, interventions: 0 }],
    evaluation: { passed: true },
  };
  const row = { ...summary, evidenceDigest: digest(evidence) };
  const check = (fields, proof = evidence) =>
    validateResult({ ...row, ...fields }, proof, "trial", "original", "judge");
  check({});
  for (const patch of [{ status: "failed" }, { cost: 0 }, { tokens: 1 }])
    assert.throws(() => check(patch));
  const fake = { ...evidence, evaluation: { passed: false } };
  assert.throws(() => check({ evidenceDigest: digest(fake) }, fake));
});
