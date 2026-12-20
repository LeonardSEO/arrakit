import { run } from "node:test";
import { spec } from "node:test/reporters";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pipeline } from "node:stream/promises";
import assert from "node:assert/strict";

const files = readdirSync("tooling/tests")
  .filter((name) => name.endsWith(".test.js"))
  .map((name) => join("tooling/tests", name));
assert.ok(files.length, "Missing Node test suite");
const stream = run({ files });
let passed = 0;
const rejected = [];
for (const kind of ["test:pass", "test:fail"])
  stream.on(kind, (event) => {
    if (event.skip !== undefined || event.todo !== undefined || kind === "test:fail")
      rejected.push(event.name);
    else passed++;
  });
await pipeline(stream, new spec(), process.stdout, { end: false });
assert.equal(rejected.length, 0, "Failed, skipped or TODO Node tests: " + rejected.join(", "));
assert.ok(passed, "No Node test executed");

const directory = mkdtempSync(join(tmpdir(), "arrakit-vitest-"));
try {
  const path = join(directory, "result.json");
  execFileSync(
    process.execPath,
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "--reporter=default",
      "--reporter=json",
      "--outputFile.json=" + path,
    ],
    { stdio: "inherit" },
  );
  const result = JSON.parse(readFileSync(path, "utf8"));
  const tests = result.testResults.flatMap((file) => file.assertionResults);
  assert.ok(tests.length && tests.length === result.numTotalTests, "Incomplete Vitest report");
  const invalid = tests.filter((test) => test.status !== "passed");
  assert.equal(
    invalid.length,
    0,
    "Failed, skipped or TODO Vitest tests: " + invalid.map((test) => test.fullName).join(", "),
  );
} finally {
  rmSync(directory, { recursive: true, force: true });
}
