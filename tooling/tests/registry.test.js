import { Linter } from "eslint";
import preset from "@arrakit/eslint-config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { assertScenario } from "@arrakit/architecture";
import { requireApproval } from "../review.js";
import { validateAdapters } from "../exceptions.js";
import { cases, removedCases } from "../coverage.js";
import { readRegistry, validate, render } from "../registry.js";

const input = readRegistry();
test("registry rejects incomplete references and policy drift", () => {
  const valid = validate(input);
  assert.ok(render(valid).includes("react/no-direct-use-effect"));
  function reject(change, message) {
    const data = structuredClone(input);
    change(data, (id) => data.rules.find((r) => r.id === id));
    assert.throws(() => validate(data), message);
  }
  reject(({ rules }) => rules.push(rules[0]), /Duplicate id/);
  reject(({ rules }) => rules.push({ ...rules[0], id: "architecture/copy" }), /Duplicate/);
  reject(
    ({ rules }) => rules.push({ ...rules[0], id: "architecture/copy", severity: "warn" }),
    /Conflict/,
  );
  reject(({ rules }) => delete rules[0].failureMode, /failureMode/);
  reject(({ rules }) => (rules[0].source.url += "-missing"), /source/);
  reject(({ rules }) => (rules[0].implementation = "../AGENTS.md"), /implementation/);
  reject(({ rules }) => (rules[0].symbol = "removedSymbol"), /implementation/);
  reject(({ rules }) => (rules[0].testAnchor = "missing case"), /test/);
  reject((_, get) => (get("react/no-direct-use-effect").source.timestamp = "01:01"), /source/);
  reject((_, get) => (get("react/no-direct-use-effect").source.url += "typo"), /source/);
  reject(
    ({ effective }) => (effective.controls.find((c) => c.id === "tsc/strict").value = false),
    /tsc\/strict/,
  );
  reject(
    ({ effective }) =>
      delete effective.controls.find((c) => c.id === "eslint/arrakit/no-ui-io").profiles.view,
    /no-ui-io/,
  );
  reject(
    ({ effective }) =>
      (effective.controls.find(
        (c) => c.id === "eslint/no-empty",
      ).profiles.view.settings[0].allowEmptyCatch = true),
    /no-empty/,
  );
  reject(({ regressions }) => (regressions[0].control = "missing"), /regression/);
  reject(({ regressions }) => (regressions[0].good = regressions[0].bad), /regression/);
});

test("replay controlled regressions including an unreachable module", (t) => {
  const root = mkdtempSync(join(tmpdir(), "arrakit-dead-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "package.json"), '{"name":"example","private":true,"type":"module"}');
  writeFileSync(join(root, "subscribe.js"), "console.log('subscribed')");
  function run(entry) {
    writeFileSync(join(root, "index.js"), entry);
    const result = spawnSync(
      process.execPath,
      [
        resolve("node_modules/knip/bin/knip.js"),
        "--include",
        "files",
        "--reporter",
        "json",
        "--no-progress",
      ],
      { cwd: root, encoding: "utf8" },
    );
    assert.ok([0, 1].includes(result.status), result.stderr);
    return JSON.parse(result.stdout).issues.flatMap((issue) =>
      issue.files.map((file) => file.name),
    );
  }
  const response = { path: "/api/orders", body: {} };
  const map = (steps, responses) =>
    assertScenario({ id: "orders", title: "Orders", steps, responses }, true);

  function rejects(action, expected) {
    try {
      action();
      return false;
    } catch (error) {
      assert.match(error.message, expected);
      return true;
    }
  }
  const linter = new Linter();
  const plugin = preset().find((config) => config.plugins?.arrakit).plugins.arrakit;
  function blockedBy(id) {
    const name = "arrakit/" + id;
    const config = { plugins: { arrakit: plugin }, rules: { [name]: "error" } };
    return (source) => {
      const diagnostics = linter.verify(source, config);
      assert.ok(
        diagnostics.every((d) => d.ruleId === name),
        JSON.stringify(diagnostics),
      );
      return diagnostics.length > 0;
    };
  }
  const checks = {
    "react/no-ui-io": blockedBy("no-ui-io"),
    "react/no-direct-use-effect": blockedBy("no-direct-use-effect"),
    "verification/interactive-result": (steps) => rejects(() => map(steps), /observable result/),
    "verification/response-order": (steps) =>
      rejects(() => map(steps, [response, response]), /exactly once/),
    "testing/coverage": (source) => rejects(() => cases("orders.test.ts", source), /disabled/),
    "testing/dead-code": (source) => run(source).includes("subscribe.js"),
    "testing/control-review": (login) =>
      rejects(
        () =>
          requireApproval({
            head: "current",
            author: "developer",
            reviewers: ["developer", "reviewer"],
            reviews: [{ user: { login, type: "User" }, state: "APPROVED", commit_id: "current" }],
          }),
        /approve/,
      ),
    "testing/adapter-approval": (source) =>
      rejects(
        () =>
          validateAdapters(
            [
              {
                rule: "arrakit/no-direct-use-effect",
                file: "platform/adapters/resize.ts",
                apis: ["useEffect"],
                reason: "Resize observer lifecycle",
                owner: "team",
                review: "PR-9",
              },
            ],
            () => source,
          ),
        /Unused/,
      ),
    "testing/map-order": (steps) =>
      removedCases(
        "orders/verification.json",
        JSON.stringify({
          steps: [
            ["click", "Save"],
            ["stored", "1"],
          ],
        }),
        JSON.stringify({ steps }),
      ).length > 0,
  };
  for (const { id, control, bad, good } of input.regressions) {
    assert.ok(Object.hasOwn(checks, control), "Add regression replay for " + id);
    const start = performance.now();
    const detected = checks[control](bad);
    const falsePositive = checks[control](good);
    t.diagnostic(
      JSON.stringify({
        id,
        control,
        detected,
        falsePositive,
        elapsedMs: performance.now() - start,
      }),
    );
    assert.equal(detected, true, id + " missed the regression");
    assert.equal(falsePositive, false, id + " rejected the correction");
  }
});
