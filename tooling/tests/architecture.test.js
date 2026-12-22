import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { generate, adoption, delta } from "@arrakit/cli";
import { assertScenario, audit, maps } from "@arrakit/architecture";

function project(t) {
  const root = mkdtempSync(join(tmpdir(), "arrakit-check-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function put(name, text) {
    const file = join(root, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return { root, put, src: "apps/web/src/" };
}
test("isolated generation, incomplete contracts and invalid paths", (t) => {
  const { root, put, src } = project(t);
  for (const name of ["../foo", "a/b", "a_b", "ABC", "-", ""])
    assert.throws(() => generate(root, name));
  generate(root, "order-lines");
  assert.deepEqual(audit(root), []);
  assert.throws(() => generate(root, "order-lines"), /exists/);
  put(src + "features/order-lines/verification.json", "{}");
  assert.throws(() => maps(join(root, src)), /Repair/);
  assert.equal(audit(root)[0].rule, "feature-contract");
});
test("public commands pass, reexports through other packages and aliases fail", (t) => {
  const { root, put, src } = project(t);
  generate(root, "a");
  generate(root, "b");
  put(src + "features/b/owner.ts", "export function save(){ localStorage.setItem('b','1') }");
  put(src + "features/b/index.ts", "export {save} from './owner'");
  put(src + "features/a/use.ts", "import {save} from '../b'; save()");
  assert.deepEqual(audit(root), []);
  put(
    "apps/web/tsconfig.json",
    JSON.stringify({
      compilerOptions: { paths: { "@bridge": ["../../packages/bridge/index.ts"] } },
    }),
  );
  put("packages/bridge/index.ts", "export * from '../../apps/web/src/features/b/owner'");
  put(src + "features/a/use.ts", "export * from '@bridge'");
  assert.ok(
    audit(root).some(
      (x) =>
        x.rule === "boundary" &&
        x.detail.includes("bridge/index.ts -> apps/web/src/features/b/owner.ts"),
    ),
  );
});
test("single writer, cycles, dynamic and domain dependencies", (t) => {
  const { root, put, src } = project(t);
  generate(root, "a");
  put(src + "features/a/owner.ts", "window.localStorage.setItem('b','x')");
  put(src + "features/a/view.tsx", "const s=window['localStorage']; import('./domain/model')");
  put(src + "features/a/domain/model.ts", "import 'react'; import '../view'");
  const errors = audit(root);
  assert.equal(errors.filter((e) => e.rule === "single-writer").length, 2);
  for (const rule of ["cycle", "domain"]) assert.ok(errors.some((e) => e.rule === rule));
});
test("existing repositories preserve configs and compare issue identities", (t) => {
  const { root, put } = project(t);
  put("src/shared/x.ts", "localStorage.setItem('a','1')");
  put("eslint.config.js", "existing");
  const before = adoption(root);
  assert.ok(!existsSync(join(root, ".arrakit.json")));
  assert.deepEqual(adoption(root, true), before);
  assert.deepEqual(adoption(root, true), before);
  assert.deepEqual(delta(root), []);
  put("src/shared/x.ts", "localStorage.setItem('b','2')");
  assert.equal(delta(root).length, 1);
  assert.equal(readFileSync(join(root, "eslint.config.js"), "utf8"), "existing");
  put(".arrakit.json", "{}");
  assert.throws(() => adoption(root, true), /Preserve/);
});
test("map titles agree with entrypoints and are unique at navigation", (t) => {
  const { root, put, src } = project(t);
  generate(root, "one");
  generate(root, "two");
  put(src + "features/two/entrypoint.ts", "export default {title:'One'}");
  assert.throws(() => maps(join(root, src)), /Match the title/);
  put(
    src + "features/two/verification.json",
    JSON.stringify({
      id: "two",
      path: "/two",
      title: "One",
      data: [],
      exceptions: [],
      steps: [["expect", "One"]],
    }),
  );
  assert.throws(() => maps(join(root, src)), /unique navigation/);
});
test("interactive maps need an action and a specific result after the last change", () => {
  const map = { id: "orders", title: "Orders", steps: [["expect", "Orders"]] };
  assert.doesNotThrow(() => assertScenario(map, false));
  assert.throws(() => assertScenario(map, true), /interactive/);
  map.steps.push(["click", "Save"], ["expect", "Orders"]);
  assert.throws(() => assertScenario(map, true), /observable result/);
  map.steps.push(["expect", "Saved"], ["reload"]);
  assert.throws(() => assertScenario(map, true), /observable result/);
  map.steps.push(["stored", "ok"]);
  assert.doesNotThrow(() => assertScenario(map, true));
});
test("controlled responses cannot be omitted, repeated, or sent off-origin", () => {
  const response = { path: "/api/data", body: { items: [1] } };
  const map = {
    id: "orders",
    title: "Orders",
    responses: [response, response],
    steps: [
      ["click", "Refresh"],
      ["respond", 2],
      ["respond", 1],
      ["expect", "Done"],
    ],
  };
  assert.doesNotThrow(() => assertScenario(map, true));
  for (const responses of [[response], [response, { path: "https://external.test", body: {} }]])
    assert.throws(() => assertScenario({ ...map, responses }, true), /exactly once/);
  assert.throws(
    () =>
      assertScenario(
        { ...map, steps: map.steps.map((s) => (s[0] === "respond" ? ["respond", 1] : s)) },
        true,
      ),
    /exactly once/,
  );
});

test("every source needs a layer even without imports and only allowed edges pass", (t) => {
  const { root, put, src } = project(t);
  generate(root, "orders", undefined, { data: true });
  put(src + "vite-env.d.ts", '/// <reference types="vite/client" />');
  put(src + "app/main.tsx", "import '../shared/format';import './theme.css'");
  put(src + "shared/format.ts", "export const format=String");
  put(src + "platform/storage.ts", "import '../shared/format'");
  assert.deepEqual(audit(root), []);
  put(src + "misc/unused.ts", "export {}");
  put(src + "shared/access.ts", "export * from '../platform/storage'");
  put(src + "features/orders/domain/model.ts", "import type {} from '../../../shared/access'");
  put(src + "features/orders/bad.ts", "import('./tests/repository.test')");
  const errors = audit(root);
  assert.ok(errors.some((e) => e.rule === "placement" && e.detail.includes("misc/unused.ts")));
  assert.ok(
    errors.some(
      (e) =>
        e.rule === "import-matrix" &&
        e.detail.includes("shared/access.ts -> apps/web/src/platform/storage.ts"),
    ),
  );
  assert.ok(
    errors.some(
      (e) => e.rule === "import-matrix" && e.detail.includes("move reusable logic out of tests"),
    ),
  );
  assert.ok(errors.some((e) => e.rule === "boundary" && e.detail.includes("domain/model.ts")));
});

test("data generation is optional and cannot overwrite a feature", (t) => {
  const { root, src } = project(t);
  generate(root, "about");
  assert.ok(!existsSync(join(root, src, "features/about/owner.ts")));
  const path = generate(root, "orders", undefined, { data: true });
  const source = readFileSync(join(path, "owner.ts"), "utf8");
  assert.throws(() => generate(root, "orders"), /exists/);
  assert.equal(readFileSync(join(path, "owner.ts"), "utf8"), source);
  assert.deepEqual(audit(root), []);
});

test("test directories are relative to the feature and aliases must resolve", (t) => {
  const { root, src, put } = project(t);
  generate(root, "tests");
  put(src + "features/tests/tests/memory.ts", "export const rows=[]");
  put(src + "features/tests/view.tsx", "import './tests/memory';import '@local/missing'");
  put(
    "apps/web/tsconfig.json",
    JSON.stringify({ compilerOptions: { paths: { "@local/*": ["./src/*"] } } }),
  );
  const issues = audit(root);
  assert.ok(issues.some((e) => e.detail.includes("move reusable logic out of tests")));
  assert.ok(issues.some((e) => e.detail.includes("resolve configured alias")));
});

test("data generators race without leaving half a feature", async (t) => {
  const { root, src } = project(t);
  const create = (id) =>
    promisify(execFile)(
      process.execPath,
      [resolve("packages/cli/index.js"), "feature", id, "--data"],
      { cwd: root },
    );
  const results = await Promise.allSettled([create("orders"), create("orders"), create("stock")]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 2);
  assert.deepEqual(audit(root), []);
  for (const id of ["orders", "stock"])
    assert.ok(existsSync(join(root, src, "features", id, "tests/repository.test.ts")));
});

test("generated clients require a platform adapter even through a barrel", (t) => {
  const { root, put, src } = project(t);
  generate(root, "orders");
  put(src + "platform/generated/sdk.ts", "export const rows = []");
  put(
    src + "platform/adapters/list.ts",
    "import { rows } from '../generated/sdk';export const list=()=>rows.slice()",
  );
  put(src + "features/orders/service.ts", "import { list } from '../../platform/adapters/list'");
  assert.deepEqual(audit(root), []);
  put(src + "platform/leak.ts", "export * from './generated/sdk'");
  put(src + "features/orders/service.ts", "import { rows } from '../../platform/leak'");
  assert.ok(
    audit(root).some(
      (x) =>
        x.rule === "import-matrix" &&
        x.detail.includes("platform/leak.ts -> apps/web/src/platform/generated/sdk.ts"),
    ),
  );
});

test("data adoption checks core before writing a partial feature", (t) => {
  const { root, put, src } = project(t);
  put("package.json", "{}");
  assert.throws(
    () => generate(root, "orders", undefined, { data: true }),
    /Install @arrakit\/core/,
  );
  assert.equal(existsSync(join(root, src, "features/orders")), false);
  generate(root, "about");
});

test("worker URLs, cookies and the Cache API respect ownership", (t) => {
  const { root, put, src } = project(t);
  generate(root, "a");
  generate(root, "b");
  put(src + "features/b/private.ts", "export const value = 1");
  put(src + "platform/adapters/session.ts", "export const read = () => document.cookie");
  put(
    src + "features/a/local.ts",
    "const caches = new Map(); caches.get('x'); new URL('./logo.png', import.meta.url); new URL('https://example.com/a.js', import.meta.url)",
  );
  assert.deepEqual(audit(root), []);
  put(
    src + "features/a/use.ts",
    "new Worker(new URL('../b/private.ts', import.meta.url)); document.cookie='b=1'; caches.open('b'); window.cookieStore.get('b')",
  );
  const rules = audit(root).map((e) => e.rule);
  assert.equal(rules.filter((rule) => rule === "single-writer").length, 3);
  assert.equal(rules.filter((rule) => rule === "boundary").length, 1);
});
test("selecting one feature ignores another feature's unfinished map", (t) => {
  const { root, put, src } = project(t);
  generate(root, "a");
  generate(root, "b");
  put(src + "features/b/verification.json", "{}");
  assert.deepEqual(
    maps(join(root, src), "a").map((map) => map.id),
    ["a"],
  );
  assert.deepEqual(maps(join(root, src), "missing"), []);
  assert.throws(() => maps(join(root, src)), /Repair/);
});
test("mocked API paths accept a query string on the same origin", () => {
  const map = (path) => ({
    id: "a",
    title: "A",
    steps: [
      ["respond", 1],
      ["expect", "B"],
    ],
    responses: [{ path, body: [] }],
  });
  assertScenario(map("/api/items?page=2&sort=name"), false);
  for (const path of ["/items?page=2", "//api/items", "/api/items#x", "/api/items?a?b c"])
    assert.throws(() => assertScenario(map(path), false), /declare/);
});
