import assert from "node:assert/strict";
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { arms, schedule, score } from "../study.js";
import { start, digest, contracts } from "./starts.js";
import { controls } from "./controls.js";
import { judge } from "./evaluator.js";
import { trial, validateResult } from "./runner.js";

const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
const load = (path) => JSON.parse(readFileSync(path, "utf8"));
function seal() {
  const files = readdirSync(import.meta.dirname)
    .filter((x) => x.endsWith(".js"))
    .map((x) => "tooling/evals/trials/" + x);
  files.push("tooling/evals/study.js", "pnpm-lock.yaml");
  for (const directory of ["packages/core", "packages/architecture", "tooling/fixtures/invoices"])
    for (const file of readdirSync(directory).sort())
      if (/\.(js|tsx?|json)$/.test(file)) files.push(directory + "/" + file);
  return digest(files.sort().map((f) => [f, readFileSync(f, "utf8")]));
}
export function freeze(snapshots, variants = arms) {
  const hashes = {};
  for (const arm of variants)
    for (let scenario = 1; scenario <= contracts.length; scenario++) {
      const key = arm + "/" + scenario;
      snapshots[key] = start(arm, scenario);
      hashes[key] = digest(snapshots[key]);
    }
  return hashes;
}

async function main(mode, out, config) {
  assert.ok(["prepare", "smoke", "run"].includes(mode), "Use prepare, smoke or run");
  const browser = await chromium.launch();
  try {
    const plan = schedule();
    const snapshots = {};
    const meta = {
      node: process.version,
      browser: browser.version(),
      evaluator: seal(),
      starts: freeze(snapshots),
    };
    mkdirSync(out, { recursive: true });
    const manifest = join(out, "manifest.json");
    if (mode === "prepare") {
      writeFileSync(manifest, JSON.stringify({ ...meta, plan }, null, 2) + "\n", { flag: "wx" });
      console.log("Pinned 50 starts and 300 unrun jobs in", manifest);
      return;
    }
    if (mode === "smoke") {
      const report = {
        kind: "Local calibration only. No agent runs.",
        ...meta,
        agentRuns: 0,
        planned: plan.planned.length,
        results: [],
      };
      for (const arm of arms)
        for (let scenario = 1; scenario <= 10; scenario++) {
          const base = snapshots[arm + "/" + scenario];
          assert.equal(digest(base), meta.starts[arm + "/" + scenario]);
          for (const broken of arm === "vite" ? [false, true] : [false]) {
            const patches = controls(scenario, base, broken);
            const outcome = await judge(browser, { scenario }, base, patches, { smoke: true });
            const matched =
              outcome.passed === !broken &&
              !!outcome.behavior?.home &&
              !outcome.errors.length &&
              !outcome.violations.length;
            report.results.push({ arm, scenario, broken, matched, outcome });
            if (!matched) {
              console.error(arm, scenario, broken, outcome);
              process.exitCode = 1;
            }
            save(join(out, "calibration.json"), report);
          }
        }
      console.log(
        "Calibration matches",
        report.results.filter((x) => x.matched).length,
        "of",
        report.results.length,
      );
      return;
    }
    assert.deepEqual(
      load(manifest),
      { ...meta, plan },
      "Frozen study changed. Prepare a new run directory.",
    );
    const policy = load(config);
    assert.equal(policy.authorizeAgentExecution, true, "Explicit authorization required");
    assert.ok(
      policy.jobs?.length && policy.jobs.every((id) => plan.planned.some((job) => job.id === id)),
    );
    const ledger = join(out, "conditions.json");
    const { jobs, ...conditions } = policy;
    if (!existsSync(ledger)) save(ledger, conditions);
    assert.deepEqual(load(ledger), conditions, "Use one fixed set of conditions");
    const rows = [];
    for (const job of plan.planned) {
      const path = join(out, job.id.replaceAll("/", "-") + ".json");
      if (!existsSync(path) && jobs.includes(job.id)) {
        const files = start(job.arm, job.scenario);
        assert.equal(digest(files), meta.starts[job.arm + "/" + job.scenario]);
        const data = await trial(browser, job, files, conditions, meta.evaluator);
        writeFileSync(path, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
      }
      if (existsSync(path)) {
        const { row, evidence } = load(path);
        validateResult(
          row,
          evidence,
          job.id,
          meta.starts[job.arm + "/" + job.scenario],
          meta.evaluator,
        );
        rows.push(row);
        save(join(out, "rows.json"), rows);
        save(join(out, "progress.json"), score(rows, plan));
      }
    }
  } finally {
    await browser.close();
  }
}
if (import.meta.main)
  await main(
    process.argv[2],
    resolve(process.argv[3] ?? "artifacts/evals/trials"),
    process.argv[4],
  );
