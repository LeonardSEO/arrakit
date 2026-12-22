import { readFileSync, lstatSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
const root = realpathSync(resolve(import.meta.dirname, ".."));
const excluded = new Set([
  ".git",
  "node_modules",
  ".opentmp",
  ".arrakit-tmp",
  ".stryker-tmp",
  "artifacts",
  "research",
  "benchmarks",
  "audit",
  "examples",
  "fixtures",
  "packages",
  "starter",
  "reports",
  "coverage",
  "dist",
  ".vitest",
  ".npmrc",
  ".netrc",
  ".ds_store",
]);
export function assertDistributable(name) {
  const parts = name.toLowerCase().split("/");
  if (
    /(^|\/)tooling\/evals\//i.test(name) ||
    !/^[\w.@/-]+$/.test(name) ||
    parts.some(
      (part) =>
        !part || part === "." || part === ".." || excluded.has(part) || part.startsWith(".env"),
    ) ||
    /^(?:package\/)?(?:docs\/RELEASE\.md|tooling\/(?:pack|smoke|starter-lock|candidate|registry|maintainer|extract|pstack-review|agent-audit)\.js|\.github\/workflows\/(?:publish|acceptance)\.yml)$/i.test(
      name,
    ) ||
    /(^|\/)skills\/(new-feature|evidence-driven-testing)(\/|$)/i.test(name) ||
    /\.(?:pem|pfx|p12|tgz|log)$/i.test(name)
  )
    throw Error("Unsafe package path " + name);
}
const optionalSkills = ["design-taste-frontend"];
const required = (path) =>
  !optionalSkills.some((name) => path.startsWith(".agents/skills/" + name + "/"));
function starterLock(lock) {
  return {
    ...lock,
    extensions: lock.extensions.map((source) => ({
      ...source,
      skills: source.skills.filter((name) => !optionalSkills.includes(name)),
    })),
    skills: lock.skills.filter(required),
    files: Object.fromEntries(Object.entries(lock.files).filter(([path]) => required(path))),
  };
}
export function collect(skillsOnly) {
  const names = JSON.parse(readFileSync(join(root, "tooling/distribution.json"), "utf8"));
  const complete = JSON.parse(readFileSync(join(root, "skills-lock.json"), "utf8"));
  const lock = skillsOnly ? complete : starterLock(complete);
  const skills = Object.keys(lock.files);
  const files = skills.map((name) => {
    if (!name.startsWith(".agents/")) throw Error("Unexpected skill path " + name);
    return [name, name];
  });
  const selected = skillsOnly ? ["skills-lock.json"] : names;
  for (const entry of selected) {
    const [name, source] =
      typeof entry === "string" ? [entry, entry] : [entry.starter, "starter/" + entry.starter];
    files.push([name, source]);
  }
  const seen = new Set();
  return files.map(([name, source]) => {
    assertDistributable(name);
    if (seen.has(name)) throw Error("Duplicate starter entry " + name);
    seen.add(name);
    const file = join(root, source),
      stat = lstatSync(file);
    if (!stat.isFile() || realpathSync(file) !== file)
      throw Error("Expected a regular file " + source);
    const data =
      name === "skills-lock.json" && !skillsOnly
        ? Buffer.from(JSON.stringify(lock, null, 2) + "\n")
        : readFileSync(file);
    return [name, data.toString("base64"), stat.mode & 0o111 ? 0o755 : 0o644];
  });
}
