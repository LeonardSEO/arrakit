import { test } from "node:test";
import assert from "node:assert/strict";
import { protectedPath, requireApproval } from "../review.js";
import { validateAdapters } from "../exceptions.js";
import { removedCases } from "../coverage.js";

test("the base reviewer list, author's identity, latest verdict and head all matter", () => {
  for (const path of [
    "acceptance/planner/probe.js",
    "tooling/review.js",
    "examples/planner/recovery.js",
    "examples/planner/contract-probe.js",
    "examples/planner/contracts.js",
    "examples/planner/src/features/invoices/tests/memory.ts",
    "examples/planner/tsconfig.json",
    "a/verification.json",
    "a/b.spec.ts",
    ".github/workflows/quality.yml",
    "arrakit.adapters.json",
    "a/baselines/x.png",
  ])
    assert.ok(protectedPath(path), path);
  assert.equal(protectedPath("apps/web/src/features/x/view.tsx"), false);
  const review = { user: { login: "owner", type: "User" }, state: "APPROVED", commit_id: "a" };
  const request = { head: "a", author: "dev", reviewers: ["owner"], reviews: [review] };
  requireApproval(request);
  requireApproval({ ...request, reviewers: [], isAdmin: (login) => login === "owner" });
  assert.throws(
    () => requireApproval({ ...request, reviewers: [], author: "Owner", isAdmin: () => true }),
    /approve/,
  );
  assert.throws(
    () => requireApproval({ ...request, reviewers: ["other"], isAdmin: () => true }),
    /approve/,
  );
  for (const override of [
    { author: "owner" },
    { author: "OWNER" },
    { reviewers: [] },
    { head: "b" },
    { reviews: [] },
    ...["DISMISSED", "CHANGES_REQUESTED"].map((state) => ({
      reviews: [review, { ...review, state }],
    })),
  ])
    assert.throws(() => requireApproval({ ...request, ...override }), /approve/);
});

test("reordering a persistence check before the action changes the contract", () => {
  const map = (steps) => JSON.stringify({ steps });
  const steps = [["click", "Save"], ["reload"], ["stored", "1"]];
  assert.ok(removedCases("a/verification.json", map(steps), map(steps.toReversed())).length);
  assert.deepEqual(
    removedCases("a/verification.json", map(steps), map([...steps, ["expect", "yes"]])),
    [],
  );
});

test("exact exceptions require a review and an actual adapter call", () => {
  const record = {
    rule: "arrakit/no-direct-use-effect",
    file: "platform/adapters/resize.ts",
    apis: ["useEffect"],
    reason: "resize",
    owner: "team",
    review: "PR-9",
  };
  const source = () => "import {useEffect as sync} from 'react';sync(fn,[])";
  validateAdapters([record], source);
  for (const override of [
    { file: "platform/adapters/*.ts" },
    { owner: " " },
    { review: "" },
    { expires: "2020-01-01" },
    { expires: "2099-02-31" },
    { apis: ["useLayoutEffect"] },
    { apis: ["useEffect", "useEffect"] },
  ])
    assert.throws(() => validateAdapters([{ ...record, ...override }], source));
  assert.throws(
    () => validateAdapters([record], () => "import {useEffect} from 'react'"),
    /Unused/,
  );
});

test("a shadowing parameter cannot keep a stale approval alive", () => {
  const record = {
    rule: "arrakit/no-direct-use-effect",
    file: "platform/adapters/resize.ts",
    apis: ["useEffect"],
    reason: "resize",
    owner: "team",
    review: "PR-9",
  };
  assert.throws(
    () =>
      validateAdapters(
        [record],
        () => "import * as R from 'react';function useOther(R){R.useEffect(fn,[])}",
      ),
    /Unused/,
  );
  validateAdapters(
    [record],
    () => "import * as R from 'react';function useReal(){R.useEffect(fn,[])}",
  );
});

test("solo mode covers only an administrator's own changes", () => {
  const request = {
    head: "a",
    author: "owner",
    reviewers: { mode: "solo" },
    reviews: [],
    isAdmin: (login) => login === "owner",
  };
  assert.equal(requireApproval(request), "solo");
  assert.throws(() => requireApproval({ ...request, author: "guest" }), /approve/);
  requireApproval({
    ...request,
    author: "guest",
    reviews: [{ user: { login: "owner", type: "User" }, state: "APPROVED", commit_id: "a" }],
  });
  assert.throws(() => requireApproval({ ...request, reviewers: { mode: "open" } }), /Missing/);
});
