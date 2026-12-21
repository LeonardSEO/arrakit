import { test } from "node:test";
import assert from "node:assert/strict";
import { protectedPath, requireApproval } from "../review.js";

test("the base reviewer list, author's identity, latest verdict and head all matter", () => {
  for (const path of [
    "acceptance/planner/probe.js",
    "tooling/review.js",
    "examples/planner/recovery.js",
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
  for (const override of [
    { author: "owner" },
    { reviewers: [] },
    { head: "b" },
    { reviews: [] },
    ...["DISMISSED", "CHANGES_REQUESTED"].map((state) => ({
      reviews: [review, { ...review, state }],
    })),
  ])
    assert.throws(() => requireApproval({ ...request, ...override }), /approve/);
});
