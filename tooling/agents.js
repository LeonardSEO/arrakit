import { resolve, relative } from "node:path";
import { mkdirSync, lstatSync, readlinkSync, symlinkSync, existsSync } from "node:fs";
const root = resolve(".agents/skills");
for (const dir of [".claude", ".opencode"]) {
  mkdirSync(dir, { recursive: true });
  if (!lstatSync(dir).isDirectory()) throw Error("Preserve " + dir);
  const file = resolve(dir, "skills");
  if (!existsSync(file))
    symlinkSync(
      process.platform === "win32" ? root : relative(resolve(dir), root),
      file,
      process.platform === "win32" ? "junction" : "dir",
    );
  if (!lstatSync(file).isSymbolicLink() || resolve(dir, readlinkSync(file)) !== root)
    throw Error("Resolve existing " + file + " first");
}
console.log("Claude Code and OpenCode now reference the canonical skills.");
