#!/usr/bin/env node
import ts from "typescript";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { resolve, dirname, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { featureId } from "@arrakit/core";

const read = (file) => readFileSync(file, "utf8");
const posix = (path) => path.split(sep).join("/");
const code = /\.[cm]?[jt]sx?$/;
const argumentsFor = {
  expect: ["string"],
  hidden: ["string"],
  enabled: ["string", "boolean"],
  focused: ["string"],
  valid: ["string", "boolean"],
  value: ["string", "string"],
  url: ["string"],
  tab: ["string"],
  profile: ["string"],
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
  if (!Array.isArray(step) || typeof step[0] !== "string" || !Object.hasOwn(argumentsFor, step[0]))
    return false;
  if (["tab", "profile"].includes(step[0]) && !slug(step[1])) return false;
  if (step[0] === "url" && !route.test(step[1])) return false;
  if (step[0] === "count" && (!Number.isInteger(step[2]) || step[2] < 0)) return false;
  const args = argumentsFor[step[0]];
  return (
    step.length === args.length + 1 &&
    args.every(
      (t, i) =>
        typeof step[i + 1] === t &&
        (t !== "string" ||
          (i === 1 && ["fill", "value"].includes(step[0])) ||
          step[i + 1].trim().length > 0),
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

const route = /^\/(?:[\w-]+\/)*[\w-]*$/;
const slug = (id) => typeof id === "string" && featureId.test(id);
function responseOK(entry) {
  return (
    entry &&
    typeof entry.path === "string" &&
    /^\/api\/[a-zA-Z0-9_/-]+(?:\?[\w.~%&=+:,-]+)?$/.test(entry.path) &&
    Object.hasOwn(entry, "body") &&
    (entry.method === undefined ||
      ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(entry.method)) &&
    (entry.abort === undefined || typeof entry.abort === "boolean") &&
    (entry.status === undefined ||
      (!entry.abort &&
        Number.isInteger(entry.status) &&
        entry.status >= 200 &&
        entry.status < 600 &&
        (entry.status < 300 || entry.status >= 400)))
  );
}

export function validateMap(map) {
  const invalid = () =>
    Error(
      "Repair " + map?.id + "/verification.json with its route, data and observable expectations",
    );
  if (
    !slug(map?.id) ||
    typeof map.path !== "string" ||
    !route.test(map.path) ||
    typeof map.title !== "string" ||
    !map.title.trim() ||
    !Array.isArray(map.exceptions) ||
    !Array.isArray(map.data) ||
    (map.scenarios !== undefined && !Array.isArray(map.scenarios))
  )
    throw invalid();
  const ids = new Set(["default"]);
  for (const scenario of [map, ...(map.scenarios ?? [])]) {
    if (scenario !== map) {
      if (!slug(scenario?.id) || ids.has(scenario.id))
        throw Error(map.id + " give each scenario a unique lowercase slug other than default");
      ids.add(scenario.id);
    }
    const { steps, responses } = scenario;
    if (
      !Array.isArray(steps) ||
      !steps.length ||
      !steps.every(validStep) ||
      !steps.some(([op]) => op === "expect" || (scenario !== map && observations.includes(op)))
    )
      throw invalid();
    assertScenario(
      {
        id: scenario === map ? map.id : map.id + "/" + scenario.id,
        title: map.title,
        steps,
        responses,
      },
      false,
    );
  }
  return map;
}
export const observations = [
  "checked",
  "count",
  "stored",
  "enabled",
  "valid",
  "value",
  "focused",
  "hidden",
  "url",
];

export function assertScenario(map, interactive) {
  const responses = map.responses ?? [];
  const deliveries = map.steps.filter(([op]) => op === "respond").map(([, number]) => number);
  if (
    !Array.isArray(responses) ||
    !responses.every(responseOK) ||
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
    [
      "click",
      "fill",
      "press",
      "reload",
      "corrupt",
      "clear",
      "failWrite",
      "respond",
      "tab",
      "profile",
    ].includes(op),
  );
  if (
    lastChange >= 0 &&
    !map.steps
      .slice(lastChange + 1)
      .some(([op, value]) => observations.includes(op) || (op === "expect" && value !== map.title))
  )
    throw Error(
      map.id + " needs an observable result after the last action or reload, beyond its page title",
    );
}
export function maps(src, only) {
  const titles = new Set();
  const dir = resolve(src, "features");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && (only === undefined || e.name === only))
    .map(({ name: id }) => {
      if (!featureId.test(id)) throw Error("Use a lowercase feature slug instead of " + id);
      for (const name of ["entrypoint.ts", "view.tsx", "verification.json"]) {
        if (!existsSync(resolve(dir, id, name)))
          throw Error("Add " + id + "/" + name + " before verification");
      }
      const map = JSON.parse(read(resolve(dir, id, "verification.json")));
      validateMap(map);
      if (map.id !== id || map.path !== "/" + id)
        throw Error(
          "Repair " + id + "/verification.json with its route, data and observable expectations",
        );
      if (titleFor(resolve(dir, id, "entrypoint.ts")) !== map.title)
        throw Error("Match the title in " + id + "/verification.json to entrypoint.ts");
      const key = map.title.trim().replace(/\s+/g, " ").toLowerCase();
      if (titles.has(key)) throw Error("Use unique navigation titles for " + id);
      titles.add(key);
      return map;
    });
}
const imports = {
  app: ["app", "features", "platform", "shared", "core"],
  features: ["features", "platform", "shared", "core"],
  domain: ["domain", "shared", "core"],
  platform: ["platform", "shared", "core"],
  shared: ["shared", "core"],
  core: ["core"],
};

export function audit(
  root = process.cwd(),
  { source = "apps/web/src", features = true, indexedDBOwners = [] } = {},
) {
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
  const owners = new Map(),
    used = new Set();
  for (const grant of indexedDBOwners) {
    const expiry = Date.parse(grant?.expires + "T00:00:00Z");
    if (
      !slug(grant?.feature) ||
      !slug(grant.database) ||
      owners.has(grant.database) ||
      (grant.rule !== undefined && grant.rule !== "single-writer") ||
      ![grant.owner, grant.reason, grant.review].every(
        (value) => typeof value === "string" && value.trim(),
      ) ||
      (grant.expires !== undefined &&
        !(expiry > Date.now() && new Date(expiry).toISOString().slice(0, 10) === grant.expires))
    ) {
      issue(
        "single-writer",
        "Assign each IndexedDB database to one exact feature with an owner, reason and current review",
      );
      continue;
    }
    owners.set(grant.database, grant.feature);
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
    const location = posix(relative(src, file));
    const publicIndex = /^features\/[^/]+\/index\.ts$/.test(location);
    const namespaces = new Set();
    if (publicIndex)
      for (const statement of tree.statements) {
        const imports = ts.isImportDeclaration(statement) && statement.importClause?.namedBindings;
        if (imports && ts.isNamespaceImport(imports)) namespaces.add(imports.name.text);
      }
    const indexedNames = new Set();
    function indexKeys(node) {
      if (ts.isElementAccessExpression(node) && ts.isIdentifier(node.argumentExpression))
        indexedNames.add(node.argumentExpression.text);
      ts.forEachChild(node, indexKeys);
    }
    if (/indexedDB|localStorage|sessionStorage/.test(tree.text)) indexKeys(tree);
    function storageAccess(node) {
      if (!ts.isStringLiteralLike(node) && !ts.isIdentifier(node)) return false;
      if (!["localStorage", "sessionStorage", "indexedDB"].includes(node.text)) return false;
      if (ts.isIdentifier(node)) return true;
      const parent = node.parent;
      return (
        ts.isElementAccessExpression(parent) ||
        ts.isComputedPropertyName(parent) ||
        ts.isBindingElement(parent) ||
        (ts.isVariableDeclaration(parent) && indexedNames.has(parent.name.text))
      );
    }
    const own = location.match(/^features\/([^/]+)\/owner\.ts$/)?.[1];
    const declared = new Set();
    function collectBindings(node) {
      if (
        (ts.isVariableDeclaration(node) ||
          ts.isParameter(node) ||
          ts.isBindingElement(node) ||
          ts.isImportSpecifier(node) ||
          ts.isImportClause(node) ||
          ts.isNamespaceImport(node) ||
          ts.isFunctionDeclaration(node)) &&
        node.name &&
        ts.isIdentifier(node.name)
      )
        declared.add(node.name.text);
      ts.forEachChild(node, collectBindings);
    }
    if (/cookieStore|caches/.test(tree.text)) collectBindings(tree);
    function sharedBrowserStore(node) {
      if (!ts.isPropertyAccessExpression(node)) return false;
      const owner = node.expression.getText();
      const { text: name } = node.name;
      if (name === "cookie") return /^(?:(?:window|globalThis|self)\.)?document$/.test(owner);
      if (["window", "globalThis", "self"].includes(owner))
        return ["cookieStore", "caches"].includes(name);
      return ["cookieStore", "caches"].includes(owner) && !declared.has(owner);
    }
    function dependency(spec, node, name = spec?.text) {
      if (!spec || !ts.isStringLiteralLike(spec)) {
        issue("boundary", path + " use a static import path", node.getText());
        return;
      }
      const resolved = ts.resolveModuleName(name.split("?")[0], file, options, ts.sys)
        .resolvedModule?.resolvedFileName;
      if (
        !resolved &&
        Object.keys(options.paths ?? {}).some((pattern) => {
          const [prefix, suffix] = pattern.split("*");
          return suffix === undefined
            ? pattern === name
            : name.startsWith(prefix) && name.endsWith(suffix);
        }) &&
        !/\.(css|svg|json|png)$/.test(name)
      )
        issue(
          "import-matrix",
          path + " resolve configured alias " + name + " to a declared module",
        );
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
        publicIndex &&
        ((ts.isExportDeclaration(node) &&
          node.moduleSpecifier &&
          (!node.exportClause || ts.isNamespaceExport(node.exportClause))) ||
          (ts.isExportSpecifier(node) &&
            !node.parent.parent.moduleSpecifier &&
            namespaces.has((node.propertyName ?? node.name).text)) ||
          (ts.isExportAssignment(node) && namespaces.has(node.expression.text)) ||
          (ts.isVariableDeclaration(node) &&
            node.parent.parent.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) &&
            namespaces.has(node.initializer?.text)))
      )
        issue(
          "boundary",
          path + " replace wildcard exports with named public commands and read models",
          node.getText(),
        );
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
        ts.isNewExpression(node) &&
        node.expression.getText() === "URL" &&
        node.arguments?.[1]?.getText() === "import.meta.url"
      ) {
        const [asset] = node.arguments;
        if (
          ts.isStringLiteralLike(asset) &&
          code.test(asset.text) &&
          !/^[a-z]+:|^\//i.test(asset.text)
        )
          dependency(asset, node, asset.text.startsWith(".") ? asset.text : "./" + asset.text);
      }
      if (!location.startsWith("platform/adapters/") && sharedBrowserStore(node))
        issue(
          "single-writer",
          path + " move cookie and Cache API access into platform/adapters",
          node.parent.getText(),
        );
      if (storageAccess(node)) {
        const storage =
          ts.isPropertyAccessExpression(node.parent) && node.parent.name === node
            ? node.parent
            : node;
        const member = storage.parent,
          call = member.parent;
        const method =
          ts.isPropertyAccessExpression(member) &&
          member.expression === storage &&
          ts.isCallExpression(call) &&
          call.expression === member &&
          member.name.text;
        const key =
          method &&
          call.arguments[0] &&
          ts.isStringLiteral(call.arguments[0]) &&
          call.arguments[0].text;
        if (own && node.text === "indexedDB" && method === "open" && owners.get(key) === own)
          used.add(key);
        else if (!(
          own &&
          node.text === "localStorage" &&
          ["getItem", "setItem"].includes(method) &&
          key === own
        ))
          issue(
            "single-writer",
            path +
              " use the owning command in owner.ts with its literal feature ID or its approved IndexedDB database",
            node.parent.parent.getText(),
          );
      }
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
  scan(src);
  scan(resolve(root, "packages/core"));
  for (const [database, feature] of owners)
    if (!used.has(database))
      issue("single-writer", "Remove unused IndexedDB approval for " + feature + "/" + database);
  const stack = new Set(),
    complete = new Set();
  function checkCycles(file) {
    if (complete.has(file)) return;
    if (stack.has(file)) {
      const chain = [...stack];
      issue(
        "cycle",
        [...chain.slice(chain.indexOf(file)), file].map(loc).join(" -> ") +
          " extract the common contract",
      );
      return;
    }
    stack.add(file);
    for (const { target } of graph.get(file)) if (target) checkCycles(target);
    stack.delete(file);
    complete.add(file);
  }
  for (const file of graph.keys()) checkCycles(file);
  function sourceLayer(file, path, folder, id, rest) {
    if (loc(file).startsWith("packages/core/")) return "core";
    if (path === "vite-env.d.ts") return "shared";
    if (/^main\.[jt]sx?$/.test(path)) return "app";
    if (id && ["app", "platform", "shared"].includes(folder)) return folder;
    if (folder === "features" && slug(id) && rest.length) return "features";
    const pkg = loc(file).match(/^packages\/([^/]+)\//)?.[1];
    if (pkg && path.startsWith("../") && existsSync(resolve(root, "packages", pkg, "package.json")))
      return "shared";
    return "unknown";
  }
  const modules = new Map();
  for (const file of graph.keys()) {
    const path = posix(relative(src, file));
    const [folder, id, ...rest] = path.split("/");
    const layer = sourceLayer(file, path, folder, id, rest);
    if (layer === "unknown")
      issue(
        "placement",
        loc(file) + " move source into app/, features/<slug>/, platform/ or shared/",
      );
    modules.set(file, {
      layer,
      originalLayer: layer === "core" ? "core" : folder,
      id,
      part: rest.join("/"),
      domain: folder === "features" && rest[0] === "domain",
      test: /(?:^|\/)(?:tests|__tests__)\/|\.(?:test|spec)\.[cm]?[jt]sx?$/.test(
        layer === "features" ? rest.join("/") : path,
      ),
    });
  }
  for (const start of graph.keys()) {
    const from = modules.get(start),
      seen = new Set();
    const origin = from.domain ? "domain" : from.layer;
    function walk(file, chain) {
      if (seen.has(file)) return;
      seen.add(file);
      for (const { target, name } of graph.get(file)) {
        const route = [...chain, target ? loc(target) : name];
        if (from.domain && /^(react(?:-dom)?|@tanstack|vue|next)(\/|$)/.test(name))
          issue("domain", route.join(" -> ") + " extract a pure domain contract");
        if (!target) continue;
        const to = modules.get(target);
        if (
          to.layer === "platform" &&
          to.id === "generated" &&
          !(
            modules.get(file).layer === "platform" &&
            ["generated", "adapters"].includes(modules.get(file).id)
          )
        ) {
          issue(
            "import-matrix",
            route.join(" -> ") +
              " access platform/generated through a typed platform/adapters module",
          );
        }
        const cross =
          to.originalLayer === "features" &&
          (from.originalLayer !== "features" || from.id !== to.id);
        const allowed =
          cross && ["features", "app"].includes(from.originalLayer) && to.part === "index.ts";
        const destination = from.domain && to.domain ? "domain" : to.layer;
        const blocked =
          origin !== "unknown" &&
          destination !== "unknown" &&
          (!imports[origin].includes(destination) ||
            (from.domain && to.layer === "shared" && to.id === "ui"));
        if (
          (from.domain && to.originalLayer === "features" && !to.domain) ||
          (from.layer === "core" && to.layer !== "core") ||
          (from.originalLayer !== "app" && to.originalLayer === "app") ||
          (cross && !allowed) ||
          (from.domain && ["platform", "app"].includes(to.originalLayer))
        )
          issue(
            "boundary",
            route.join(" -> ") + " depend on a public index.ts or move composition into app",
          );
        else {
          if (blocked || (!from.test && to.test))
            issue(
              "import-matrix",
              route.join(" -> ") +
                (to.test
                  ? " move reusable logic out of tests"
                  : from.domain
                    ? " extract pure logic into domain/ or shared/lib/"
                    : " " + origin + " may only depend on " + imports[origin].join(", ")),
            );
          if (!allowed) walk(target, route);
        }
      }
    }
    walk(start, [loc(start)]);
  }
  return errors;
}
if (import.meta.main === undefined)
  throw Error("Arrakit needs Node.js 22.22+ or 24.2+. This is " + process.version);
if (import.meta.main) {
  const errors = audit();
  for (const e of errors) console.error("arrakit/" + e.rule, e.detail);
  if (errors.length) process.exitCode = 1;
}
