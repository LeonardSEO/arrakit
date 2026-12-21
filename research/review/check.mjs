import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const read = name => readFileSync(new URL(name, import.meta.url), "utf8");
const sources = JSON.parse(read("repositories.json"));
const records = read("controls.jsonl").trim().split("\n").map(line => JSON.parse(line));
const decisions = new Set(["Already implemented", "Adopt", "Adapt", "Reimplement", "Optional", "Reject", "Requires further research"]);
const ids = new Set();
const clones = process.argv[2];
const cache = new Map();

function sourceLines(repo, path) {
  const name = repo + "/" + path;
  if (!cache.has(name)) {
    const blob = sources[repo].revision + ":" + path;
    const source = execFileSync("git", ["-C", join(clones, repo), "show", blob], {encoding: "utf8"});
    cache.set(name, source.replace(/\r?\n$/, "").split(/\r?\n/));
  }
  return cache.get(name);
}

for (const record of records) {
  const { repo, id, source, decision, rationale } = record;
  assert.match(sources[repo].revision, /^[0-9a-f]{40}$/);
  const key = repo + "/" + id;
  assert(!ids.has(key), key);
  ids.add(key);
  assert(decisions.has(decision) && rationale.trim().length > 0, key);
  const [path, range] = source.split(":");
  assert.match(range, /^\d+(-\d+)?$/);
  const [first, last = first] = range.split("-").map(Number);
  assert(first > 0 && last >= first, key);
  if (!clones) continue;
  const lines = sourceLines(repo, path);
  assert(lines.length >= last, key + " outside " + source);
  if (record.fixture) assert(sourceLines(repo, record.fixture).length > 0);
  if (record.fixtureMention) {
    assert(sourceLines(repo, record.fixtureMention).some(line => line.includes(id.slice(7))), key);
  }
  if (record.setting) assert(lines[first - 1].includes(id.split("config/")[1].split(/@\d+$/)[0]), key);
  if (record.step) assert(lines[first - 1].includes(record.step), key);
}

const glips = JSON.parse(read("../sources/alternatives/glips.json"));
for (const rule of glips) {
  assert(ids.has("enforced-architecture/" + rule.implementation + "/" + rule.id), rule.id);
}
if (clones) {
  const registrations = sourceLines("antidrift", "src/oxlint-plugin/index.js")
    .join("\n").split("const rawRules = {")[1].split("};")[0];
  const names = Array.from(registrations.matchAll(/"([\w-]+)":/g), match => match[1]);
  assert.deepEqual(records.filter(r => r.repo === "antidrift" && r.id.startsWith("plugin/")).map(r => r.id.slice(7)).sort(), names.sort());
}
console.log(JSON.stringify({ records: records.length, repositories: Object.keys(sources).length, pinnedFilesRead: cache.size }));
