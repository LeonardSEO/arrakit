import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { generate } from "@arrakit/cli";
import { audit } from "@arrakit/architecture";
import { agentAudit } from "../agent-audit.js";
import { install } from "../../packages/skills/index.js";

function project(t) {
  const root = mkdtempSync(join(tmpdir(), "arrakit-agents-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test("a subset includes linked skills and credits, preserves existing skills and has no full lock", (t) => {
  const root = project(t);
  const skills = join(root, ".agents/skills");
  mkdirSync(join(skills, "mine"), { recursive: true });
  const args = ["--skill", "principle-explain-the-number", "--skill", "agent-browser"];
  const run = (...flags) =>
    execFileSync(process.execPath, [resolve("packages/skills/index.js"), ...args, ...flags], {
      cwd: root,
      encoding: "utf8",
    });
  assert.match(run(), /benchmark-checklist/);
  assert.deepEqual(readdirSync(skills), ["mine"]);
  run("--apply");
  assert.deepEqual(readdirSync(skills).sort(), [
    "agent-browser",
    "benchmark-checklist",
    "mine",
    "principle-explain-the-number",
  ]);
  assert.ok(existsSync(join(root, ".agents/LICENSE")));
  assert.ok(existsSync(join(skills, "agent-browser/LICENSE")));
  assert.equal(existsSync(join(root, "skills-lock.json")), false);
  assert.match(run("--apply"), /0 files/);
});

test("linked guides preserve the referenced agents and do not activate dormant workflows", (t) => {
  const root = project(t);
  install(root, true, ["poteto-help"]);
  assert.ok(existsSync(join(root, ".agents/agents/poteto-agent.md")));
  assert.ok(existsSync(join(root, ".agents/skills/principle-laziness-protocol/SKILL.md")));
  assert.equal(existsSync(join(root, ".agents/skills/setup-benny")), false);
  assert.equal(existsSync(join(root, ".agents/plugin.json")), false);
});

test("design selections check independent icon license conflicts before writes", (t) => {
  const root = project(t);
  mkdirSync(join(root, "docs/licenses"), { recursive: true });
  writeFileSync(join(root, "docs/licenses/lucide.txt"), "mine");
  assert.throws(() => install(root, true, ["design-taste-frontend"]), /conflicting/);
  assert.equal(existsSync(join(root, ".agents")), false);
});

test("unknown skill names, path traversal and existing conflicts fail before additions", (t) => {
  const root = project(t);
  assert.throws(() => install(root, true, ["../tdd"]), /Unknown/);
  assert.throws(() => install(root, true, ["setup-benny"]), /Unknown/);
  assert.deepEqual(readdirSync(root), []);
  mkdirSync(join(root, ".agents/skills/tdd"), { recursive: true });
  const file = join(root, ".agents/skills/tdd/SKILL.md");
  writeFileSync(file, "mine");
  assert.throws(() => install(root, true, ["architect", "tdd"]), /conflicting/);
  assert.equal(readFileSync(file, "utf8"), "mine");
  assert.equal(existsSync(join(root, ".agents/skills/architect")), false);
});

test("selective install refuses a linked skill directory", (t) => {
  const root = project(t),
    outside = project(t);
  mkdirSync(join(root, ".agents"));
  symlinkSync(outside, join(root, ".agents/skills"), "junction");
  assert.throws(() => install(root, true, ["architect"]), /Unsafe/);
  assert.deepEqual(readdirSync(outside), []);
});

test("a private dependency fails without instructions and a public command repairs the graph", (t) => {
  const root = project(t);
  const from = generate(root, "orders");
  const owner = generate(root, "billing");
  writeFileSync(
    join(owner, "owner.ts"),
    "export function save(){ localStorage.setItem('billing','paid') }",
  );
  const consumer = join(from, "submit.ts");
  writeFileSync(consumer, "import {save} from '../billing/owner'; save()");
  const violation = audit(root).find((item) => item.rule === "boundary");
  assert.match(violation?.detail, /billing\/owner/);
  writeFileSync(join(owner, "index.ts"), "export {save} from './owner'");
  writeFileSync(consumer, "import {save} from '../billing'; save()");
  assert.deepEqual(audit(root), []);
  assert.deepEqual(readdirSync(root), ["apps"]);
});

test("every distributed skill has a current discovery and attribution audit", () => {
  const report = JSON.parse(readFileSync("tooling/policy/agent-audit.json", "utf8"));
  assert.deepEqual(agentAudit(), report);
  assert.deepEqual(report.unresolvedRelativeLinks, []);
  assert.equal(report.records.filter((row) => row.spdx === "review-needed").length, 0);
  assert.equal(report.records.filter((row) => row.invocation === "dormant").length, 3);
  assert.deepEqual(
    report.records.map((row) => row.path),
    JSON.parse(readFileSync("skills-lock.json", "utf8")).skills,
  );
});

if (process.env.ARRAKIT_BROWSER_TESTS === "1")
  test("a project without instructions can generate, repair and verify a feature", async (t) => {
    const root = project(t);
    const feature = generate(root, "orders");
    const app = join(root, "apps/web");
    for (const name of ["index.html", "package.json", "src/app", "tsconfig.json", "vite.config.ts"])
      cpSync(join("apps/web", name), join(app, name), { recursive: true });
    cpSync("packages/typescript-config", join(root, "packages/typescript-config"), {
      recursive: true,
    });
    cpSync("packages/core", join(root, "packages/core"), { recursive: true });
    mkdirSync(join(app, "node_modules/@arrakit"), { recursive: true });
    symlinkSync(join(root, "packages/core"), join(app, "node_modules/@arrakit/core"), "junction");
    for (const name of ["node_modules", "apps/web/node_modules/@tanstack"])
      symlinkSync(resolve(name), join(root, name), "junction");
    const view = join(feature, "view.tsx");
    writeFileSync(
      view,
      "export default function Orders(){localStorage.setItem('orders','1');return <h1>Orders</h1>}",
    );
    assert.ok(audit(root).some((row) => row.rule === "single-writer"));
    writeFileSync(
      view,
      `import {useState} from "react"
export default function Orders(){
  const [submitted,setSubmitted]=useState(false)
  return <><h1>Orders</h1><button onClick={()=>setSubmitted(true)}>Submit order</button>{submitted&&<p>Order submitted</p>}</>
}`,
    );
    const file = join(feature, "verification.json");
    const map = JSON.parse(readFileSync(file, "utf8"));
    map.steps.push(["click", "Submit order"], ["expect", "Order submitted"]);
    writeFileSync(file, JSON.stringify(map));
    assert.deepEqual(audit(root), []);
    const { verify } = await import("@arrakit/verify");
    const result = await verify({
      feature: "orders",
      root: app,
      evidence: true,
      output: resolve("artifacts/agent-evidence"),
    });
    assert.equal(result.passed, true);
    assert.ok(result.results.length >= 2);
    t.diagnostic("Generated feature SHA-256 " + result.digest);
  });
