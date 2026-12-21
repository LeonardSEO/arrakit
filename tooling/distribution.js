import { readFileSync, lstatSync } from "node:fs";
import { join, resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
const excluded = new Set([
  ".git",
  "node_modules",
  ".opentmp",
  ".arrakit-tmp",
  ".stryker-tmp",
  "artifacts",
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
    !/^[\w.@/-]+$/.test(name) ||
    parts.some(
      (part) =>
        !part || part === "." || part === ".." || excluded.has(part) || part.startsWith(".env"),
    ) ||
    /(^|\/)skills\/(new-feature|evidence-driven-testing)(\/|$)/i.test(name) ||
    /\.(?:pem|pfx|p12|tgz|log)$/i.test(name)
  )
    throw Error("Unsafe package path " + name);
}
export function collect(skillsOnly) {
  const names = JSON.parse(readFileSync(join(root, "tooling/distribution.json"), "utf8"));
  const skills = Object.keys(
    JSON.parse(readFileSync(join(root, "skills-lock.json"), "utf8")).files,
  );
  return [...skills, ...(skillsOnly ? ["skills-lock.json"] : names)].map((name) => {
    assertDistributable(name);
    const file = join(root, name),
      stat = lstatSync(file);
    if (!stat.isFile()) throw Error("Expected a regular file " + name);
    const bytes =
      name === ".github/control-reviewers.json"
        ? Buffer.from("[]\n")
        : name === ".github/CODEOWNERS"
          ? Buffer.from(
              "# Set local owners and .github/control-reviewers.json before opening PRs.\n",
            )
          : readFileSync(file);
    return [name, bytes.toString("base64"), stat.mode & 0o111 ? 0o755 : 0o644];
  });
}
