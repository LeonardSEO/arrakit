import { ESLint } from "eslint";
import preset from "@arrakit/eslint-config";
import { audit } from "@arrakit/architecture";
import { createRequire } from "node:module";
import ts from "typescript";
import { join, relative } from "node:path";
import { performance } from "node:perf_hooks";

function baseline() {
  const load = createRequire(import.meta.resolve("@arrakit/eslint-config"));
  const js = load("@eslint/js"),
    typescript = load("typescript-eslint"),
    hooks = load("eslint-plugin-react-hooks");
  return [
    js.configs.recommended,
    ...typescript.configs.recommended,
    hooks.configs.flat.recommended,
  ].map((config) => ({ ...config, files: ["apps/web/src/**/*.{ts,tsx}"] }));
}

export async function inspect(root, arrakit) {
  const config = join(root, "apps/web/tsconfig.json");
  const project = ts.getParsedCommandLineOfConfigFile(
    config,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw Error(String(d.messageText));
      },
    },
  );
  if (project.errors.length) throw Error(JSON.stringify(project.errors.map((e) => e.messageText)));
  const start = performance.now();
  const program = ts.createProgram(project.fileNames, project.options);
  const findings = ts
    .getPreEmitDiagnostics(program)
    .map((d) => ({
      file: relative(root, d.file?.fileName ?? root),
      rule: "TS" + d.code,
      detail: ts.flattenDiagnosticMessageText(d.messageText, " "),
    }));
  const compiled = performance.now();
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: arrakit ? preset() : baseline(),
  });
  const results = await eslint.lintFiles(["apps/web/src"]);
  if (!results.length) throw Error("No files checked");
  for (const result of results)
    for (const m of result.messages) {
      if (!m.ruleId) throw Error(result.filePath + " " + m.message);
      findings.push({ file: relative(root, result.filePath), rule: m.ruleId, detail: m.message });
    }
  const linted = performance.now();
  if (arrakit)
    for (const e of audit(root))
      findings.push({ file: e.detail.split(" ")[0], rule: e.rule, detail: e.detail });
  const end = performance.now();
  return {
    findings,
    files: results.length,
    ms: {
      typescript: compiled - start,
      eslint: linted - compiled,
      architecture: arrakit ? end - linted : null,
      total: end - start,
    },
  };
}
if (import.meta.main)
  console.log(JSON.stringify(await inspect(process.argv[2], process.argv[3] === "true")));
