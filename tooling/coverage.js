import ts from "typescript";
import { execFileSync } from "node:child_process";

const testFile = /\.(test|spec)\.[cm]?[jt]sx?$/;
import { protectedPath } from "./review.js";

function signature(expression) {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression))
    return signature(expression.expression) + "." + expression.name.text;
  if (
    ts.isElementAccessExpression(expression) &&
    ts.isStringLiteralLike(expression.argumentExpression)
  )
    return signature(expression.expression) + "." + expression.argumentExpression.text;
  if (ts.isCallExpression(expression)) return signature(expression.expression);
  return "";
}
export function cases(file, source) {
  if (file === "tooling/policy/rules/verification.json")
    return JSON.parse(source)
      .map((rule) => rule.id)
      .sort();
  if (file.endsWith("/verification.json")) {
    const map = JSON.parse(source);
    return [map, ...(map.scenarios ?? [])].flatMap((scenario) =>
      scenario.steps.map((step) =>
        JSON.stringify(scenario === map ? step : [scenario.id, ...step]),
      ),
    );
  }
  const root = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const names = new Set(["test", "it", "describe", "suite"]);
  const results = [];
  for (const node of root.statements) {
    if (
      ts.isImportDeclaration(node) &&
      ["vitest", "node:test", "@playwright/test"].includes(node.moduleSpecifier.text)
    ) {
      const imports = node.importClause?.namedBindings;
      if (imports && ts.isNamedImports(imports))
        for (const element of imports.elements)
          if (names.has(element.propertyName?.text ?? element.name.text))
            names.add(element.name.text);
    }
  }
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const [name, ...parts] = signature(node.expression).split(".");
      if (
        ["xit", "xtest", "xdescribe", "fit", "fdescribe"].includes(name) ||
        (names.has(name) &&
          parts.some((p) => ["skip", "only", "todo", "skipIf", "runIf", "fixme"].includes(p)))
      )
        throw Error(
          file +
            " restore disabled or focused test at line " +
            (1 + root.getLineAndCharacterOfPosition(node.getStart()).line),
        );
      if (
        names.has(name) &&
        (!parts.includes("each") || ts.isCallExpression(node.expression)) &&
        node.arguments.length
      ) {
        const title = node.arguments[0];
        const options = node.arguments[1];
        if (
          options &&
          ts.isObjectLiteralExpression(options) &&
          options.properties.some(
            (p) =>
              ["skip", "only", "todo"].includes(p.name?.text) &&
              p.initializer?.kind !== ts.SyntaxKind.FalseKeyword,
          )
        )
          throw Error(file + " remove skip, todo or only from test options");
        if (!["suite", "describe"].includes(name))
          results.push(ts.isStringLiteralLike(title) ? title.text : title.getText());
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(root);
  return results;
}
export function removedCases(file, before, after) {
  const available = cases(file, after);
  return cases(file, before).filter((title) => {
    const index = available.indexOf(title);
    if (index < 0) return true;
    if (file.endsWith("/verification.json")) available.splice(0, index + 1);
    else available.splice(index, 1);
    return false;
  });
}
const retirements = "tooling/policy/retired-cases.json";
function retiredCases(git, ancestor) {
  const [before, after] = [ancestor, "HEAD"].map((revision) =>
    git("ls-tree", "-z", revision, "--", retirements)
      ? JSON.parse(git("show", revision + ":" + retirements))
      : [],
  );
  const known = new Set(before.map((entry) => JSON.stringify(entry)));
  return new Set(
    after
      .filter((entry) => !known.has(JSON.stringify(entry)))
      .map((entry) => {
        if (![entry.case, entry.reason].every((v) => typeof v === "string" && v.trim()))
          throw Error("Give each entry in " + retirements + " a case and a reason");
        return entry.case;
      }),
  );
}
export function reviewDiff(base, root = process.cwd()) {
  if (!/^[a-f0-9]{40}$/.test(base)) throw Error("BASE_SHA must be a full Git commit ID");
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
  const ancestor = git("merge-base", base, "HEAD").trim();
  const paths = git("diff", "--no-renames", "--name-only", "-z", ancestor, "HEAD")
    .split("\0")
    .filter(Boolean);
  const lost = [];
  const registry = "tooling/policy/rules/verification.json";
  for (const file of paths) {
    if (!testFile.test(file) && !file.endsWith("/verification.json")) continue;
    const previous = git("ls-tree", "-z", ancestor, "--", file);
    if (!previous) continue;
    if (!git("ls-tree", "-z", "HEAD", "--", file)) {
      if (
        file === "research/rules/verification.json" &&
        git("ls-tree", "-z", "HEAD", "--", registry) &&
        git("rev-parse", ancestor + ":" + file) === git("rev-parse", "HEAD:" + registry)
      )
        continue;
      lost.push(file);
      continue;
    }
    for (const name of removedCases(
      file,
      git("show", ancestor + ":" + file),
      git("show", "HEAD:" + file),
    ))
      lost.push(file + " → " + name);
  }
  const retired = lost.length ? retiredCases(git, ancestor) : new Set();
  const missing = lost.filter((name) => !retired.has(name));
  if (missing.length)
    throw Error(
      "Restore removed tests or postconditions. For an intentional change add {case, reason} to " +
        retirements +
        " in this pull request.\n" +
        missing.join("\n"),
    );
  return paths.filter(protectedPath);
}
