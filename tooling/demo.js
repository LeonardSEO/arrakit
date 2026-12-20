import { mkdirSync, mkdtempSync, cpSync, symlinkSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { verify } from "@arrakit/verify";
import { audit } from "@arrakit/architecture";
import assert from "node:assert/strict";
mkdirSync(".arrakit-tmp", { recursive: true });
const dir = mkdtempSync(resolve(".arrakit-tmp", "demo-"));
const root = join(dir, "apps/web");
try {
  for (const file of [
    "index.html",
    "vite.config.ts",
    "tsconfig.json",
    "src/app",
    "src/shared",
    "src/platform",
  ])
    cpSync("apps/web/" + file, join(root, file), { recursive: true });
  cpSync("packages/typescript-config/base.json", join(dir, "packages/typescript-config/base.json"));
  symlinkSync(resolve("apps/web/node_modules"), join(root, "node_modules"), "junction");
  for (const id of ["invoices", "settings", "dashboard"])
    cpSync("tooling/fixtures/" + id, join(root, "src/features", id), {
      recursive: true,
      errorOnExist: true,
      force: false,
    });
  assert.deepEqual(audit(process.cwd(), { source: join(root, "src") }), []);
  await verify({ root, evidence: !process.argv.includes("--no-evidence") });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
