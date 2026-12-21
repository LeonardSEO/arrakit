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
import { dataFiles } from "./data.js";
import { featureId } from "@arrakit/core";
import { adoption, auditReport, generationSource, preview, rollback } from "./adoption.js";
export { adoption, delta } from "./adoption.js";

const json = (value) => JSON.stringify(value, null, 2) + "\n";
function directory(root, rel) {
  for (const part of rel.split("/")) {
    root = join(root, part);
    if (!existsSync(root)) mkdirSync(root, { recursive: true });
    if (!lstatSync(root).isDirectory()) throw Error("Use an ordinary directory at " + root);
  }
  return root;
}
export function generate(root, id, source, { data = false } = {}) {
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
  if (data) Object.assign(files, dataFiles(id, title));
  const stage = mkdtempSync(join(dirname(base), ".new-"));
  try {
    for (const [name, data] of Object.entries(files)) {
      mkdirSync(dirname(join(stage, name)), { recursive: true });
      writeFileSync(join(stage, name), data, { flag: "wx" });
    }
    if (existsSync(dest)) throw Error("Concurrent creation: " + id);
    renameSync(stage, dest);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  return dest;
}

function main([action, ...args]) {
  const root = realpathSync(".");
  const data = action === "feature" && args.includes("--data");
  if (data) args.splice(args.indexOf("--data"), 1);
  const strict = action === "audit" && args.includes("--strict");
  if (strict) args.splice(args.indexOf("--strict"), 1);
  let source;
  if (["feature", "init"].includes(action) && args.at(-2) === "--source")
    source = args.splice(-2)[1];
  const [arg] = args;
  if (action === "feature" && args.length === 1)
    return console.log(generate(root, arg, source, { data }));
  if (
    action === "init" &&
    (args.length === 0 || (args.length === 1 && ["--apply", "--dry-run"].includes(arg)))
  )
    return console.log(
      json(arg === "--dry-run" ? preview(root, source) : adoption(root, arg === "--apply", source)),
    );
  if (action === "audit" && (args.length === 0 || (args.length === 1 && arg === "--json"))) {
    const report = auditReport(root);
    if (!arg)
      for (const warning of report.warnings)
        console.error("arrakit/" + warning.rule, warning.detail);
    if (strict && report.warnings.length) process.exitCode = 1;
    console.log(json(arg ? report : report.new));
    if (report.new.length || (arg && report.stale.length)) process.exitCode = 1;
    return;
  }
  if (action === "rollback" && (args.length === 0 || (args.length === 2 && arg === "--apply")))
    return console.log(json(rollback(root, args[1])));
  throw Error(
    "Use feature <slug> [--data] [--source src], init [--dry-run|--apply] [--source src], audit [--json] [--strict] or rollback [--apply <sha256>]",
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
