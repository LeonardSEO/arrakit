import { defineConfig, type Plugin } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import type { Logger } from "babel-plugin-react-compiler";
import ts from "typescript";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { randomUUID } from "node:crypto";

type Compilation = { line?: number; column?: number; name?: string | null };
export function compiledView(text: string, successes: Compilation[]) {
  const tree = ts.createSourceFile("view.tsx", text, ts.ScriptTarget.Latest, true);
  const declarations = new Map<string, ts.Node>();
  const wrappers = new Set<string>();
  const supported = ["memo", "forwardRef"];
  let entry: ts.Node | undefined;
  for (const statement of tree.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text === "react"
    ) {
      const imports = statement.importClause;
      const names = imports?.namedBindings;
      const namespace =
        imports?.name ?? (names && ts.isNamespaceImport(names) ? names.name : undefined);
      if (namespace) for (const fn of supported) wrappers.add(namespace.text + "." + fn);
      if (names && ts.isNamedImports(names))
        for (const item of names.elements)
          if (supported.includes((item.propertyName ?? item.name).text))
            wrappers.add(item.name.text);
    }
    if (ts.isFunctionDeclaration(statement)) {
      if (statement.name) declarations.set(statement.name.text, statement);
      if (statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword))
        entry = statement;
    }
    if (ts.isVariableStatement(statement)) {
      for (const { name, initializer } of statement.declarationList.declarations)
        if (ts.isIdentifier(name) && initializer) declarations.set(name.text, initializer);
    }
    if (ts.isExportAssignment(statement)) entry = statement.expression;
    if (
      ts.isExportDeclaration(statement) &&
      !statement.moduleSpecifier &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause)
    )
      for (const spec of statement.exportClause.elements)
        if (spec.name.text === "default") entry = spec.propertyName;
  }
  const seen = new Set<ts.Node>();
  while (entry && !seen.has(entry)) {
    seen.add(entry);
    if (ts.isIdentifier(entry)) entry = declarations.get(entry.text);
    else if (ts.isCallExpression(entry) && wrappers.has(entry.expression.getText()))
      entry = entry.arguments[0];
    else if (ts.isParenthesizedExpression(entry) || ts.isSatisfiesExpression(entry))
      entry = entry.expression;
    else if (
      ts.isFunctionDeclaration(entry) ||
      ts.isFunctionExpression(entry) ||
      ts.isArrowFunction(entry)
    ) {
      const start = ts.isFunctionDeclaration(entry)
        ? (entry.getChildren().find((c) => c.kind === ts.SyntaxKind.FunctionKeyword) ?? entry)
        : entry;
      const { line, character } = tree.getLineAndCharacterOfPosition(start.getStart());
      const name = entry.name?.text;
      return successes.some(
        (event) =>
          event.line === line + 1 && event.column === character && (!name || event.name === name),
      );
    } else return false;
  }
  return false;
}

export default defineConfig(({ command }) => {
  let root = "";
  const events: Array<Compilation & { file: string; kind: string; reason?: string }> = [];
  const source = (file: string) => relative(root, file).split(sep).join("/");
  const logger: Logger = {
    logEvent(filename, event) {
      if (!filename || !("fnLoc" in event)) return;
      const file = source(filename);
      if (!file.startsWith("src/")) return;
      const row = {
        file,
        kind: event.kind,
        line: event.fnLoc?.start.line ?? 1,
        column: event.fnLoc?.start.column ?? 0,
      };
      if (event.kind === "CompileSuccess") events.push({ ...row, name: event.fnName });
      if (event.kind === "CompileSkip")
        events.push({
          ...row,
          reason: "Remove the opt-out directive or review the adapter boundary.",
        });
      if (event.kind === "CompileError" || event.kind === "CompileDiagnostic")
        events.push({ ...row, reason: String(event.detail.reason) });
      if (event.kind === "PipelineError") events.push({ ...row, reason: String(event.data) });
    },
  };
  const coverage: Plugin = {
    name: "arrakit-compiler-coverage",
    apply: "build",
    configResolved(config) {
      root = config.root;
    },
    buildStart() {
      events.length = 0;
    },
    generateBundle() {
      const views = [...this.getModuleIds()]
        .map(source)
        .filter((file) => /^src\/features\/[^/]+\/view\.tsx$/.test(file));
      const compiled = events.filter((e) => e.kind === "CompileSuccess");
      const missing = views.filter(
        (file) =>
          !compiledView(
            readFileSync(join(root, file), "utf8"),
            compiled.filter((e) => e.file === file),
          ),
      );
      if (!compiled.some((e) => e.file === "src/app/main.tsx")) missing.push("src/app/main.tsx");
      const rejected = events.filter((e) =>
        ["CompileSkip", "CompileError", "CompileDiagnostic", "PipelineError"].includes(e.kind),
      );
      const directory = join(process.cwd(), "artifacts/compiler");
      mkdirSync(directory, { recursive: true });
      const report = join(directory, randomUUID() + ".json");
      writeFileSync(report, JSON.stringify({ views, events, missing }, null, 2));
      if (rejected.length || missing.length)
        this.error(
          "arrakit/compiler-coverage " +
            [
              ...rejected.map((e) => e.file + ":" + e.line + " " + e.reason),
              ...missing.map(
                (file) =>
                  file + " needs a compiled component. Export a named PascalCase view as default.",
              ),
            ].join("\n") +
            "\nSee " +
            report,
        );
      this.info(compiled.length + " compiled functions. Report " + report);
    },
  };
  return {
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset(command === "build" ? { logger } : {})] }),
      coverage,
    ],
  };
});
