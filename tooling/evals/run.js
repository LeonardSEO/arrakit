import { readFileSync, mkdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { audit, maps } from "@arrakit/architecture";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
const run = promisify(execFile);
import { schedule } from "./study.js";
const output = "artifacts/evals";
mkdirSync(output, { recursive: true });
const save = (name, data) =>
  writeFileSync(join(output, name + ".json"), JSON.stringify(data, null, 2));
save("schedule", schedule());
const cli = resolve("packages/cli/index.js");
const trials = [];
for (let repeat = 1; repeat <= 3; repeat++) {
  const root = mkdtempSync(join(tmpdir(), "arrakit-pilot-"));
  const sample = { repeat, passed: false };
  try {
    const start = performance.now();
    const create = (slug) => run(process.execPath, [cli, "feature", slug], { cwd: root });
    await create("orders");
    sample.oneMs = performance.now() - start;
    const parallel = performance.now();
    await Promise.all(["invoices", "settings"].map(create));
    sample.parallelMs = performance.now() - parallel;
    const race = await Promise.allSettled([create("conflict"), create("conflict")]);
    assert.equal(race.filter((result) => result.status === "fulfilled").length, 1);
    assert.match(
      race.find((result) => result.status === "rejected").reason.stderr,
      /exists|Concurrent|ENOTEMPTY|EEXIST/,
    );
    const gate = performance.now();
    assert.deepEqual(audit(root), []);
    assert.equal(maps(join(root, "apps/web/src")).length, 4);
    sample.gateMs = performance.now() - gate;
    const reportFile = join(root, "race.json");
    await run(process.execPath, [
      "node_modules/vitest/vitest.mjs",
      "run",
      "tooling/tests/core.spec.ts",
      "-t",
      "two concurrent",
      "--reporter=json",
      "--outputFile",
      reportFile,
    ]);
    const report = JSON.parse(readFileSync(reportFile, "utf8"));
    assert.equal(report.numPassedTests, 1);
    sample.passed = true;
  } catch (e) {
    sample.error = e.message;
    process.exitCode = 1;
  } finally {
    trials.push(sample);
    save("pilot", {
      scope: "Local generator, graph and same-tab command replay only",
      node: process.version,
      trials,
    });
    rmSync(root, { recursive: true, force: true });
  }
}
console.table(trials);
