#!/usr/bin/env node
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { payload } from "./payload.js";

export function install(root, apply = false) {
  const missing = [];
  for (const [name, data, mode] of payload()) {
    const file = join(root, name);
    for (let parent = dirname(file); parent !== root; parent = dirname(parent)) {
      if (parent === dirname(parent) || (existsSync(parent) && !lstatSync(parent).isDirectory()))
        throw Error("Unsafe parent " + parent);
    }
    if (!existsSync(file)) missing.push([file, Buffer.from(data, "base64"), mode]);
    else if (!lstatSync(file).isFile() || !readFileSync(file).equals(Buffer.from(data, "base64")))
      throw Error("Resolve conflicting file " + file);
  }
  if (apply)
    for (const [file, data, mode] of missing) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, data, { mode, flag: "wx" });
    }
  return missing.length;
}
if (import.meta.main)
  console.log(install(process.cwd(), process.argv[2] === "--apply"), "files in installation plan");
