import ts from "typescript";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export function validateAdapters(
  entries,
  read = (file) => readFileSync("apps/web/src/" + file, "utf8"),
) {
  const paths = new Set();
  for (const { file, apis, rule, owner, review, reason, expires } of entries) {
    assert.equal(rule, "arrakit/no-direct-use-effect");
    assert.ok(
      /^platform\/adapters\/(?:[\w-]+\/)*[\w-]+\.tsx?$/.test(file) && !paths.has(file),
      "Invalid adapter scope " + file,
    );
    paths.add(file);
    assert.ok(
      [owner, review, reason].every((value) => typeof value === "string" && value.trim()),
      "Missing exception metadata " + file,
    );
    if (expires !== undefined) {
      const date = new Date(expires + "T00:00:00Z");
      assert.ok(
        Number.isFinite(+date) && date.toISOString().slice(0, 10) === expires && Date.now() < +date,
        "Expired or invalid approval " + file,
      );
    }
    const root = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
    const options = { noLib: true, noResolve: true };
    const host = ts.createCompilerHost(options);
    host.getSourceFile = (path) => (path === file ? root : undefined);
    const checker = ts.createProgram([file], options, host).getTypeChecker();
    const symbol = (node) => checker.getSymbolAtLocation(node);
    const bindings = new Map(),
      react = new Set(),
      calls = new Set();
    for (const node of root.statements) {
      if (!ts.isImportDeclaration(node) || node.moduleSpecifier.text !== "react") continue;
      const clause = node.importClause;
      if (clause?.name) react.add(symbol(clause.name));
      const names = clause?.namedBindings;
      if (names && ts.isNamespaceImport(names)) react.add(symbol(names.name));
      else
        for (const spec of names?.elements ?? [])
          bindings.set(symbol(spec.name), spec.propertyName?.text ?? spec.name.text);
    }
    function visit(node) {
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        if (ts.isIdentifier(callee)) calls.add(bindings.get(symbol(callee)));
        if (
          (ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee)) &&
          ts.isIdentifier(callee.expression) &&
          react.has(symbol(callee.expression))
        )
          calls.add(callee.name?.text ?? callee.argumentExpression?.text);
      }
      ts.forEachChild(node, visit);
    }
    visit(root);
    assert.ok(
      Array.isArray(apis) &&
        apis.length &&
        new Set(apis).size === apis.length &&
        apis.every(
          (api) =>
            ["useEffect", "useLayoutEffect", "useInsertionEffect"].includes(api) && calls.has(api),
        ),
      "Unused or invalid exception " + file,
    );
  }
}
