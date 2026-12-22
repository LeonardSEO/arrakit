import { fetchStarter } from "./starter-lock.js";
import { candidate } from "./candidate.js";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  mkdirSync,
  cpSync,
  writeFileSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { assertDistributable, collect } from "./distribution.js";
const root = mkdtempSync(join(tmpdir(), "arrakit-release-"));
const shell = process.platform === "win32";
const node = process.execPath;
const project = join(root, "new-app");
const run = (bin, args, cwd) =>
  execFileSync(bin, args, { cwd, stdio: "inherit", shell: shell && bin !== node });
const pnpm = (...args) => run(shell ? "pnpm.cmd" : "pnpm", args, project);
const version = JSON.parse(readFileSync("package.json", "utf8")).version;
function unpack(name) {
  const target = join(root, name);
  mkdirSync(target);
  const archive = resolve("artifacts/packages", name + "-" + version + ".tgz");
  run("tar", ["xzf", archive], target);
  return join(target, "package/index.js");
}
try {
  const create = unpack("create-arrakit");
  const skills = unpack("arrakit-skills");
  const starter = unpack("arrakit");
  run(node, [starter, "starter-app", "--no-install"], root);
  const manifest = JSON.parse(readFileSync(join(root, "arrakit/package/package.json"), "utf8"));
  assert.equal(manifest.name, "arrakit");
  assert.equal(manifest.bin.arrakit, "./index.js");
  assert.equal(manifest.private, false);
  run(node, [create, "new-app", "--no-install"], root);
  const expected = collect(false);
  for (const dir of [project, join(root, "starter-app")]) {
    const actual = readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => !entry.isDirectory())
      .map((entry) =>
        join(entry.parentPath, entry.name)
          .slice(dir.length + 1)
          .replaceAll("\\", "/"),
      );
    assert.deepEqual(actual.sort(), expected.map(([name]) => name).sort());
    for (const [name, bytes] of expected) {
      assertDistributable(name);
      assert.equal(readFileSync(join(dir, name), "base64"), bytes, name);
    }
    const manifest = JSON.parse(readFileSync(join(dir, "package.json")));
    for (const key of [
      "demo",
      "pack:local",
      "smoke",
      "benchmark",
      "test:packages",
      "test:distribution",
      "maintainer:check",
    ])
      assert.ok(!Object.hasOwn(manifest.scripts, key), key);
  }
  assert.deepEqual(readdirSync(join(project, "tooling/policy")), ["rules"]);
  assert.deepEqual(readdirSync(join(project, "tooling/policy/rules")), ["effective.json"]);
  for (const file of [
    "AGENTS.md",
    "README.md",
    "docs/architecture/README.md",
    "docs/verification.md",
  ]) {
    for (const [, target] of readFileSync(join(project, file), "utf8").matchAll(
      /\]\(([^)#]+)(?:#[^)]*)?\)/g,
    )) {
      if (!target.startsWith("https://"))
        assert.ok(
          existsSync(resolve(project, file, "..", target)),
          file + " links to missing " + target,
        );
    }
  }
  assert.deepEqual(readdirSync(join(project, "apps/web/src/features")), [".gitkeep"]);
  assert.ok(!existsSync(join(project, ".git")));
  assert.ok(!existsSync(join(project, "examples")));
  assert.ok(!existsSync(join(project, "tooling/evals")));
  assert.deepEqual(readdirSync(join(project, "apps/web/src/platform")), [".gitkeep"]);
  assert.ok(!existsSync(join(project, "acceptance/planner")));
  assert.deepEqual(
    JSON.parse(readFileSync(join(project, ".github/control-reviewers.json"), "utf8")),
    [],
  );
  await fetchStarter(project, pnpm);
  pnpm("install", "--offline", "--frozen-lockfile");
  const ownSkill = join(project, ".agents/skills/team-rules/SKILL.md");
  mkdirSync(join(ownSkill, ".."), { recursive: true });
  writeFileSync(ownSkill, "---\nname: team-rules\ndescription: Local\n---\n\nUse our client.\n");
  pnpm("check");
  pnpm("build");
  pnpm("verify");
  pnpm("feature:create", "orders");
  pnpm("verify:feature", "orders");
  for (const id of ["invoices", "settings", "dashboard"])
    cpSync("tooling/fixtures/" + id, join(project, "apps/web/src/features", id), {
      recursive: true,
    });
  pnpm("check");
  pnpm("build");
  const probe = join(project, "apps/web/src/features/orders/probe.ts");
  mkdirSync(join(project, "packages"));
  const bridge = join(project, "packages/bridge.ts");
  const reject = (args, expected) => {
    try {
      execFileSync(shell ? "pnpm.cmd" : "pnpm", args, {
        cwd: project,
        encoding: "utf8",
        stdio: "pipe",
        shell,
      });
    } catch (error) {
      const log = error.stdout + error.stderr;
      for (const token of expected) assert.ok(log.includes(token), log);
      console.log("Rejected as expected", expected.join(", "));
      return;
    }
    assert.fail("Gate accepted " + expected.join(", "));
  };
  writeFileSync(
    probe,
    "import {useEffect as sync} from 'react'\nexport function useProbe(){sync(()=>{},[])}\n// temporal coupling",
  );
  reject(["check"], ["arrakit/no-direct-use-effect", "arrakit/no-product-comments"]);
  writeFileSync(bridge, "export * from '../apps/web/src/features/invoices/owner'");
  writeFileSync(
    probe,
    "export * from '../../../../../packages/bridge'\nwindow.localStorage.setItem('invoices','[]')",
  );
  reject(
    ["check"],
    ["arrakit/single-writer", "packages/bridge.ts -> apps/web/src/features/invoices/owner.ts"],
  );
  rmSync(probe);
  rmSync(bridge);
  reject(["verify:feature", "missing"], ["Missing scenario for missing"]);
  const orderView = join(project, "apps/web/src/features/orders/view.tsx");
  writeFileSync(
    orderView,
    "export default function Orders(){return <><h1>Orders</h1><button>Save</button></>}",
  );
  reject(["verify:feature", "orders"], ["has interactive controls"]);
  writeFileSync(
    orderView,
    'export default function Orders(){ "use no memo"; return <h1>Orders</h1> }',
  );
  reject(["build"], ["arrakit/compiler-coverage"]);
  const pending = join(project, "tooling/tests/pending.test.js");
  writeFileSync(
    pending,
    'import {test} from "node:test"; test("pending", t=>{t.todo("later"); throw Error("broken")}); test("skipped", t=>t.skip())',
  );
  reject(["test"], ["Failed, skipped or TODO Node tests", "pending", "skipped"]);
  rmSync(pending);
  const skipped = join(project, "tooling/tests/ignored.spec.ts");
  writeFileSync(skipped, 'import {test} from "vitest"; test("deferred", ctx=>ctx.skip())');
  reject(["test"], ["Failed, skipped or TODO Vitest tests", "deferred"]);
  rmSync(skipped);
  const existing = join(root, "existing");
  mkdirSync(join(existing, "src"), { recursive: true });
  writeFileSync(join(existing, "src/existing.ts"), "export const answer = 42");
  for (let i = 0; i < 2; i++) {
    run(node, [skills, "--apply"], existing);
    run(node, [join(project, "node_modules/@arrakit/cli/index.js"), "init", "--apply"], existing);
  }
  run(node, [join(project, "node_modules/@arrakit/cli/index.js"), "audit"], existing);
  assert.equal(readFileSync(join(existing, "src/existing.ts"), "utf8"), "export const answer = 42");
  candidate(join(root, "starter-app"), version);
  console.log("Verified packed project and additive adoption");
} finally {
  rmSync(root, { recursive: true, force: true });
}
