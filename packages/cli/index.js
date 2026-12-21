#!/usr/bin/env node
import {
  mkdirSync,
  existsSync,
  writeFileSync,
  mkdtempSync,
  renameSync,
  rmSync,
  lstatSync,
  realpathSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { featureId } from "@arrakit/core";
import { adoption, auditReport, generationSource, preview, rollback } from "./adoption.js";
export { adoption, delta } from "./adoption.js";

const json = (value) => JSON.stringify(value, null, 2) + "\n";
function directory(root, rel) {
  for (const part of rel.split("/")) {
    root = join(root, part);
    if (!existsSync(root)) mkdirSync(root);
    if (!lstatSync(root).isDirectory()) throw Error("Use an ordinary directory at " + root);
  }
  return root;
}
export function generate(root, id, source) {
  if (typeof id !== "string" || !featureId.test(id))
    throw Error("Expected a lowercase slug such as order-lines");
  const base = directory(root, generationSource(root, source) + "/features"),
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

function main([action, ...args]) {
  const root = realpathSync(".");
  let source;
  if (["feature", "init"].includes(action) && args.at(-2) === "--source")
    source = args.splice(-2)[1];
  const [arg] = args;
  if (action === "feature" && args.length === 1) return console.log(generate(root, arg, source));
  if (
    action === "init" &&
    (args.length === 0 || (args.length === 1 && ["--apply", "--dry-run"].includes(arg)))
  )
    return console.log(
      json(arg === "--dry-run" ? preview(root, source) : adoption(root, arg === "--apply", source)),
    );
  if (action === "audit" && (args.length === 0 || (args.length === 1 && arg === "--json"))) {
    const report = auditReport(root);
    console.log(json(arg ? report : report.new));
    if (report.new.length || (arg && report.stale.length)) process.exitCode = 1;
    return;
  }
  if (action === "rollback" && (args.length === 0 || (args.length === 2 && arg === "--apply")))
    return console.log(json(rollback(root, args[1])));
  throw Error(
    "Use feature <slug> [--source src], init [--dry-run|--apply] [--source src], audit [--json] or rollback [--apply <sha256>]",
  );
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.log(json({ error: error.message }));
    console.error("Arrakit: " + error.message);
    process.exitCode = 2;
  }
}
