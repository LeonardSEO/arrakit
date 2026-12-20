import { test } from "node:test";
import assert from "node:assert/strict";
import { ESLint } from "eslint";
import ts from "typescript";
import { resolve, join } from "node:path";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import preset from "@arrakit/eslint-config";

test("production compiler, React and typed rules reject unsafe code", async (t) => {
  mkdirSync(".arrakit-tmp", { recursive: true });
  const root = mkdtempSync(resolve(".arrakit-tmp", "policy-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, "policy.tsx");
  const config = JSON.parse(readFileSync("packages/typescript-config/base.json", "utf8"));
  writeFileSync(join(root, "tsconfig.json"), JSON.stringify(config));
  writeFileSync(
    file,
    [
      "import {useState} from 'react'",
      "export function Bad(enabled:boolean){if(enabled)useState(1)}",
      "export function implicit(x){return x}",
      "export const unsafe:any = 1",
      "export function cast(x:unknown){return x as string}",
      "export const missing:{id?:string}={id:undefined}",
      "export function first(xs:string[]){return xs[0].length}",
      "export function exhaustive(x:'a'|'b'){switch(x){case 'a':break}}",
      "Promise.resolve(1)",
      "try { throw 1 } catch {}",
    ].join("\n"),
  );
  const options = ts.convertCompilerOptionsFromJson(config.compilerOptions, root).options;
  const program = ts.createProgram([file], options);
  const codes = program.getSemanticDiagnostics().map((d) => d.code);
  for (const required of [7006, 2375, 2532]) assert.ok(codes.includes(required), String(codes));
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: preset(".").map((c) => ({
      ...c,
      files: c.files.map((p) => p.replace(/^\.\//, "")),
    })),
  });
  const [result] = await eslint.lintFiles([file]);
  const rules = result.messages.map((m) => m.ruleId);
  for (const required of [
    "react-hooks/rules-of-hooks",
    "no-empty",
    ...[
      "no-explicit-any",
      "consistent-type-assertions",
      "no-floating-promises",
      "switch-exhaustiveness-check",
    ].map((r) => "@typescript-eslint/" + r),
  ])
    assert.ok(rules.includes(required), JSON.stringify(result.messages));
});
