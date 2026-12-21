import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { index } from "./extract.js";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const { principles, requirements, indexSHA256 } = read("tooling/policy/skill-coverage.json");
const reasons = read("tooling/policy/dispositions.json");
const hash = (text) => createHash("sha256").update(text).digest("hex");
function classify({ path, reviewed }) {
  if (reviewed) return "principle";
  if (path.includes("/scripts/test/")) return "fixture";
  if (path.includes("/automations/")) return "automation";
  if (path.includes("/feature-map-example/")) return "reference";
  if (
    path.startsWith(".agents/docs/") ||
    path === ".agents/README.md" ||
    path.includes("/poteto-help/")
  )
    return "guide";
  if (/\/statechart\/|formal-verification/.test(path)) return "formal";
  if (/\/(poteto-mode|automate-me|make-bot-ui|setup-pstack|ketchup[^/]*)\//.test(path))
    return "host";
  if (/\/(thermo-nuclear-code-quality-review|interrogate|arena|swarm)\//.test(path))
    return "review";
  return "procedure";
}
export function lineAudit(source = index) {
  assert.equal(hash(source), indexSHA256, "Original candidate index changed");
  const seen = new Set(),
    files = new Map();
  return source
    .trimEnd()
    .split("\n")
    .map((line) => {
      const candidate = JSON.parse(line);
      const { path, line: number, reviewed, principle } = candidate;
      const id = path + ":" + number;
      assert.ok(!seen.has(id), id);
      seen.add(id);
      if (!files.has(path)) files.set(path, readFileSync(path, "utf8").split(/\r?\n/));
      const text = files.get(path)[number - 1];
      assert.ok(text?.trim(), id);
      const disposition = classify(candidate);
      const decisions = reviewed
        ? principles
            .filter((p) => p.skill === principle)
            .map((p) => ({ id: p.skill, target: p.evidence, layer: candidate.candidate }))
        : requirements
            .filter((r) => r.sources.includes(path))
            .map(({ id, layer, target }) => ({ id, layer, target }));
      assert.ok(reasons[disposition] && decisions.length, id);
      return {
        id,
        lineSHA256: hash(text),
        disposition,
        reason: reasons[disposition],
        status: reviewed ? "line-reviewed" : "group-policy",
        decisions,
      };
    });
}
if (import.meta.main) {
  const rows = lineAudit();
  const original = process.argv[2];
  if (original)
    assert.equal(hash(readFileSync(original)), indexSHA256, "Private source inventory differs");
  for (const row of rows) console.log(JSON.stringify(row));
}
