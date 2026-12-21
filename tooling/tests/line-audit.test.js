import { test } from "node:test";
import assert from "node:assert/strict";
import { lineAudit } from "../line-audit.mjs";
import { index } from "../extract.js";
test("original inventory has distinct source anchors and preserves review granularity", () => {
  const rows = lineAudit();
  assert.equal(rows.length, 3307);
  assert.equal(rows.filter((row) => row.status === "line-reviewed").length, 106);
  assert.ok(rows.some((row) => row.disposition === "fixture" && row.status === "group-policy"));
  assert.ok(rows.some((row) => row.disposition === "automation" && row.status === "group-policy"));
  assert.throws(() => lineAudit(index.slice(1)), /index changed/);
});
