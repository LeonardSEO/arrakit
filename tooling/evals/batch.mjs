import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import { trial, validateResult } from "./trials/runner.js";
import { start, digest } from "./trials/starts.js";
import { score } from "./study.js";

const dir = resolve(process.argv[2]);
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const save = (name, value, flag = "w") =>
  writeFileSync(join(dir, name + ".json"), JSON.stringify(value, null, 2) + "\n", { flag });
const manifest = read(join(dir, "manifest.json"));
const { jobs, ...policy } = read(process.argv[3]);
assert.equal(policy.authorizeAgentExecution, true);
const { plan, starts, evaluator } = manifest;
const fresh = mkdtempSync(join(tmpdir(), "arrakit-conditions-"));
try {
  execFileSync(process.execPath, ["tooling/evals/trials/index.js", "prepare", fresh]);
  assert.deepEqual(read(join(fresh, "manifest.json")), manifest, "Start or evaluator drift");
} finally {
  rmSync(fresh, { recursive: true, force: true });
}
if (!existsSync(join(dir, "conditions.json"))) save("conditions", policy, "wx");
assert.deepEqual(read(join(dir, "conditions.json")), policy);
assert.ok(jobs.length && jobs.every((id) => plan.planned.some((job) => job.id === id)));
const rows = new Map();
const pending = [];
for (const job of plan.planned) {
  const file = join(dir, job.id.replaceAll("/", "-") + ".json");
  if (existsSync(file)) {
    const { row, evidence } = read(file);
    validateResult(row, evidence, job.id, starts[job.arm + "/" + job.scenario], evaluator);
    rows.set(job.id, row);
  } else if (jobs.includes(job.id)) pending.push(job);
}
function report() {
  const ordered = plan.planned.flatMap((job) => (rows.has(job.id) ? [rows.get(job.id)] : []));
  const summary = score(ordered, plan);
  save("rows", ordered);
  save("progress", summary);
}
report();
const browser = await chromium.launch();
const paused = new Set();
async function lane(host) {
  while (!paused.has(host)) {
    const index = pending.findIndex((job) => job.host === host);
    if (index < 0) return;
    const [job] = pending.splice(index, 1);
    const files = start(job.arm, job.scenario);
    assert.equal(digest(files), starts[job.arm + "/" + job.scenario]);
    const data = await trial(browser, job, files, policy, evaluator);
    save(job.id.replaceAll("/", "-"), data, "wx");
    rows.set(job.id, data.row);
    report();
    console.log(rows.size, job.id, data.row.status, data.row.tokens);
    if (["abandoned", "timeout"].includes(data.row.status)) {
      paused.add(host);
      process.exitCode = 1;
    }
  }
}
try {
  const result = await Promise.allSettled(["codex", "claude", "codex", "claude"].map(lane));
  for (const item of result) if (item.status === "rejected") throw item.reason;
} finally {
  await browser.close();
}
