#!/usr/bin/env node
import {
  mkdirSync,
  existsSync,
  writeFileSync,
  readFileSync,
  mkdtempSync,
  renameSync,
  rmSync,
  lstatSync,
  realpathSync,
} from "node:fs";
import { resolve, dirname, join } from "node:path";
import { featureId } from "@arrakit/core";
import { audit } from "@arrakit/architecture";

const json = (value) => JSON.stringify(value, null, 2) + "\n";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
function directory(root, rel) {
  for (const part of rel.split("/")) {
    root = join(root, part);
    if (!existsSync(root)) mkdirSync(root);
    if (!lstatSync(root).isDirectory()) throw Error("Use an ordinary directory at " + root);
  }
  return root;
}
export function generate(root, id) {
  if (typeof id !== "string" || !featureId.test(id))
    throw Error("Expected a lowercase slug such as order-lines");
  const base = directory(root, "apps/web/src/features"),
    dest = join(base, id);
  if (existsSync(dest)) throw Error("Feature already exists: " + id);
  const title = id
    .split("-")
    .map((x) => x[0].toUpperCase() + x.slice(1))
    .join(" ");
  const files = {
    "entrypoint.ts": "export default { title: '" + title + "' }\n",
    "view.tsx": "export default function View() {\n  return <h1>" + title + "</h1>\n}\n",
    "verification.json": json({
      id,
      title,
      path: "/" + id,
      data: [],
      exceptions: [],
      steps: [["expect", title]],
    }),
  };
  const stage = mkdtempSync(join(dirname(base), ".new-"));
  try {
    for (const [name, data] of Object.entries(files))
      writeFileSync(join(stage, name), data, { flag: "wx" });
    if (existsSync(dest)) throw Error("Concurrent creation: " + id);
    renameSync(stage, dest);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  return dest;
}
export function adoption(root, apply = false) {
  const file = resolve(root, ".arrakit.json");
  if (existsSync(file)) {
    if (!lstatSync(file).isFile() || read(file).format !== "arrakit/1")
      throw Error("Preserve the existing .arrakit.json and resolve its format first");
    return read(file);
  }
  const source = ["apps/web/src", "src"].find((path) => existsSync(resolve(root, path)));
  if (!source) throw Error("No supported source directory. Use src or apps/web/src.");
  const issues = audit(root, { source, features: false });
  const proposal = { format: "arrakit/1", source, baseline: issues.map((e) => e.id) };
  if (apply) writeFileSync(file, json(proposal), { flag: "wx" });
  return proposal;
}
export function delta(root) {
  const { source, baseline, format } = read(resolve(root, ".arrakit.json"));
  if (format !== "arrakit/1" || !["apps/web/src", "src"].includes(source))
    throw Error("Invalid audit profile");
  return audit(root, { source, features: false }).filter((e) => !baseline.includes(e.id));
}
if (import.meta.main) {
  const [action, arg] = process.argv.slice(2),
    root = realpathSync(".");
  if (action === "feature") console.log(generate(root, arg));
  else if (action === "init" && (!arg || arg === "--apply"))
    console.log(json(adoption(root, arg === "--apply")));
  else if (action === "audit") {
    const errors = delta(root);
    console.log(json(errors));
    if (errors.length) process.exitCode = 1;
  } else throw Error("Use feature <slug>, init [--apply] or audit");
}
