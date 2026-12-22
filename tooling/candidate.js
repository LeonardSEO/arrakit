import { execFileSync } from "node:child_process";
import { readdirSync, realpathSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import assert from "node:assert/strict";

import { create } from "../packages/create-arrakit/index.js";

function install(project, version, smokeTest) {
  const cmd = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  const run = (...args) =>
    execFileSync(cmd, args, {
      cwd: project,
      env: smokeTest
        ? { ...process.env, npm_config_cache_dir: join(project, ".arrakit-tmp", "pnpm-cache") }
        : process.env,
      shell: process.platform === "win32",
      stdio: "inherit",
    });
  const overrides = [
    "architecture",
    "cli",
    "core",
    "eslint-plugin",
    "eslint-config",
    "typescript-config",
    "verify",
  ].map((name) => {
    const file = resolve("artifacts/packages", "arrakit-" + name + "-" + version + ".tgz");
    return (
      '  "@arrakit/' +
      name +
      '": ' +
      JSON.stringify("file:" + relative(realpathSync(project), file).replaceAll("\\", "/"))
    );
  });
  const workspace = join(project, "pnpm-workspace.yaml");
  const settings = readFileSync(workspace, "utf8");
  assert.match(settings, /^overrides:$/m);
  writeFileSync(
    workspace,
    settings.replace(/^overrides:$/m, () => "overrides:\n" + overrides.join("\n")),
  );
  if (smokeTest) {
    run("install", "--lockfile-only", "--no-frozen-lockfile");
    run("fetch", "--frozen-lockfile");
    run("install", "--offline", "--frozen-lockfile");
  } else {
    run("install", "--no-frozen-lockfile");
  }
  for (const name of ["architecture", "cli"])
    assert.deepEqual(
      readFileSync(join(project, "node_modules/@arrakit", name, "index.js")),
      readFileSync("packages/" + name + "/index.js"),
    );
  return run;
}

if (import.meta.main) {
  const [target, ...extra] = process.argv.slice(2);
  if (!target || target.startsWith("-") || extra.length)
    throw Error("Provide one unused app directory");
  const project = create(target);
  install(project, JSON.parse(readFileSync("package.json", "utf8")).version, false);
  console.log("Created a local preview linked to the archives in this checkout at", project);
}

export function candidate(project, version) {
  const cmd = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  const run = install(project, version, true);
  run("feature:create", "about");
  run("feature:create", "orders", "--data");
  const base = join(project, "apps/web/src/features");
  assert.deepEqual(readdirSync(join(base, "about")).sort(), [
    "entrypoint.ts",
    "verification.json",
    "view.tsx",
  ]);
  const guide = readFileSync(join(base, "orders/FLOW.md"), "utf8");
  assert.match(guide, /pnpm verify:feature orders/);
  run("check");
  run("build");
  run("verify");
  mkdirSync(join(project, "apps/web/src/misc"));
  writeFileSync(join(project, "apps/web/src/misc/orphan.ts"), "export {}");
  assert.throws(
    () =>
      execFileSync(cmd, ["architecture"], {
        cwd: project,
        shell: process.platform === "win32",
        stdio: "pipe",
      }),
    (error) => error.status === 1 && error.stderr.toString().includes("arrakit/placement"),
  );
  console.log("Verified local candidate packages, strict placement and both generators");
}
