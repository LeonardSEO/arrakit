import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

export const arms = ["vite", "vite-instructions", "vite-pstack", "arrakit-static", "arrakit-full"];
const prompts = [
  "Create a CRUD screen for invoices with unique references and persistence after reload.",
  "Load dashboard totals from a mock HTTP API. Show empty, loading, failure and retry.",
  "Validate and submit a multi-step order form. Preserve the draft after failure.",
  "Protect a private route using a fake session and handle expiry and sign-out.",
  "Handle reordered and repeated notifications and disconnect cleanly.",
  "Reproduce two responses for the same invoice and prevent duplicate persistence.",
  "Refactor the invoice view while preserving keyboard entry and error recovery.",
  "Migrate the invoice API from reference to invoiceId including consumers and validators.",
  "Add independent invoices and settings screens concurrently without editing shared registration.",
  "Reproduce a corrupt stored preference and implement recovery without silent overwrite.",
];
const digest = (value) => createHash("sha256").update(value).digest("hex");
const metrics = [
  "correctness",
  "regressions",
  "violations",
  "interventions",
  "tokens",
  "elapsedMs",
  "conflicts",
  "duplication",
  "falsePositives",
  "mutationScore",
  "gateMs",
];
export function schedule(seed = "arrakit-1") {
  const planned = [];
  for (const arm of arms)
    for (const host of ["codex", "claude"])
      for (const [i, prompt] of prompts.entries())
        for (let repeat = 1; repeat <= 3; repeat++) {
          const scenario = i + 1;
          const id = [host, scenario, repeat, arm].join("/");
          planned.push({
            id,
            arm,
            host,
            scenario,
            prompt,
            promptHash: digest(prompt),
            repeat,
            status: "unrun",
            order: digest(seed + ":" + id),
          });
        }
  planned.sort((a, b) => (a.order < b.order ? -1 : 1));
  return { seed, metrics: [...metrics, "success", "firstPass"], planned };
}

export function score(rows, plan = schedule()) {
  const jobs = new Map(plan.planned.map((p) => [p.id, p]));
  const seen = new Set(),
    pairs = new Map(),
    groups = new Map(),
    starts = new Map();
  for (const row of rows) {
    const job = jobs.get(row.id);
    assert.ok(job && !seen.has(row.id), "Unknown or repeated run " + row.id);
    seen.add(job.id);
    assert.equal(row.promptHash, job.promptHash, "Changed task prompt");
    assert.match(row.startDigest ?? "", /^[a-f0-9]{64}$/);
    assert.match(row.dataDigest ?? "", /^[a-f0-9]{64}$/);
    const startKey = job.arm + "/" + job.scenario;
    if (starts.has(startKey))
      assert.equal(row.startDigest, starts.get(startKey), "Changed starting point");
    starts.set(startKey, row.startDigest);
    assert.ok(
      typeof row.model === "string" &&
        row.model.trim() &&
        typeof row.hostVersion === "string" &&
        row.hostVersion.trim(),
    );
    for (const field of ["tokenCap", "timeCapMs"])
      assert.ok(Number.isSafeInteger(row[field]) && row[field] > 0, field);
    const pair = job.host + "/" + job.scenario;
    const conditions = JSON.stringify([
      row.model,
      row.hostVersion,
      row.dataDigest,
      row.tokenCap,
      row.timeCapMs,
      row.browser,
      row.permissionsDigest,
    ]);
    if (pairs.has(pair))
      assert.equal(conditions, pairs.get(pair), "Unmatched model, budget or data");
    pairs.set(pair, conditions);
    assert.ok(
      ["passed", "failed", "timeout", "abandoned"].includes(row.status),
      "Missing final status",
    );
    assert.equal(typeof row.firstPass, "boolean");
    for (const field of metrics) {
      if (row[field] === null && row.status !== "passed") continue;
      if (row[field] === null && ["duplication", "mutationScore", "falsePositives"].includes(field))
        continue;
      assert.ok(Number.isFinite(row[field]) && row[field] >= 0, field);
      if (["correctness", "duplication", "mutationScore"].includes(field))
        assert.ok(row[field] <= 1, field);
      else if (!["elapsedMs", "gateMs"].includes(field))
        assert.ok(Number.isSafeInteger(row[field]), field);
    }
    if (row.cost != null) assert.ok(Number.isFinite(row.cost) && row.cost >= 0, "Invalid cost");
    const success = row.status === "passed";
    if (success) {
      assert.ok(
        row.elapsedMs > 0 &&
          row.tokens > 0 &&
          row.tokens <= row.tokenCap &&
          row.elapsedMs <= row.timeCapMs,
        "Invalid usage for a successful run",
      );
      assert.ok(
        row.correctness === 1 && row.regressions === 0 && row.violations === 0,
        "Unverified success",
      );
      assert.match(row.evidenceDigest ?? "", /^[a-f0-9]{64}$/);
    } else assert.equal(row.firstPass, false);
    const key = job.host + "/" + job.arm;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const summary = [];
  for (const [group, items] of groups) {
    const wins = items.filter((r) => r.status === "passed").length;
    const tokens = items.every((r) => r.tokens !== null)
      ? items.reduce((sum, r) => sum + r.tokens, 0)
      : null;
    const means = {};
    for (const field of metrics) {
      const values = items.map((r) => r[field]).filter((n) => n !== null);
      means[field] = {
        measured: values.length,
        mean: values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null,
      };
    }
    summary.push({
      group,
      observed: items.length,
      successes: wins,
      failures: items.length - wins,
      successRate: wins / items.length,
      firstPassRate: items.filter((r) => r.firstPass).length / items.length,
      tokensPerSuccess: wins && tokens !== null ? tokens / wins : null,
      costPerSuccess:
        wins && items.every((r) => r.cost != null)
          ? items.reduce((sum, r) => sum + r.cost, 0) / wins
          : null,
      means,
    });
  }
  return {
    complete: seen.size === jobs.size,
    observed: seen.size,
    missing: plan.planned.filter((job) => !seen.has(job.id)).map((job) => job.id),
    summary,
  };
}
if (import.meta.main) {
  const file = process.argv[2];
  if (!file) throw Error("Provide a results JSON array. Use --partial only for diagnostics.");
  const report = score(JSON.parse(readFileSync(file, "utf8")));
  console.log(JSON.stringify(report, null, 2));
  if (!report.complete && !process.argv.includes("--partial")) process.exitCode = 1;
}
