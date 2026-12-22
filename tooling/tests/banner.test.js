import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";
import { banner } from "../../packages/create-arrakit/banner.js";

async function render(env, options = {}) {
  let text = "";
  await banner(
    {
      isTTY: true,
      columns: 80,
      rows: 24,
      hasColors: () => true,
      write: (chunk) => {
        text += chunk;
      },
      ...options,
    },
    env,
  );
  return text;
}

test("animated and motion-free banners finish on the same wordmark within 80 columns", async () => {
  const still = await render({ ARRAKIT_NO_MOTION: "1" });
  assert.match(still, /█/);
  assert.doesNotMatch(still, /\r/);
  const frames = (await render({})).split("\r\x1b[4A");
  assert.ok(frames.length > 1);
  assert.equal("\n" + frames.at(-1), still);
  for (const frame of frames)
    for (const line of stripVTControlCharacters(frame).split("\n")) assert.ok(line.length < 80);
});

test("non-interactive, small and colorless terminals get plain output", async () => {
  for (const env of [{ CI: "true" }, { TERM: "dumb" }, { NO_COLOR: "" }])
    assert.equal(await render(env), "Arrakit\n");
  for (const options of [{ isTTY: false }, { columns: 60 }, { rows: 8 }])
    assert.equal(await render({}, options), "Arrakit\n");
});

test("invoking the generator without a target prints help without creating a project", () => {
  const run = (...args) =>
    execFileSync(process.execPath, ["packages/create-arrakit/index.js", ...args], {
      encoding: "utf8",
    });
  const help = run();
  assert.equal(help, run("--help"));
  assert.match(help, /npx create-arrakit my-app/);
  assert.match(help, /--no-install/);
  assert.doesNotMatch(help, /\x1b/);
});

test("a missing pnpm stops the generator before it writes files", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "arrakit-create-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, [resolve("packages/create-arrakit/index.js"), "app"], {
    cwd: dir,
    env: { ...process.env, PATH: dir },
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Install pnpm first/);
  assert.ok(!existsSync(join(dir, "app")));
});

test("every command refuses a Node version without import.meta.main", () => {
  for (const entry of readdirSync("packages", { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = "packages/" + entry.name + "/";
    if (!JSON.parse(readFileSync(dir + "package.json", "utf8")).bin) continue;
    const old = readFileSync(dir + "index.js", "utf8")
      .match(/^if \(import\.meta\.main === undefined\)\n.*;$/m)?.[0]
      .replace("import.meta.main", "undefined");
    assert.ok(old, dir + " needs the Node version guard");
    assert.throws(() => Function(old)(), /needs Node\.js/);
  }
});
