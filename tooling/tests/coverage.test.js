import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cases, removedCases, reviewDiff } from "../coverage.js";

test("deleting one test cannot be offset by adding another or retaining a namesake", () => {
  const old = 'it("saves",fn);test("loads",fn);test("loads",fn)';
  assert.deepEqual(
    removedCases("x.spec.ts", old, 'test("loads",fn);it("saves",fn);it("other",fn)'),
    ["loads"],
  );
  assert.deepEqual(
    removedCases("x.spec.ts", old, 'it("saves",other);it("loads",fn);it("loads",fn)'),
    [],
  );
});
test("real modifiers, aliases and options fail while example strings pass", () => {
  for (const bad of [
    'test["skip"]("a",fn)',
    'it.only("b",fn)',
    'test("c",{skip:true},fn)',
    'import {it as example} from "vitest";example.skip("d",fn)',
  ])
    assert.throws(() => cases("x.test.ts", bad), /skip|disabled/);
  assert.deepEqual(cases("x.test.ts", 'const sample="it.skip()"; test("works",{skip:false},fn)'), [
    "works",
  ]);
});
test("the verification registry tracks rule IDs while feature maps require steps", () => {
  const file = "tooling/policy/rules/verification.json";
  const rules = JSON.stringify([{ id: "verification/b" }, { id: "verification/a" }]);
  const edited = JSON.stringify([
    { id: "verification/a", title: "Updated" },
    { id: "verification/b" },
  ]);
  assert.deepEqual(removedCases(file, rules, edited), []);
  assert.deepEqual(removedCases(file, rules, "[]"), ["verification/a", "verification/b"]);
  assert.throws(() => cases("orders/verification.json", rules));
});
test("a remaining heading does not compensate for deleted persistence checks", () => {
  const map = (steps) => JSON.stringify({ steps: [["expect", "Orders"], ...steps] });
  assert.deepEqual(
    removedCases("orders/verification.json", map([["reload"], ["stored", "ok"]]), map([])),
    ['["reload"]', '["stored","ok"]'],
  );
});
test("compare Git revisions in an isolated repository, including changes inside a surviving file", (t) => {
  const root = mkdtempSync(join(tmpdir(), "arrakit-review-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
  );
  const git = (...args) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgSign=false",
        "-c",
        "core.hooksPath=disabled-hooks",
        ...args,
      ],
      { cwd: root, env, encoding: "utf8" },
    ).trim();
  const file = "invoice.test.ts";
  const revision = (source) => {
    writeFileSync(join(root, file), source);
    git("add", file);
    git("commit", "-qm", "fixture");
    return git("rev-parse", "HEAD");
  };
  git("init", "-q");
  const base = revision('it("save",fn);it("load",fn)');
  revision('it("save",fn);it("load",fn);it("edit",fn)');
  const previous = Object.entries(process.env).filter(([key]) =>
    /^GIT_(?:DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES)$/.test(
      key,
    ),
  );
  for (const [key] of previous) delete process.env[key];
  try {
    assert.deepEqual(reviewDiff(base, root), [file]);
    revision('it("save",fn);it("edit",fn)');
    assert.throws(() => reviewDiff(base, root), /invoice.test.ts → load/);
    const record = "tooling/policy/retired-cases.json";
    mkdirSync(join(root, "tooling/policy"), { recursive: true });
    const retire = (reason) => {
      writeFileSync(join(root, record), JSON.stringify([{ case: file + " → load", reason }]));
      git("add", record);
      return revision('it("save",fn);it("edit",fn);' + reason);
    };
    retire(" ");
    assert.throws(() => reviewDiff(base, root), /case and a reason/);
    retire("replaced");
    assert.deepEqual(reviewDiff(base, root), [file, record]);
    revision('it("save",fn);it("edit",fn);it("load",fn)');
    const restored = git("rev-parse", "HEAD");
    revision('it("save",fn);it("edit",fn)');
    assert.throws(() => reviewDiff(restored, root), /→ load/);
  } finally {
    Object.assign(process.env, Object.fromEntries(previous));
  }
});
