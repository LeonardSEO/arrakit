import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { approved, snapshot } from "./evaluate.js";

test("a local success cannot replace reviewed criteria, probe or tested bytes", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "review-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const copy = () => cpSync(join(import.meta.dirname, "planner"), dir, { recursive: true });
  copy();
  const { review } = approved(dir);
  for (const change of [
    { reviewer: review.author },
    { decision: "pending" },
    { contract: "" },
    { probe: "" },
  ]) {
    writeFileSync(join(dir, "review.json"), JSON.stringify({ ...review, ...change }));
    assert.throws(() => approved(dir));
  }
  copy();
  writeFileSync(join(dir, "probe.js"), "export const probe = ()=>[]");
  assert.throws(() => approved(dir), /Evaluator changed/);
  writeFileSync(join(dir, "index.html"), "one");
  const before = snapshot(dir);
  writeFileSync(join(dir, "index.html"), "two");
  assert.notEqual(before.digest, snapshot(dir).digest);
  assert.equal(before.files.get("/index.html").toString(), "one");
});
