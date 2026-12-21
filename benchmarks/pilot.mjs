import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { validateResult } from "../tooling/evals/trials/runner.js";
import { contracts, digest } from "../tooling/evals/trials/starts.js";
import { score, schedule } from "../tooling/evals/study.js";
import assert from "node:assert/strict";

const root = join(import.meta.dirname, "results/v0.4.0");
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const readLocal = (name) => read(join(root, name + ".json"));
const write = (name, value) =>
  writeFileSync(join(root, name + ".json"), JSON.stringify(value) + "\n");
function exportPilot(folder) {
  const { plan, ...manifest } = read(join(folder, "manifest.json"));
  assert.deepEqual(plan, schedule());
  const conditions = read(join(folder, "conditions.json"));
  for (const host of ["codex", "claude"]) delete conditions[host].executable;
  const entries = plan.planned.flatMap((job) => {
    const path = join(folder, job.id.replaceAll("/", "-") + ".json");
    return existsSync(path) ? [read(path)] : [];
  });
  const data = { manifest, conditions, entries };
  const summary = verify(data);
  assert.ok(
    !/\/Users\/|\/private\/var\/|\/home\/|\/tmp\/|Bearer |[\w.+-]+@[\w.-]+\.[a-z]+/i.test(
      JSON.stringify(data),
    ),
    "Remove private evidence before sharing",
  );
  write("observations", data);
  write("results", summary);
}
function verify({ manifest, conditions, entries }) {
  const plan = schedule();
  const jobs = new Map(plan.planned.map((job) => [job.id, job]));
  const rows = [];
  const empty = {};
  for (const { row, evidence } of entries) {
    const job = jobs.get(row.id);
    assert.ok(job, "Unknown job");
    validateResult(
      row,
      evidence,
      row.id,
      manifest.starts[job.arm + "/" + job.scenario],
      manifest.evaluator,
    );
    assert.equal(row.dataDigest, digest([contracts[job.scenario - 1], manifest.evaluator]));
    assert.equal(row.model, conditions[job.host].model);
    assert.equal(row.hostVersion, conditions[job.host].hostVersion);
    assert.equal(row.permissionsDigest, digest(conditions.permissions));
    assert.equal(row.browser, manifest.browser);
    for (const key of ["timeCapMs", "tokenCap"]) assert.equal(row[key], conditions[key]);
    if (evidence.evaluation?.patchDigest === digest({}))
      empty[job.host] = (empty[job.host] ?? 0) + 1;
    rows.push(row);
  }
  assert.ok(rows.length);
  const { missing, ...summary } = score(rows, plan);
  return { ...summary, missing: missing.length, empty };
}
if (process.argv[2] === "--export") exportPilot(resolve(process.argv[3]));
const report = verify(readLocal("observations"));
assert.deepEqual(report, readLocal("results"));
console.log(
  "Fixed-context submissions",
  report.observed,
  "missing",
  report.missing,
  "empty patches",
  report.empty,
);
