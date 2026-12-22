#!/usr/bin/env node
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { parseArgs } from "node:util";
import { payload } from "./payload.js";

const skillName = (path) => /^\.agents\/skills\/([^/]+)\//.exec(path)?.[1];
const ids = (files) =>
  files
    .filter(([path]) => path.endsWith("/SKILL.md"))
    .map(([path]) => skillName(path))
    .filter(Boolean);

function select(files, names) {
  if (!names.length) return files;
  const byPath = new Map(files.map(([path, data]) => [path, data]));
  const selected = new Set([".agents/LICENSE"]);
  function include(path) {
    const id = skillName(path);
    const target = id ? ".agents/skills/" + id + "/" : path;
    if (target.endsWith("/")) {
      for (const file of byPath.keys()) if (file.startsWith(target)) selected.add(file);
    } else if (byPath.has(target)) selected.add(target);
    else throw Error("Missing skill reference " + target);
  }
  const available = new Set(ids(files));
  for (const name of names) {
    if (!available.has(name)) throw Error("Unknown skill " + name + ". Use --list.");
    include(".agents/skills/" + name + "/");
  }
  for (const file of selected) {
    if (!file.endsWith(".md")) continue;
    if (skillName(file) === "thermo-nuclear-code-quality-review")
      selected.add(".agents/LICENSE-cursor-team-kit");
    const markdown = Buffer.from(byPath.get(file), "base64")
      .toString("utf8")
      .replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, "");
    for (const [, url] of markdown.matchAll(/\]\(([^)#:\s]+)(?:#[^)]*)?\)/g)) {
      include(posix.join(posix.dirname(file), url));
    }
  }
  return files.filter(([path]) => selected.has(path));
}

function withAssetNotices(files) {
  if (!files.some(([path]) => skillName(path) === "design-taste-frontend")) return files;
  const base = new URL(
    existsSync(new URL("./files.gz", import.meta.url)) ? "./" : "../../",
    import.meta.url,
  );
  const notices = ["docs/licenses/lucide.txt", "docs/licenses/vscode-icons.txt"];
  return [
    ...files,
    ...notices.map((path) => [path, readFileSync(new URL(path, base)).toString("base64"), 0o644]),
  ];
}

function applyPlan(root, apply, files) {
  root = resolve(root);
  if (!lstatSync(root).isDirectory()) throw Error("Unsafe installation root " + root);
  const missing = [];
  for (const [name, data, mode] of withAssetNotices(files)) {
    const file = join(root, name);
    for (let parent = dirname(file); parent !== root; parent = dirname(parent)) {
      const current = lstatSync(parent, { throwIfNoEntry: false });
      if (parent === dirname(parent) || (current && !current.isDirectory()))
        throw Error("Unsafe parent " + parent);
    }
    const current = lstatSync(file, { throwIfNoEntry: false });
    if (!current) missing.push([file, Buffer.from(data, "base64"), mode]);
    else if (!current.isFile() || !readFileSync(file).equals(Buffer.from(data, "base64")))
      throw Error("Resolve conflicting file " + file);
  }
  if (apply)
    for (const [file, data, mode] of missing) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, data, { mode, flag: "wx" });
    }
  return missing.length;
}

export function install(root, apply = false, names = []) {
  return applyPlan(root, apply, select(payload(), names));
}

if (import.meta.main === undefined)
  throw Error("Arrakit needs Node.js 22.22+ or 24.2+. This is " + process.version);
if (import.meta.main) {
  try {
    const { values } = parseArgs({
      options: {
        apply: { type: "boolean" },
        list: { type: "boolean" },
        skill: { type: "string", multiple: true, default: [] },
      },
    });
    const files = select(payload(), values.skill);
    if (values.list) console.log(ids(files).join("\n"));
    else {
      if (values.skill.length) console.log("Selected including links", ids(files).join(", "));
      console.log(applyPlan(process.cwd(), values.apply, files), "files in installation plan");
    }
  } catch (error) {
    console.error("Arrakit skills:", error.message);
    process.exitCode = 1;
  }
}
