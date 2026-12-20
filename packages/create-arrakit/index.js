#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { payload } from "./payload.js";

export function create(path) {
  if (!path || existsSync(path)) throw Error("Provide a new, unused project directory");
  const files = payload();
  const dest = resolve(path);
  mkdirSync(dest);
  for (const [name, data, mode] of files) {
    const file = join(dest, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(data, "base64"), { flag: "wx" });
    chmodSync(file, mode);
  }
  return dest;
}
if (import.meta.main) {
  const [target, option] = process.argv.slice(2);
  if (target?.startsWith("-") || (option && option !== "--no-install"))
    throw Error("Use create-arrakit project-name [--no-install]");
  const cwd = create(target);
  if (!option)
    execFileSync(
      process.platform === "win32" ? "pnpm.cmd" : "pnpm",
      ["install", "--frozen-lockfile"],
      { cwd, stdio: "inherit", shell: process.platform === "win32" },
    );
  console.log("Created " + cwd + ". Run pnpm check and pnpm dev there.");
}
