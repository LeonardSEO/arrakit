import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { adoption, delta, generate } from "@arrakit/cli";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "arrakit-adopt-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const put = (path, data) => {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, typeof data === "string" ? data : JSON.stringify(data));
  };
  const read = (path) => readFileSync(join(root, path), "utf8");
  const cli = (exit, ...args) => {
    const result = spawnSync(process.execPath, [resolve("packages/cli/index.js"), ...args], {
      cwd: root,
      encoding: "utf8",
    });
    assert.equal(result.status, exit, result.stderr + result.stdout);
    return JSON.parse(result.stdout);
  };
  return { root, read, put, cli };
}

test("Vite preview preserves flat config, resolves aliases and separates stale debt from regressions", (t) => {
  const { root, put, read, cli } = fixture(t);
  put("package.json", { dependencies: { react: "19" }, devDependencies: { vite: "8" } });
  put("tsconfig.json", { compilerOptions: { paths: { "@/*": ["./src/*"] } } });
  put("eslint.config.mjs", "throw Error('must never execute project configuration')");
  put("src/features/cart/internal.ts", "export const total = 1");
  put("src/features/sale/view.tsx", "import {total} from '@/features/cart/internal'");
  const files = ["package.json", "tsconfig.json", "eslint.config.mjs"];
  const before = files.map(read);
  const plan = cli(0, "init", "--dry-run");
  assert.ok(!existsSync(join(root, ".arrakit.json")));
  assert.equal(plan.compatibility.framework, "vite");
  assert.ok(plan.compatibility.configs.includes("eslint.config.mjs"));
  assert.equal(plan.existing[0].rule, "boundary");
  assert.match(plan.diff, /\+\+\+ b\/\.arrakit\.json/);
  assert.deepEqual(cli(0, "init", "--apply"), plan.profile);
  assert.equal(cli(0, "audit", "--json").existing.length, 1);
  put("src/features/sale/view.tsx", "export default function Sale(){return <h1>Sale</h1>}");
  put("src/shared/old.ts", "localStorage.clear()");
  const changed = cli(1, "audit", "--json");
  assert.equal(changed.new[0].rule, "single-writer");
  assert.deepEqual(changed.stale, plan.profile.baseline);
  assert.equal(changed.existing.length, 0);
  assert.deepEqual(delta(root), changed.new);
  put("src/shared/old.ts", "export const ok = true");
  assert.deepEqual(cli(1, "audit", "--json").stale, plan.profile.baseline);
  assert.deepEqual(cli(0, "audit"), []);
  assert.deepEqual(files.map(read), before);
});

test("Next workspace selection confines adoption and feature generation to the chosen package", (t) => {
  const { root, put, cli } = fixture(t);
  put("package.json", { workspaces: ["apps/*"] });
  put("apps/web/src/app.ts", "localStorage.clear()");
  put("apps/shop/package.json", { dependencies: { next: "16", react: "19" } });
  put("apps/shop/next.config.ts", "export default {}");
  put("apps/shop/src/app/page.tsx", "export default function Home(){return <h1>Shop</h1>}");
  const plan = cli(0, "init", "--dry-run", "--source", "apps/shop/src");
  assert.equal(plan.compatibility.framework, "next");
  assert.equal(plan.compatibility.monorepo, true);
  assert.deepEqual(plan.existing, []);
  assert.deepEqual(cli(0, "init", "--apply", "--source", "apps/shop/src"), plan.profile);
  generate(root, "tickets");
  assert.ok(existsSync(join(root, "apps/shop/src/features/tickets/view.tsx")));
  assert.ok(!existsSync(join(root, "apps/web/src/features")));
  assert.deepEqual(delta(root), []);
  assert.throws(() => adoption(root, true, "apps/web/src"), /source/);
});

test("rollback binds the reviewed profile bytes and leaves generated files and local edits intact", (t) => {
  const { root, read, put, cli } = fixture(t);
  put("src/view.tsx", "export default function View(){return null}");
  adoption(root, true);
  generate(root, "orders");
  const original = read(".arrakit.json");
  const preview = cli(0, "rollback");
  assert.ok(existsSync(join(root, ".arrakit.json")));
  put(".arrakit.json", original + "\n");
  assert.match(cli(2, "rollback", "--apply", preview.sha256).error, /changed/);
  assert.equal(read(".arrakit.json"), original + "\n");
  put(".arrakit.json", original);
  cli(0, "rollback", "--apply", preview.sha256);
  assert.ok(!existsSync(join(root, ".arrakit.json")));
  assert.ok(existsSync(join(root, "src/features/orders/entrypoint.ts")));
});

test("unsafe paths, malformed profiles and unexpected CLI flags do not authorize changes", (t) => {
  const { root, put, read, cli } = fixture(t);
  put("src/view.tsx", "");
  assert.match(cli(2, "init", "--apply", "--dry-run").error, /Use/);
  assert.ok(!existsSync(join(root, ".arrakit.json")));
  for (const bad of ["../src", "apps/../src", "/src", "packages/.git/src"])
    assert.throws(() => adoption(root, true, bad), /source/);
  put(".arrakit.json", { format: "arrakit/1", source: "src", baseline: "" });
  assert.throws(() => delta(root), /Preserve/);
  rmSync(join(root, ".arrakit.json"));
  put("backup", { format: "arrakit/1", source: "src", baseline: [] });
  const original = read("backup");
  symlinkSync(join(root, "backup"), join(root, ".arrakit.json"));
  assert.throws(() => adoption(root, true), /Preserve/);
  assert.throws(() => delta(root), /Preserve/);
  assert.equal(read("backup"), original);
  rmSync(join(root, ".arrakit.json"));
  symlinkSync(join(root, "src"), join(root, "apps"), "dir");
  assert.throws(() => adoption(root, true, "apps/site/src"), /source/);
});

test("creator rejects an existing project and provides safe chained instructions", (t) => {
  const { root, put, read } = fixture(t);
  put("my-app/package.json", "unrelated");
  const run = (...args) =>
    spawnSync(process.execPath, [resolve("packages/create-arrakit/index.js"), ...args], {
      cwd: root,
      encoding: "utf8",
    });
  const result = run("my-app");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /already exists/);
  assert.match(result.stderr, /unchanged/);
  assert.equal(read("my-app/package.json"), "unrelated");
  assert.match(run("--help").stdout, /my-app && cd my-app && pnpm dev/);
});

test("generator uses an existing source and refuses to guess across nonstandard workspaces", (t) => {
  const { root, put } = fixture(t);
  put("packages/accounts/src/index.ts", "export {}");
  put("packages/payments/src/index.ts", "export {}");
  assert.throws(() => generate(root, "tickets"), /--source/);
  generate(root, "tickets", "packages/accounts/src");
  assert.ok(existsSync(join(root, "packages/accounts/src/features/tickets/view.tsx")));
  put("src/main.tsx", "export {}");
  generate(root, "invoices");
  assert.ok(existsSync(join(root, "src/features/invoices/view.tsx")));
  assert.ok(!existsSync(join(root, "apps/web")));
});

test("legacy profiles still work without granting deletion rights", (t) => {
  const { root, put, cli } = fixture(t);
  put("src/main.tsx", "export {}");
  const original = { format: "arrakit/1", source: "src", baseline: [] };
  put(".arrakit.json", original);
  assert.deepEqual(adoption(root, true), original);
  assert.deepEqual(delta(root), []);
  assert.match(cli(2, "rollback").error, /legacy/);
  assert.ok(existsSync(join(root, ".arrakit.json")));
});

test("new layout findings are advisory until strict audit, existing controls still block", (t) => {
  const { root, put, cli } = fixture(t);
  put("src/misc/x.ts", "export {}");
  put("src/platform/x.ts", "export {}");
  put("src/shared/a.ts", "import '../platform/x'");
  assert.deepEqual(
    cli(0, "init", "--dry-run")
      .warnings.map((e) => e.rule)
      .sort(),
    ["import-matrix", "placement"],
  );
  cli(0, "init", "--apply");
  assert.equal(cli(0, "audit", "--json").warnings.length, 2);
  cli(1, "audit", "--strict", "--json");
  put("src/main.tsx", "export const title = 'app'");
  put("src/shared/old.ts", "import '../main'");
  assert.equal(cli(0, "audit", "--json").warnings.length, 3);
  const result = spawnSync(
    process.execPath,
    [resolve("packages/cli/index.js"), "feature", "orders", "--source", "src", "--data"],
    { cwd: root },
  );
  assert.equal(result.status, 0);
  assert.ok(existsSync(join(root, "src/features/orders/tests/repository.test.ts")));
  put("src/shared/b.ts", "localStorage.clear()");
  assert.equal(cli(1, "audit", "--json").new[0].rule, "single-writer");
});

test("legacy feature spelling cannot relax domain boundaries", (t) => {
  const { put, cli } = fixture(t);
  put("src/features/Sales/domain/model.ts", "export {}");
  put("src/features/Sales/ui.ts", "export {}");
  cli(0, "init", "--apply");
  put("src/features/Sales/domain/model.ts", "import 'react'; import '../ui'");
  const report = cli(1, "audit", "--json");
  assert.ok(report.warnings.some((item) => item.rule === "placement"));
  assert.deepEqual(report.new.map((item) => item.rule).sort(), ["boundary", "domain"]);
});
