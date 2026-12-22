import { test } from "node:test";
import assert from "node:assert/strict";
import { Linter } from "eslint";
import preset from "@arrakit/eslint-config";
const linter = new Linter();
function check(code, path = "features/a/view.tsx", adapters = []) {
  const config = preset("apps/web/src", adapters).map((c) => ({
    ...c,
    languageOptions: { ...c.languageOptions, parserOptions: { projectService: false } },
    rules: Object.fromEntries(
      Object.entries(c.rules ?? {}).filter(([id]) => id.startsWith("arrakit/")),
    ),
  }));
  return linter.verify(code, config, { filename: "apps/web/src/" + path });
}
for (const [id, bad, good] of [
  [
    "no-direct-use-effect",
    [
      "import {useEffect as run} from 'react'",
      "import R from 'react'; R.useLayoutEffect(f)",
      "import * as R from 'react'; const {useEffect:e}=R",
      "export {useEffect as run} from 'react'",
    ],
    ["function useEffect(){}; useEffect()", "const other = {useEffect(){}};other.useEffect()"],
  ],
  [
    "no-ui-io",
    [
      "import {readJson as get} from '@arrakit/core'",
      "import * as kit from '@arrakit/core'",
      "export * from '@arrakit/core'",
      "import('@arrakit/core')",
      "fetch('/')",
      "window.setInterval(fn,100)",
      "document.body.remove()",
    ],
    [
      "import {resource} from '@arrakit/core'",
      "import {readJson} from './test-double'",
      "function fetch(){}; fetch()",
      "other.fetch()",
    ],
  ],
  [
    "no-product-comments",
    [
      "// note",
      "/* note */",
      "const el=<div>{/* explanation */}</div>",
      "// eslint-disable-next-line arrakit/no-product-comments",
    ],
    ["const s='// not a comment'", "// SPDX-License-Identifier: MIT"],
  ],
]) {
  test(id, () => {
    for (const s of bad)
      assert.ok(
        check(s).some((e) => e.ruleId === "arrakit/" + id && e.message.includes("docs/rules/")),
        s,
      );
    for (const s of good) assert.deepEqual(check(s), [], s);
  });
}
test("approved adapter only", () => {
  const file = "platform/adapters/resize.ts";
  const adapters = [{ file, apis: ["useEffect"], reason: "Resize observer lifecycle" }];
  const code = "import {useEffect as sync} from 'react'; sync(fn,[])";
  assert.deepEqual(check(code, file, adapters), []);
  assert.ok(check(code, file).length);
  assert.ok(check(code, "platform/adapters/other.ts", adapters).length);
  for (const bad of [
    "import {useLayoutEffect} from 'react'",
    "export {useEffect} from 'react'",
    "import {useEffect} from 'react';export {useEffect}",
    "import R from 'react'; export const sync=R.useEffect",
  ])
    assert.ok(check(bad, file, adapters).length, bad);
  for (const invalid of [
    "platform/adapters/*.ts",
    "platform/adapters/../a.ts",
    "features/a/view.tsx",
  ])
    assert.throws(() => preset("src", [{ ...adapters[0], file: invalid }]), /exact adapter/);
});

test("every component in a feature follows the UI rules, tests stay free", () => {
  assert.ok(check("fetch('/')", "features/a/editor.tsx").length);
  assert.deepEqual(check("fetch('/')", "features/a/service.ts"), []);
  assert.deepEqual(check("fetch('/')", "features/a/tests/view.test.tsx"), []);
  assert.ok(check("import {useInsertionEffect} from 'react'", "features/a/editor.tsx").length);
});
