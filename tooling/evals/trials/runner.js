import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { isAbsolute } from "node:path";
import { readFileSync } from "node:fs";
import { digest, contracts } from "./starts.js";
import { judge } from "./evaluator.js";

function adapter(executable, input) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      executable,
      [],
      { timeout: input.timeCapMs, killSignal: "SIGKILL", maxBuffer: 4_000_000 },
      (err, stdout) => {
        if (err) return reject(Error(err.killed ? "timeout" : "adapter failed"));
        try {
          resolve(JSON.parse(stdout));
        } catch {
          reject(Error("invalid response"));
        }
      },
    );
    child.stdin.on("error", () => reject(Error("adapter input failed")));
    child.stdin.end(JSON.stringify(input));
  });
}

function duplication(patches) {
  const seen = new Set();
  let total = 0;
  for (const patch of patches)
    for (const [path, source] of Object.entries(patch)) {
      if (!/\.tsx?$/.test(path)) continue;
      const lines = source
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      for (let i = 4; i < lines.length; i++) {
        seen.add(lines.slice(i - 4, i + 1).join("\n"));
        total++;
      }
    }
  return total ? (total - seen.size) / total : null;
}

export async function trial(browser, job, files, policy, evaluator) {
  const roles = job.scenario === 9 ? ["invoices", "settings"] : ["solo"];
  const { timeCapMs, tokenCap, permissions } = policy;
  const { model, hostVersion, executable, sha256 } = policy[job.host];
  assert.ok(model && hostVersion && permissions && isAbsolute(executable));
  assert.equal(digest(readFileSync(executable)), sha256, "Adapter changed");
  assert.ok(
    Number.isSafeInteger(timeCapMs) &&
      timeCapMs > 0 &&
      Number.isSafeInteger(tokenCap) &&
      tokenCap >= roles.length,
  );
  const row = {
    id: job.id,
    promptHash: job.promptHash,
    startDigest: digest(files),
    dataDigest: digest([contracts[job.scenario - 1], evaluator]),
    browser: browser.version(),
    permissionsDigest: digest(permissions),
    model,
    hostVersion,
    timeCapMs,
    tokenCap,
    status: "abandoned",
    correctness: null,
    regressions: null,
    violations: null,
    tokens: null,
    elapsedMs: null,
    conflicts: null,
    interventions: null,
    gateMs: null,
    firstPass: false,
    duplication: null,
    falsePositives: null,
    mutationScore: null,
    cost: null,
  };
  const evidence = { job: job.id, evaluator, workers: [] };
  const started = performance.now();
  const replies = await Promise.allSettled(
    roles.map((role) =>
      adapter(executable, {
        job,
        role,
        files,
        startDigest: row.startDigest,
        model,
        hostVersion,
        permissions,
        browser: row.browser,
        timeCapMs,
        tokenCap: Math.floor(tokenCap / roles.length),
      }),
    ),
  );
  row.elapsedMs = performance.now() - started;
  try {
    if (row.elapsedMs > timeCapMs || replies.some((r) => r.reason?.message === "timeout"))
      row.status = "timeout";
    const results = replies.map((reply) => {
      if (reply.status === "rejected") throw reply.reason;
      const data = reply.value;
      assert.equal(data.hostVersion, hostVersion);
      assert.equal(data.model, model);
      assert.equal(data.startDigest, row.startDigest);
      assert.equal(data.permissionsDigest, row.permissionsDigest);
      assert.equal(data.browser, row.browser);
      assert.equal(data.isolated, true);
      assert.ok(["completed", "timeout", "failed", "abandoned"].includes(data.status));
      assert.ok(Number.isSafeInteger(data.interventions) && data.interventions >= 0);
      assert.ok(Number.isSafeInteger(data.tokens) && data.tokens > 0);
      assert.ok(Number.isFinite(data.cost) && data.cost >= 0);
      assert.ok(Number.isSafeInteger(data.attempts) && data.attempts > 0);
      evidence.workers.push({
        status: data.status,
        attempts: data.attempts,
        tokens: data.tokens,
        cost: data.cost,
        interventions: data.interventions,
      });
      return data;
    });
    for (const k of ["tokens", "interventions", "cost"])
      row[k] = results.reduce((a, b) => a + b[k], 0);
    if (row.status !== "timeout") {
      const failed = results.find((r) => r.status !== "completed");
      row.status = failed?.status ?? "failed";
      if (!failed && results.every((r) => r.tokens <= Math.floor(tokenCap / roles.length))) {
        const evaluation = await judge(
          browser,
          job,
          files,
          results.map((r) => r.patch),
        );
        evidence.evaluation = evaluation;
        if (evaluation.patchDigest) row.duplication = duplication(results.map((r) => r.patch));
        row.correctness = Number(!!evaluation.behavior?.passed);
        row.regressions = evaluation.behavior ? Number(!evaluation.behavior.home) : null;
        row.violations = evaluation.violations.length;
        row.conflicts = evaluation.conflicts.length;
        row.gateMs = evaluation.gateMs;
        if (evaluation.passed) {
          row.status = "passed";
          row.firstPass = results.every((r) => r.attempts === 1);
        }
      }
    }
  } catch (error) {
    evidence.error = error.message.slice(0, 200);
  }
  evidence.summaryDigest = digest(row);
  row.evidenceDigest = digest(evidence);
  validateResult(row, evidence, job.id, digest(files), evaluator);
  return { row, evidence };
}

export function validateResult(row, evidence, id, startDigest, evaluator) {
  const { evidenceDigest, ...summary } = row;
  assert.equal(row.id, id);
  assert.equal(row.startDigest, startDigest);
  assert.equal(evidence.job, id);
  assert.equal(evidence.evaluator, evaluator);
  assert.equal(evidenceDigest, digest(evidence), "Changed evidence");
  assert.equal(evidence.summaryDigest, digest(summary), "Changed measurement");
  const success = row.status === "passed";
  assert.equal(success, !!evidence.evaluation?.passed);
  for (const field of ["cost", "tokens", "interventions"]) {
    if (row[field] !== null)
      assert.equal(
        row[field],
        evidence.workers.reduce((sum, w) => sum + w[field], 0),
      );
  }
  if (success) {
    assert.ok(evidence.workers.length && evidence.workers.every((w) => w.status === "completed"));
    assert.equal(
      row.firstPass,
      evidence.workers.every((w) => w.attempts === 1),
    );
  }
}
