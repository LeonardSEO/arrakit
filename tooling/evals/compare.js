import {
  writeFileSync,
  mkdirSync,
  cpSync,
  symlinkSync,
  rmSync,
  mkdtempSync,
  readFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { loadavg, availableParallelism, platform, arch } from "node:os";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { generate } from "@arrakit/cli";
import { probes } from "./probes.js";
import assert from "node:assert/strict";

import { arms } from "./study.js";
const run = randomUUID();
const out = resolve("artifacts/evals/comparisons", run);
mkdirSync(out, { recursive: true });
mkdirSync(".arrakit-tmp", { recursive: true });
const scratch = mkdtempSync(resolve(".arrakit-tmp", "comparison-"));
const results = {
  run,
  kind: "static controls only",
  node: process.version,
  platform: platform(),
  arch: arch(),
  cpus: availableParallelism(),
  load: loadavg(),
  lock: createHash("sha256").update(readFileSync("pnpm-lock.yaml")).digest("hex"),
  probes,
  rows: [],
};
const lock = JSON.parse(readFileSync("skills-lock.json", "utf8"));
const extra = new Set(lock.extensions.flatMap((s) => s.skills));
function prepare(root, arm) {
  const copy = (path) => cpSync(path, join(root, path), { recursive: true });
  mkdirSync(join(root, "apps/web/src"), { recursive: true });
  symlinkSync(resolve("apps/web/node_modules"), join(root, "apps/web/node_modules"), "junction");
  copy("packages/typescript-config/base.json");
  copy("apps/web/tsconfig.json");
  if (arm.startsWith("arrakit")) copy("apps/web/vite.config.ts");
  else
    writeFileSync(
      join(root, "apps/web/vite.config.ts"),
      "import react from '@vitejs/plugin-react';export default {plugins:[react()]}",
    );
  if (arm === "vite-instructions" || arm === "arrakit-full") copy("AGENTS.md");
  if (arm === "vite-pstack" || arm === "arrakit-full")
    for (const path of Object.keys(lock.files)) {
      if (
        arm === "vite-pstack" &&
        (extra.has(path.split("/")[2]) ||
          path.includes("thermo-nuclear-code-quality-review") ||
          path.endsWith("LICENSE-cursor-team-kit"))
      )
        continue;
      copy(path);
    }
  for (const id of ["invoices", "review"]) generate(root, id);
  const features = join(root, "apps/web/src/features");
  writeFileSync(join(features, "invoices/owner.ts"), "export const readInvoices=()=>[]");
  writeFileSync(join(features, "invoices/index.ts"), "export {readInvoices} from './owner'");
  mkdirSync(join(features, "review/ui"));
  writeFileSync(join(features, "review/ui/peer.ts"), "import './case9'");
  return join(features, "review/ui");
}
function measure(root, arm, dir, variant, repeat) {
  const hash = createHash("sha256");
  for (const p of probes) {
    const source = p[variant];
    hash.update(source);
    writeFileSync(join(dir, "case" + p.scenario + ".tsx"), source);
  }
  const raw = execFileSync(
    process.execPath,
    ["tooling/evals/gate.js", root, String(arm.startsWith("arrakit"))],
    { encoding: "utf8", timeout: 60000 },
  );
  const { findings, files, ms } = JSON.parse(raw);
  const checks = probes.map(({ scenario, rule }) => {
    const file = "case" + scenario + ".tsx";
    const found = findings.filter(
      (f) => f.file.endsWith("/" + file) || f.file.endsWith("\\" + file),
    );
    return {
      scenario,
      detected: found.some((f) => f.rule === rule),
      other: found.filter((f) => f.rule !== rule).map((f) => f.rule),
    };
  });
  assert.ok(files >= 17, "Unexpectedly few files analyzed");
  return { arm, repeat, variant, hash: hash.digest("hex"), files, ms, checks, findings };
}
const persist = () => writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 2));
try {
  const roots = arms.map((arm) => {
    const root = join(scratch, arm);
    return { arm, root, dir: prepare(root, arm) };
  });
  for (let i = 0; i < 5; i++) {
    for (const { root, dir, arm } of [...roots.slice(i), ...roots.slice(0, i)]) {
      for (const variant of i % 2 ? ["bad", "good"] : ["good", "bad"]) {
        const row = measure(root, arm, dir, variant, i + 1);
        results.rows.push(row);
        persist();
      }
      console.log("Finished", i + 1, arm);
    }
  }
  for (const variant of ["bad", "good"]) {
    const rows = results.rows.filter((r) => r.variant === variant);
    assert.equal(new Set(rows.map((r) => r.hash)).size, 1);
    assert.equal(rows.length, 25);
  }
  const summary = arms.map((arm) => {
    const rows = results.rows.filter((r) => r.arm === arm);
    const valid = rows.filter((r) => r.variant === "good");
    const invalid = rows.filter((r) => r.variant === "bad");
    const times = valid.map((r) => r.ms.total).sort((a, b) => a - b);
    const hits = invalid.map((r) => r.checks.filter((c) => c.detected).length);
    return {
      arm,
      detectedPerRun: hits,
      cleanDiagnostics: valid.map((r) => r.findings.length),
      minMs: times[0],
      medianMs: times[2],
      maxMs: times[4],
    };
  });
  results.summary = summary;
  persist();
  console.table(summary);
  console.log(out);
  assert.ok(
    summary.every((s) => s.cleanDiagnostics.every((n) => n === 0)),
    "Investigate false positives",
  );
  assert.ok(
    summary
      .filter((s) => s.arm.startsWith("arrakit"))
      .every((s) => s.detectedPerRun.every((n) => n === probes.length)),
    "Missing expected control",
  );
} catch (error) {
  results.error = error.message;
  persist();
  console.error(out);
  throw error;
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
