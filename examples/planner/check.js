import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { build } from "vite";
import { audit, maps } from "@arrakit/architecture";
import { verify } from "@arrakit/verify";

const root = import.meta.dirname;
const source = "examples/planner/src";
const indexedDBOwners = [
  {
    rule: "single-writer",
    feature: "invoices",
    database: "arrakit-planner",
    reason: "Only the invoice owner may commit a versioned invoice in a local transaction.",
    owner: "planner",
    review: "acceptance/planner/contract.json",
  },
];
assert.deepEqual(audit(process.cwd(), { source, indexedDBOwners }), []);
const run = (bin, ...args) => execFileSync(process.execPath, [bin, ...args], { stdio: "inherit" });
run("node_modules/typescript/bin/tsc", "--noEmit", "-p", root);
run(
  "node_modules/eslint/bin/eslint.js",
  "--config",
  join(root, "eslint.config.js"),
  "--max-warnings",
  "0",
  source,
);
await build({ root });
for (const { id } of maps(source)) {
  await verify({
    dist: join(root, "dist"),
    map: join(source, "features", id, "verification.json"),
    output: resolve("artifacts/planner", id),
    evidence: process.argv.includes("--evidence"),
  });
}
await import("./recovery.js");
