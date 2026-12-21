#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { banner, interactive } from "./banner.js";
import pkg from "./package.json" with { type: "json" };
import { payload } from "./payload.js";

export function create(path) {
  if (!path) throw Error("Provide a new, unused project directory");
  if (existsSync(path))
    throw Error(
      JSON.stringify(path) +
        " already exists. Its contents are unchanged. Choose an unused directory and only run cd and pnpm dev after successful creation.",
    );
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

async function main(args) {
  const [target, option] = args;
  const help = args.length === 0 || (args.length === 1 && ["--help", "-h"].includes(target));
  if (
    !help &&
    (target.startsWith("-") || args.length > 2 || (args.length === 2 && option !== "--no-install"))
  )
    throw Error("Use " + pkg.name + " project-name [--no-install]");
  const terminal = interactive(process.stdout, process.env);
  const prompt = terminal ? "  \x1b[33m$\x1b[0m " : "  $ ";
  await banner(process.stdout, process.env);
  if (help) {
    console.log("  A React starter for coding agents.\n");
    console.log(prompt + "npx " + pkg.name + " my-app && cd my-app && pnpm dev\n");
    console.log("  --no-install   Skip dependency installation.\n");
    return;
  }
  const cwd = create(target);
  if (!option) {
    if (terminal) console.log("  Installing dependencies with pnpm…");
    execFileSync(
      process.platform === "win32" ? "pnpm.cmd" : "pnpm",
      ["install", "--frozen-lockfile", ...(terminal ? ["--loglevel=warn"] : [])],
      { cwd, stdio: "inherit", shell: process.platform === "win32" },
    );
  }
  if (!terminal) {
    console.log("Created " + cwd + ". Run pnpm check and pnpm dev there.");
    return;
  }
  if (/^[\w./-]+$/.test(target)) {
    console.log("  Created " + target + "\n");
    console.log(prompt + "cd " + target);
  } else {
    console.log("  Open " + JSON.stringify(target) + " and run\n");
  }
  if (option) console.log(prompt + "pnpm install --frozen-lockfile");
  console.log(prompt + "pnpm dev\n");
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error("Arrakit: " + error.message);
    process.exitCode = 1;
  }
}
