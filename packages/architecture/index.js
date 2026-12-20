#!/usr/bin/env node
import ts from "typescript";
import { existsSync, readFileSync, readdirSync, realpathSync, lstatSync } from "node:fs";
import { resolve, dirname, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { featureId } from "@arrakit/core";

const read = (file) => readFileSync(file, "utf8");
const posix = (path) => path.split(sep).join("/");
const code = /\.[cm]?[jt]sx?$/;
const argumentsFor = {
  expect: ["string"],
  respond: ["number"],
  press: ["string", "string"],
  click: ["string"],
  count: ["string", "number"],
  checked: ["string", "boolean"],
  fill: ["string", "string"],
  stored: ["string"],
  reload: [],
  clear: [],
  corrupt: [],
  failWrite: [],
};
function validStep(step) {
  if (!Array.isArray(step) || !Object.hasOwn(argumentsFor, step[0])) return false;
  const args = argumentsFor[step[0]];
  return (
    step.length === args.length + 1 &&
    args.every(
      (t, i) => typeof step[i + 1] === t && (t !== "string" || step[i + 1].trim().length > 0),
    )
  );
}
function titleFor(file) {
  const tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  const statement = tree.statements.find(ts.isExportAssignment);
  const entry = statement?.expression;
  if (entry && ts.isObjectLiteralExpression(entry)) {
    const title = entry.properties.find((p) => p.name?.text === "title");
    if (title && ts.isPropertyAssignment(title) && ts.isStringLiteralLike(title.initializer))
      return title.initializer.text;
  }
  throw Error("Export a literal title with export default { title: 'Orders' } in " + file);
}

export function assertScenario(map, interactive) {
  const responses = map.responses ?? [];
  const deliveries = map.steps.filter(([op]) => op === "respond").map(([, number]) => number);
  if (
    !Array.isArray(responses) ||
    responses.some(
      (entry) =>
        !entry ||
        typeof entry.path !== "string" ||
        !/^\/api\/[a-zA-Z0-9_/-]+$/.test(entry.path) ||
        !("body" in entry),
    ) ||
    deliveries.length !== responses.length ||
    new Set(deliveries).size !== responses.length ||
    deliveries.some((n) => !Number.isInteger(n) || n < 1 || n > responses.length)
  )
    throw Error(map.id + " declare each /api/ response and deliver it exactly once");
  const action = map.steps.findLastIndex(([op]) => ["click", "fill", "press"].includes(op));
  if (interactive && action < 0)
    throw Error(
      map.id +
        " has interactive controls. Add a user action and an observable result in verification.json",
    );
  const lastChange = map.steps.findLastIndex(([op]) =>
    ["click", "fill", "press", "reload", "corrupt", "clear", "failWrite", "respond"].includes(op),
  );
  if (
    lastChange >= 0 &&
    !map.steps
      .slice(lastChange + 1)
      .some(
        ([op, value]) =>
          ["checked", "count", "stored"].includes(op) || (op === "expect" && value !== map.title),
      )
  )
    throw Error(
      map.id + " needs an observable result after the last action or reload, beyond its page title",
    );
}
export function maps(src) {
  const titles = new Set();
  const dir = resolve(src, "features");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map(({ name: id }) => {
      if (!featureId.test(id)) throw Error("Use a lowercase feature slug instead of " + id);
      for (const name of ["entrypoint.ts", "view.tsx", "verification.json"]) {
        if (!existsSync(resolve(dir, id, name)))
          throw Error("Add " + id + "/" + name + " before verification");
      }
      const map = JSON.parse(read(resolve(dir, id, "verification.json")));
      if (
        map.id !== id ||
        map.path !== "/" + id ||
        typeof map.title !== "string" ||
        !map.title.trim() ||
        !Array.isArray(map.steps) ||
        !map.steps.length ||
        !map.steps.every(validStep) ||
        !map.steps.some((s) => s[0] === "expect") ||
        !Array.isArray(map.exceptions) ||
        !Array.isArray(map.data)
      )
        throw Error(
          "Repair " + id + "/verification.json with its route, data and observable expectations",
        );
      if (titleFor(resolve(dir, id, "entrypoint.ts")) !== map.title)
        throw Error("Match the title in " + id + "/verification.json to entrypoint.ts");
      const key = map.title.trim().replace(/\s+/g, " ").toLowerCase();
      if (titles.has(key)) throw Error("Use unique navigation titles for " + id);
      titles.add(key);
      assertScenario(map, false);
      return map;
    });
}
export function audit(root = process.cwd(), { source = "apps/web/src", features = true } = {}) {
  root = realpathSync(root);
  const src = resolve(root, source),
    config = resolve(src, "../tsconfig.json");
  if (!existsSync(src)) throw Error("Missing source directory " + src);
  const options = { moduleResolution: ts.ModuleResolutionKind.Bundler, allowJs: true };
  if (existsSync(config)) {
    const input = ts.readConfigFile(config, ts.sys.readFile);
    if (input.error) throw Error("Invalid " + config);
    Object.assign(
      options,
      ts.parseJsonConfigFileContent(input.config, ts.sys, dirname(config)).options,
    );
  }
  const graph = new Map(),
    errors = [],
    ids = new Map();
  const loc = (file) => posix(relative(root, file));
  function issue(rule, detail, context = "") {
    const key = createHash("sha256")
      .update(JSON.stringify([rule, detail, context]))
      .digest("hex");
    const n = 1 + (ids.get(key) ?? 0);
    ids.set(key, n);
    errors.push({ rule, detail, id: key + "-" + n });
  }
  if (features)
    try {
      maps(src);
    } catch (e) {
      issue("feature-contract", e.message);
    }
  function scan(dir) {
    if (!existsSync(dir)) return;
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const path = resolve(dir, item.name);
      if (item.isSymbolicLink()) issue("boundary", "Remove symlink " + loc(path));
      else if (item.isDirectory() && !["node_modules", "dist", ".git"].includes(item.name))
        scan(path);
      else if (code.test(path)) parse(path);
    }
  }
  function parse(file) {
    if (graph.has(file)) return;
    const path = loc(file),
      edges = [];
    graph.set(file, edges);
    const tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
    const own = posix(relative(src, file)).match(/^features\/([^/]+)\/owner\.ts$/)?.[1];
    function dependency(spec, node) {
      if (!spec || !ts.isStringLiteralLike(spec)) {
        issue("boundary", path + " use a static import path", node.getText());
        return;
      }
      const name = spec.text;
      const resolved = ts.resolveModuleName(name, file, options, ts.sys).resolvedModule
        ?.resolvedFileName;
      if (!resolved && name.startsWith(".") && !/\.(css|svg|json|png)$/.test(name))
        issue("boundary", path + " fix unresolved import " + name);
      const target = resolved && realpathSync(resolved);
      const local = target && !loc(target).includes("node_modules/") && code.test(target);
      if (local && loc(target).startsWith("../")) {
        issue("boundary", path + " move " + name + " into the workspace");
        return;
      }
      edges.push({ target: local ? target : null, name });
      if (local) parse(target);
      if (
        file === resolve(src, "app/main.tsx") &&
        target &&
        posix(relative(src, target)).startsWith("features/")
      )
        issue(
          "feature-contract",
          path + " discover features via glob instead of manual registration",
        );
    }
    function visit(node) {
      if (
        ts.isImportDeclaration(node) &&
        path.endsWith("/entrypoint.ts") &&
        !node.importClause?.isTypeOnly
      )
        issue("feature-contract", path + " keep entrypoint metadata free of runtime imports");
      if (ts.isImportDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier))
        dependency(node.moduleSpecifier, node);
      if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          node.expression.getText() === "require")
      )
        dependency(node.arguments[0], node);
      if (ts.isImportTypeNode(node)) dependency(node.argument.literal, node);
      if (ts.isExternalModuleReference(node)) dependency(node.expression, node);
      if (
        ts.isCallExpression(node) &&
        node.expression.getText().startsWith("import.meta.glob") &&
        file !== resolve(src, "app/main.tsx")
      )
        issue("boundary", path + " keep discovery in the app root");
      if (
        (ts.isIdentifier(node) || ts.isStringLiteral(node)) &&
        ["localStorage", "sessionStorage", "indexedDB"].includes(node.text)
      ) {
        const storage =
          ts.isPropertyAccessExpression(node.parent) && node.parent.name === node
            ? node.parent
            : node;
        const member = storage.parent,
          call = member.parent;
        if (
          !own ||
          node.text !== "localStorage" ||
          !ts.isPropertyAccessExpression(member) ||
          !["getItem", "setItem"].includes(member.name.text) ||
          !ts.isCallExpression(call) ||
          !ts.isStringLiteral(call.arguments[0] ?? call) ||
          call.arguments[0].text !== own
        )
          issue(
            "single-writer",
            path + " use the owning feature command in owner.ts with its literal feature ID",
            node.parent.parent.getText(),
          );
      }
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
  scan(src);
  scan(resolve(root, "packages/core"));
  const classify = (file) => {
    const path = posix(relative(src, file)),
      [layer, id, ...rest] = path.split("/");
    return {
      layer: loc(file).startsWith("packages/core/") ? "core" : layer,
      id,
      part: rest.join("/"),
      domain: layer === "features" && rest[0] === "domain",
    };
  };
  for (const start of graph.keys()) {
    const from = classify(start),
      seen = new Set();
    function walk(file, chain) {
      if (seen.has(file)) return;
      seen.add(file);
      for (const { target, name } of graph.get(file)) {
        const route = [...chain, target ? loc(target) : name];
        if (from.domain && /^(react(?:-dom)?|@tanstack|vue|next)(\/|$)/.test(name))
          issue("domain", route.join(" -> ") + " extract a pure domain contract");
        if (!target) continue;
        const to = classify(target);
        if (target === start) {
          issue("cycle", route.join(" -> ") + " extract the common contract");
          continue;
        }
        const cross = to.layer === "features" && (from.layer !== "features" || from.id !== to.id);
        const allowed = cross && ["features", "app"].includes(from.layer) && to.part === "index.ts";
        if (
          (from.domain && to.layer === "features" && !to.domain) ||
          (from.layer === "core" && to.layer !== "core") ||
          (from.layer !== "app" && to.layer === "app") ||
          (cross && !allowed) ||
          (from.domain && ["platform", "app"].includes(to.layer))
        )
          issue(
            "boundary",
            route.join(" -> ") + " depend on a public index.ts or move composition into app",
          );
        else if (!allowed) walk(target, route);
      }
    }
    walk(start, [loc(start)]);
  }
  return errors;
}
if (import.meta.main) {
  const errors = audit();
  for (const e of errors) console.error("arrakit/" + e.rule, e.detail);
  if (errors.length) process.exitCode = 1;
}
