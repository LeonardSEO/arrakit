import { test } from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { resolve, dirname } from "node:path";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { Linter } from "eslint";
import preset from "@arrakit/eslint-config";
import * as architecture from "@arrakit/architecture";
import * as compiler from "../../apps/web/vite.config.ts";

function workspace(t) {
  const root = mkdtempSync(resolve(tmpdir(), "arrakit-policy-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function put(path, code) {
    const file = resolve(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, code);
  }
  const audit = (indexedDBOwners = []) =>
    architecture.audit(root, { source: "src", features: false, indexedDBOwners });
  return { root, put, audit };
}

test("cycles cannot hide behind allowed feature contracts", (t) => {
  const { put, audit } = workspace(t);
  put("src/features/a/index.ts", "export { load } from './owner'");
  put("src/features/a/owner.ts", "import {save} from '../b'; export const load=()=>save()");
  put("src/features/b/index.ts", "export const save=()=>1");
  assert.deepEqual(audit(), []);
  put("src/features/b/index.ts", "import {load} from '../a'; export const save=()=>load()");
  assert.ok(audit().some((e) => e.rule === "cycle" && e.detail.includes("features/b/index.ts")));
});

test("public barrels explicitly select names instead of exposing arbitrary future internals", (t) => {
  const { put, audit } = workspace(t);
  put("src/features/a/owner.ts", "export const save=()=>1");
  for (const reexport of ["*", "* as owners"]) {
    put("src/features/a/index.ts", "export " + reexport + " from './owner'");
    assert.ok(
      audit().some((e) => e.rule === "boundary"),
      reexport,
    );
  }
  put(
    "src/features/a/index.ts",
    "import * as internals from './owner'; export {internals as owners}",
  );
  assert.ok(audit().some((e) => e.rule === "boundary"));
  put("src/features/a/index.ts", "export { save } from './owner'");
  assert.deepEqual(audit(), []);
});

test("workspace package aliases, type imports and lazy imports respect ownership", (t) => {
  const { root, put, audit } = workspace(t);
  put("src/features/b/internal.ts", "export type Item = number");
  put("src/features/b/index.ts", "export type {Item} from './internal'");
  put(
    "tsconfig.json",
    JSON.stringify({ compilerOptions: { paths: { "@feature/*": ["./src/features/*"] } } }),
  );
  put("packages/domain/package.json", JSON.stringify({ name: "domain", types: "index.ts" }));
  put("packages/domain/index.ts", "export type Public = number");
  mkdirSync(resolve(root, "node_modules"));
  symlinkSync(resolve(root, "packages/domain"), resolve(root, "node_modules/domain"), "junction");
  put("src/features/a/main.ts", "import type {Public} from 'domain';import('@feature/b')");
  assert.deepEqual(audit(), []);
  put(
    "packages/domain/index.ts",
    "export type {Item as Public} from '../../src/features/b/internal'",
  );
  assert.ok(
    audit().some((e) => e.rule === "boundary" && e.detail.includes("packages/domain/index.ts")),
  );
  for (const violation of [
    "import type { Item } from '@feature/b/internal'",
    "type Item=import('@feature/b/internal').Item",
    "import('../b/internal?raw')",
    "import(name)",
  ]) {
    put("src/features/a/main.ts", violation);
    assert.ok(
      audit().some((e) => e.rule === "boundary" && e.detail.includes("features/a/main.ts")),
      violation,
    );
  }
});

test("only an approved IndexedDB owner may open the exact database", (t) => {
  const { put, audit } = workspace(t);
  const grant = {
    feature: "invoices",
    database: "planner",
    reason: "Atomic updates",
    owner: "planner",
    review: "approval.md",
  };
  const file = "src/features/invoices/owner.ts";
  const open = "indexedDB.open('planner', 1)";
  put(file, open);
  assert.deepEqual(audit([grant]), []);
  for (const list of [
    [],
    [grant, grant],
    [{ ...grant, review: "" }],
    [{ ...grant, feature: "*" }],
    [{ ...grant, database: "other" }],
    [{ ...grant, expires: "2000-01-01" }],
    [{ ...grant, expires: "2099-02-31" }],
    [{ ...grant, rule: "other" }],
  ]) {
    assert.ok(audit(list).some((e) => e.rule === "single-writer"));
  }
  for (const command of [
    "indexedDB.deleteDatabase('planner')",
    "const db=window.indexedDB",
    "indexedDB.open(name)",
    "window['indexedDB'].open('planner')",
    "",
  ]) {
    put(file, command);
    assert.ok(
      audit([grant]).some((e) => e.rule === "single-writer"),
      command,
    );
  }
  put(file, open);
  put("src/features/orders/owner.ts", "const title='indexedDB'");
  assert.deepEqual(audit([grant]), []);
  put("src/features/orders/owner.ts", "window[`indexedDB`].open('planner')");
  assert.ok(audit([grant]).some((e) => e.rule === "single-writer"));
  put("src/features/orders/owner.ts", open);
  assert.ok(audit([grant]).some((e) => e.rule === "single-writer" && e.detail.includes("orders")));
});

test("each named scenario validates its own controls, profiles, outcomes and HTTP schedule", () => {
  const valid = {
    id: "orders",
    path: "/welcome/orders",
    title: "Orders",
    data: [],
    exceptions: [],
    steps: [["expect", "Orders"]],
    scenarios: [
      {
        id: "retry",
        responses: [{ path: "/api/orders", method: "POST", status: 409, body: {} }],
        steps: [
          ["expect", "Orders"],
          ["profile", "main"],
          ["tab", "other"],
          ["click", "Save"],
          ["respond", 1],
          ["hidden", "Saved"],
          ["focused", "Name"],
          ["value", "Name", ""],
          ["enabled", "Retry", true],
          ["valid", "Name", false],
          ["url", "/welcome/orders"],
        ],
      },
    ],
  };
  assert.deepEqual(architecture.validateMap(valid), valid);
  const retry = valid.scenarios[0];
  const response = retry.responses[0];
  for (const scenarios of [
    [retry, retry],
    [{ ...retry, id: "default" }],
    [{ ...retry, id: "../escape" }],
    [{ ...retry, steps: [...retry.steps, ["click", "Retry"]] }],
    [{ ...retry, steps: [...retry.steps, ["profile", "../other"]] }],
    [{ ...retry, steps: [...retry.steps, ["hidden", false]] }],
    ...[{ status: 303 }, { status: 700 }, { abort: true }, { method: "TRACE" }].map((invalid) => [
      { ...retry, responses: [{ ...response, ...invalid }] },
    ]),
  ])
    assert.throws(() => architecture.validateMap({ ...valid, scenarios }));
  for (const path of ["//example.com", "/../escape", "/path?query"])
    assert.throws(() => architecture.validateMap({ ...valid, path }));
  const aborted = { ...retry, responses: [{ path: "/api/orders", body: null, abort: true }] };
  assert.doesNotThrow(() =>
    architecture.validateMap({ ...valid, path: "/", scenarios: [aborted] }),
  );
});

const linter = new Linter();
const config = preset("src").map((c) => ({
  ...c,
  languageOptions: { ...c.languageOptions, parserOptions: { projectService: false } },
  rules: Object.fromEntries(
    Object.entries(c.rules ?? {}).filter(([id]) => id.startsWith("arrakit/")),
  ),
}));
function lint(source) {
  return linter
    .verify(source, config, { filename: "src/features/a/view.tsx" })
    .map((x) => x.ruleId);
}
test("browser aliases and unmanaged subscriptions remain outside UI", () => {
  for (const code of [
    "const w=window; w.fetch('/')",
    "const {fetch:send}=globalThis",
    "window.addEventListener('focus',fn)",
    "requestAnimationFrame(render)",
    "const key='fetch';self[key]('/')",
    "window[`setTimeout`](fn,1)",
  ])
    assert.deepEqual(lint(code), ["arrakit/no-ui-io"], code);
  for (const code of [
    "client.addEventListener('focus',fn)",
    "function call(window){const w=window;w.fetch('/')}",
    "const key='fetch'; const obj={[key]:()=>0}",
    "const {fetch:send}=other",
    "let w=window; w={fetch(){}};w.fetch()",
  ])
    assert.deepEqual(lint(code), [], code);
});

test("React alias resolution respects scopes and controlled APIs", () => {
  for (const code of [
    "import * as R from 'react'; const k='useEffect'; R[k](fn)",
    "import React from 'react'; React[`useLayoutEffect`](fn)",
    "export {default as R} from 'react'",
    "import * as R from 'react'; export {R}",
    "import React from 'react'; export const alias=React",
    "const {useEffect}=await import('react'); useEffect(fn)",
    "import React from 'react'; (React satisfies typeof React).useEffect(fn)",
  ])
    assert.deepEqual(lint(code), ["arrakit/no-direct-use-effect"], code);
  for (const code of [
    "import React from 'react'; function f(React){React.useEffect(fn)}",
    "import {useState as state} from 'react'; export {state}",
    "import {type default as R} from 'react'; export type {R}",
    "const local = {useEffect(){}};const key='useEffect';local[key]()",
  ])
    assert.deepEqual(lint(code), [], code);
});

test("compiler coverage follows the exported view instead of a compiled sibling", () => {
  const text = "function Helper(){return <p/>}\nexport default function Orders(){return <Helper/>}";
  assert.equal(compiler.compiledView(text, [{ line: 1, column: 0, name: "Helper" }]), false);
  const wrapped = "function Orders(){return <p/>}\nexport default memo(Orders)";
  const event = [{ line: 2, column: 0, name: "Orders" }];
  assert.equal(
    compiler.compiledView("function memo(x){return ()=><p/>}\n" + wrapped, event),
    false,
  );
  assert.equal(compiler.compiledView("import {memo} from 'react'\n" + wrapped, event), true);
  assert.equal(
    compiler.compiledView(
      "const Orders=()=> <p/>; export default Orders satisfies (() => JSX.Element)",
      [{ line: 1, column: 13, name: null }],
    ),
    true,
  );
  assert.equal(compiler.compiledView(text, [{ line: 2, column: 15, name: "Orders" }]), true);
  assert.equal(
    compiler.compiledView("const Orders=()=> <p/>; export default Orders", [
      { line: 1, column: 13, name: null },
    ]),
    true,
  );
  assert.equal(
    compiler.compiledView("export default function(){return <p/>}", [
      { line: 1, column: 15, name: null },
    ]),
    true,
  );
});
