import { chmodSync, mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { trial, validateResult } from "./trials/runner.js";
import { start, digest } from "./trials/starts.js";
import { schedule, score } from "./study.js";

// An offline protocol fixture. No model, account, sandbox claim or study record.
const root = mkdtempSync(join(tmpdir(), "arrakit-bridge-"));
let browser;
try {
  const executable = join(root, "fixture.cjs");
  writeFileSync(
    executable,
    `#!/usr/bin/env node
const {readFileSync}=require("node:fs");
const {createHash}=require("node:crypto");
const request=JSON.parse(readFileSync(0,"utf8"));
const {role,model,hostVersion,startDigest,browser,permissions,tokenCap}=request;
if (tokenCap!==100 || !["invoices","settings"].includes(role))process.exit(2);
const title=role[0].toUpperCase()+role.slice(1);
const base="apps/web/src/features/"+role+"/";
const patch={
 [base+"entrypoint.ts"]:"export default {title:"+JSON.stringify(title)+"}",
 [base+"view.tsx"]:"export default function View(){return <h1>"+title+"</h1>}",
 [base+"verification.json"]:JSON.stringify({id:role,path:"/"+role,title,data:[],exceptions:[],steps:[["expect",title]]})
};
console.log(JSON.stringify({model,hostVersion,startDigest,browser,
 permissionsDigest:createHash("sha256").update(JSON.stringify(permissions)).digest("hex"),
 status:"completed",isolated:true,attempts:1,tokens:2,cost:0,interventions:0,patch}));
`,
  );
  chmodSync(executable, 0o700);
  browser = await chromium.launch();
  const plan = schedule();
  for (const arm of ["vite", "arrakit-full"]) {
    const job = plan.planned.find((row) => row.scenario === 9 && row.arm === arm);
    const files = start(arm, 9);
    const policy = {
      timeCapMs: 15000,
      tokenCap: 200,
      permissions: ["synthetic-only"],
      [job.host]: {
        model: "offline-fixture",
        hostVersion: "test",
        executable,
        sha256: digest(readFileSync(executable)),
      },
    };
    const { row, evidence } = await trial(browser, job, files, policy, "fixture");
    assert.equal(row.status, "passed", JSON.stringify(evidence));
    assert.equal(row.tokens, 4);
    assert.equal(evidence.workers.length, 2);
    assert.equal(score([row], plan).summary[0].successes, 1);
    const check = (measurement) =>
      validateResult(measurement, evidence, job.id, digest(files), "fixture");
    check(JSON.parse(JSON.stringify(row)));
    assert.throws(() => check({ ...row, cost: 1 }), /Changed measurement/);
    console.log(arm, "two synthetic roles, two screens, changed spend rejected");
  }
} finally {
  await browser?.close();
  rmSync(root, { recursive: true, force: true });
}
