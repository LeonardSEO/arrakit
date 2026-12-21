import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const directory = "research/sources/pstack/";
const read = (file) => readFileSync(file, "utf8");
const digest = (data) => createHash("sha256").update(data).digest("hex");
const lock = JSON.parse(read("skills-lock.json"));
const index = read(directory + "instructions.jsonl");
const principles = JSON.parse(read(directory + "principles.json"));
const review = JSON.parse(read(directory + "review.json"));

const layers = new Set([
  "architecture",
  "types",
  "compiler",
  "lint",
  "structure",
  "test",
  "runtime",
  "formal",
  "judgment",
]);
const extensions = new Set(lock.extensions.flatMap(({ skills }) => skills));
const files = Object.keys(lock.files)
  .filter((file) => !extensions.has(file.split("/")[2]))
  .sort();
const snapshot = files.map((file) => [file, digest(readFileSync(file))]);
const candidates = index
  .trimEnd()
  .split("\n")
  .map((line) => JSON.parse(line));
const original = new Set(principles.map(({ skill }) => ".agents/skills/" + skill + "/SKILL.md"));

function audit({ commit, treeSHA256, indexSHA256, requirements }) {
  assert.equal(commit, lock.commit, "Review the new pstack revision");
  assert.equal(treeSHA256, digest(JSON.stringify(snapshot)), "Review changed pstack sources");
  assert.equal(indexSHA256, digest(index), "Reconcile the candidate index");
  const covered = new Set(original);
  const ids = new Set();
  for (const { id, requirement, layer, sources, target } of requirements) {
    assert.ok(id && !ids.has(id) && requirement.trim(), "Missing or duplicate decision " + id);
    ids.add(id);
    assert.ok(layers.has(layer), "Unknown layer for " + id);
    assert.ok(["optional", "excluded", "skill"].includes(target) || existsSync(target), id);
    assert.ok(sources.length && new Set(sources).size === sources.length, id);
    for (const file of sources) {
      assert.ok(files.includes(file), "Unknown source " + file);
      covered.add(file);
    }
  }
  for (const [file, hash] of snapshot) {
    assert.equal(hash, lock.files[file].sha256, "Lock drift in " + file);
    if (!file.endsWith(".md")) continue;
    assert.ok(covered.has(file), "Outstanding pstack document " + file);
  }
  for (const row of candidates) {
    assert.ok(covered.has(row.path), "Unmapped candidate in " + row.path);
    assert.equal(row.reviewed, original.has(row.path), "Initial index changed in " + row.path);
  }
  return ids.size;
}

const decisions = audit(review);
if (process.argv.includes("--self-test")) {
  assert.throws(() => audit({ ...review, treeSHA256: "" }), /changed pstack sources/);
  assert.throws(() => audit({ ...review, indexSHA256: "" }), /candidate index/);
  assert.throws(() => audit({ ...review, requirements: [] }), /Outstanding pstack document/);
  assert.throws(
    () => audit({ ...review, requirements: [...review.requirements, review.requirements[0]] }),
    /duplicate decision/,
  );
}

const initial = candidates.filter((row) => row.reviewed).length;
if (process.argv.includes("--ledger")) {
  const rows = Object.groupBy(candidates, ({ path }) => path);
  for (const [path, lines] of Object.entries(rows)) {
    const ids = original.has(path)
      ? [path.split("/")[2]]
      : review.requirements.filter(({ sources }) => sources.includes(path)).map(({ id }) => id);
    console.log(
      JSON.stringify({
        path,
        sha256: lock.files[path].sha256,
        lines: lines.map((row) => row.line),
        decisions: ids,
      }),
    );
  }
} else
  console.log(
    "pstack document coverage:",
    files.filter((p) => p.endsWith(".md")).length,
    "documents,",
    initial,
    "+",
    candidates.length - initial,
    "candidate lines,",
    original.size,
    "principles,",
    decisions,
    "additional decisions.",
  );
