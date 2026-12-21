import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  cpSync,
  readdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { collect, assertDistributable } from "./distribution.js";
const out = resolve("artifacts/packages");
mkdirSync(out, { recursive: true });
const reports = resolve("artifacts/pack-reports");
mkdirSync(reports, { recursive: true });
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const mainReadme = readFileSync("README.md", "utf8");

const workspace = JSON.parse(readFileSync("package.json", "utf8"));
const packages = readdirSync("packages", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
for (const dir of ["arrakit", ...packages]) {
  const source = dir === "arrakit" ? "create-arrakit" : dir;
  const src = "packages/" + source;
  const stage = mkdtempSync(join(out, ".pack-"));
  try {
    const pkg = JSON.parse(
      readFileSync(src + "/package.json", "utf8").replaceAll("workspace:*", workspace.version),
    );
    assert.equal(pkg.version, workspace.version);
    assert.equal(pkg.private, false);
    if (dir === "arrakit") {
      pkg.name = workspace.name;
      pkg.bin = { arrakit: "./index.js" };
      pkg.description = workspace.description;
    }
    pkg.engines = workspace.engines;
    for (const name of readdirSync(src))
      if (/\.(?:js|json|d\.ts)$/.test(name) && name !== "package.json")
        cpSync(src + "/" + name, join(stage, name));
    writeFileSync(join(stage, "package.json"), JSON.stringify(pkg, null, 2));
    cpSync("LICENSE", join(stage, "LICENSE"));
    const intro = "# " + pkg.name + "\n\n" + pkg.description + "\n\n";
    writeFileSync(join(stage, "README.md"), intro + mainReadme);
    cpSync("docs/media", join(stage, "docs/media"), { recursive: true });
    if (["create-arrakit", "skills"].includes(source)) {
      cpSync("docs/licenses", join(stage, "docs/licenses"), { recursive: true });
      cpSync("THIRD_PARTY_NOTICES.md", join(stage, "THIRD_PARTY_NOTICES.md"));
      writeFileSync(join(stage, "files.gz"), gzipSync(JSON.stringify(collect(dir === "skills"))));
      writeFileSync(
        join(stage, "payload.js"),
        "import {readFileSync} from 'node:fs'\nimport {gunzipSync} from 'node:zlib'\nexport function payload(){return JSON.parse(gunzipSync(readFileSync(new URL('./files.gz',import.meta.url))))}\n",
      );
    }
    const pack = (...args) => {
      const [report] = JSON.parse(
        execFileSync(npm, ["pack", "--ignore-scripts", "--json", ...args], {
          cwd: stage,
          encoding: "utf8",
          shell: process.platform === "win32",
        }),
      );
      assert.equal(report.name, pkg.name);
      assert.equal(report.version, pkg.version);
      for (const file of report.files) assertDistributable(file.path);
      for (const file of [
        "README.md",
        "LICENSE",
        "package.json",
        "docs/media/arrakit.jpg",
        "docs/media/invoices.gif",
      ])
        assert.ok(
          report.files.some((entry) => entry.path === file),
          "Missing " + file,
        );
      return report;
    };
    const plan = pack("--dry-run");
    writeFileSync(join(reports, dir + ".json"), JSON.stringify(plan, null, 2) + "\n");
    const result = pack("--pack-destination", "..");
    assert.deepEqual(result.files, plan.files);
    console.log(result.filename, result.files.length, "files match dry run");
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
