import { existsSync, readFileSync, writeFileSync } from "node:fs";
const lock = JSON.parse(readFileSync("skills-lock.json", "utf8"));
const order = [
  "architecture",
  "types",
  "lint",
  "structure",
  "test",
  "runtime",
  "formal",
  "judgment",
];
const routes = [
  [/model.the.domain|separate.before.serializing|architect|single writer|ownership/i, 0],
  [/type.system|typescript|discriminated union|typecheck/i, 1],
  [/no.comments|lint|no.prose/i, 2],
  [/boundary.discipline|dependency graph|import boundary/i, 3],
  [/idempoten|test.behavior|\btdd\b|regression test/i, 4],
  [/show.me.your.work|verification|playwright|screenshot|prove.it.works/i, 5],
  [/formal|statechart|tla\+|lean4/i, 6],
];
const records = [];
const principles = JSON.parse(readFileSync("research/sources/pstack/principles.json", "utf8"));
const decisions = new Map();
for (const item of principles) {
  const path = ".agents/skills/" + item.skill + "/SKILL.md";
  if (item.sha256 !== lock.files[path]?.sha256 || !existsSync(item.evidence))
    throw Error("Review source or evidence change for " + path);
  decisions.set(path, item);
}
if (decisions.size !== 24) throw Error("Expected all 24 pinned principles");

const extensions = new Set(lock.extensions.flatMap((source) => source.skills));
for (const path of Object.keys(lock.files).filter((p) => p.endsWith(".md"))) {
  if (extensions.has(path.split("/")[2])) continue;
  const review = decisions.get(path);
  let position = 0;
  let fenced = false,
    front = false;
  const lines = readFileSync(path, "utf8").split("\n");
  lines.forEach((text, i) => {
    if (i === 0 && text === "---") {
      front = true;
      return;
    }
    if (front) {
      if (text === "---") front = false;
      return;
    }
    if (/^\s*(~~~|```)/.test(text)) {
      fenced = !fenced;
      return;
    }
    if (fenced || !text.trim() || /^\s*#/.test(text)) return;
    const hint = path.includes("formal-verification")
      ? "formal"
      : order[routes.find(([re]) => re.test(path + " " + text))?.[1] ?? 7];
    const decision = review?.bodyLines[position++];
    records.push(
      JSON.stringify({
        path,
        line: i + 1,
        candidate: decision ?? hint,
        reviewed: Boolean(decision),
        principle: review?.skill,
      }),
    );
  });
  if (review && position !== review.bodyLines.length)
    throw Error("Reconcile principle references in " + path);
}
const target = "research/sources/pstack/instructions.jsonl";
const contents = records.join("\n") + "\n";
if (process.argv.includes("--check")) {
  if (contents !== readFileSync(target, "utf8"))
    throw Error("Rebuild and review the source index with pnpm research:extract");
} else writeFileSync(target, contents);
console.log(records.length, "candidate lines. Resolve against skills-lock.json before review.");
