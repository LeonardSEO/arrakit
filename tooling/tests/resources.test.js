import test from "node:test";
import assert from "node:assert/strict";
import { ESLint } from "eslint";

test("product functions and files have separate line budgets", async () => {
  const eslint = new ESLint();
  const run = async (text) =>
    (await eslint.lintText(text, { filePath: "apps/web/src/app/main.tsx" }))[0].messages.map(
      (m) => m.ruleId,
    );
  const source = (n) => "function demo(){\n" + "  console.log(1);\n".repeat(n) + "}";
  assert.ok(!(await run(source(98))).includes("max-lines-per-function"));
  assert.ok((await run(source(99))).includes("max-lines-per-function"));
  assert.ok((await run("console.log(1);\n".repeat(351))).includes("max-lines"));
});

test("both direct clones and starter payloads leave reviewer choice to the owner", async () => {
  const { readFileSync } = await import("node:fs");
  for (const dir of [".github", "starter/.github"]) {
    assert.doesNotMatch(readFileSync(dir + "/CODEOWNERS", "utf8"), /^[^#\n].*@LeonardSEO/im);
    assert.doesNotMatch(readFileSync(dir + "/control-reviewers.json", "utf8"), /leonardseo/i);
  }
  assert.deepEqual(JSON.parse(readFileSync("starter/.github/control-reviewers.json", "utf8")), []);
});
