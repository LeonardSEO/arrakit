function rule(name, description, advice, visitors) {
  const url = "docs/rules/" + name + ".md";
  return {
    meta: {
      type: "problem",
      schema: [],
      docs: { description, url },
      messages: { violation: description + " " + advice + " See " + url },
    },
    create(ctx) {
      return visitors(
        ctx.sourceCode,
        (node) => ctx.report({ node, messageId: "violation" }),
        ctx.settings,
      );
    },
  };
}
function binding(source, node) {
  let scope = source.getScope(node);
  while (scope) {
    const variable = scope.set.get(node.name);
    if (variable?.defs.length) return variable;
    scope = scope.upper;
  }
}
function origin(source, node) {
  const seen = new Set();
  while (node) {
    if (
      [
        "TSAsExpression",
        "TSSatisfiesExpression",
        "TSNonNullExpression",
        "TSTypeAssertion",
      ].includes(node.type)
    ) {
      node = node.expression;
      continue;
    }
    if (node.type === "AwaitExpression") {
      node = node.argument;
      continue;
    }
    if (node.type !== "Identifier") return node;
    if (seen.has(node)) return;
    seen.add(node);
    const variable = binding(source, node);
    if (!variable) return node;
    const def = variable.defs[0];
    if (def.node.type === "VariableDeclarator" && def.node.id.type === "Identifier") {
      if (
        def.parent.kind !== "const" &&
        variable.references.some(
          (ref) => ref.isWrite() && !ref.init && ref.identifier.range[0] < node.range[0],
        )
      )
        return;
      node = def.node.init;
      continue;
    }
    if (
      def.parent?.source?.value === "react" &&
      (def.node.type !== "ImportSpecifier" || def.node.imported.name === "default")
    )
      return def.node;
    return;
  }
  return node;
}
const effects = new Set(["useEffect", "useLayoutEffect", "useInsertionEffect"]);
function key(source, node) {
  const property = node.property ?? node.key;
  if (!node.computed) return property?.name ?? property?.value;
  const literal = origin(source, property);
  if (literal?.type === "TemplateLiteral" && !literal.expressions.length)
    return literal.quasis[0].value.cooked;
  return literal?.value;
}
function destructured(source, node, restricted, report) {
  for (const p of node.id.properties) if (restricted.has(key(source, p))) report(p);
}
const rules = {
  "no-direct-use-effect": rule(
    "no-direct-use-effect",
    "Direct React effects introduce lifecycle dependencies.",
    "Derive during render, handle an event or use a reviewed platform adapter.",
    (source, report, settings) => {
      const allowed = new Set(settings["arrakit/effects"] ?? []);
      const react = (node) => {
        const value = origin(source, node);
        if (!value) return false;
        if (value.type === "ImportExpression") return value.source.value === "react";
        if (value.type === "CallExpression")
          return (
            value.arguments[0]?.value === "react" &&
            value.callee.name === "require" &&
            !binding(source, value.callee)
          );
        return (
          (value.type === "Identifier" && value.name === "React") ||
          ["ImportDefaultSpecifier", "ImportNamespaceSpecifier", "ImportSpecifier"].includes(
            value.type,
          )
        );
      };
      function check(node) {
        if (node.source?.value !== "react" || node.importKind === "type") return;
        for (const spec of node.specifiers) {
          if (spec.importKind === "type" || spec.exportKind === "type") continue;
          const name = spec.imported?.name ?? spec.imported?.value ?? spec.local?.name;
          if (node.type === "ExportNamedDeclaration" && name === "default") {
            report(spec);
            continue;
          }
          if (!effects.has(name)) continue;
          if (node.type !== "ImportDeclaration" || !allowed.has(name)) {
            report(spec);
            continue;
          }
          for (const variable of source.getDeclaredVariables(spec)) {
            for (const { identifier } of variable.references) {
              if (
                identifier.parent.type !== "CallExpression" ||
                identifier.parent.callee !== identifier
              )
                report(identifier);
            }
          }
        }
      }
      return {
        ImportDeclaration: check,
        ExportNamedDeclaration(node) {
          if (node.exportKind === "type") return;
          if (node.source) return check(node);
          for (const spec of node.specifiers)
            if (spec.exportKind !== "type" && react(spec.local)) report(spec);
        },
        ExportDefaultDeclaration(node) {
          if (react(node.declaration)) report(node);
        },
        ExportAllDeclaration(node) {
          if (node.exportKind !== "type" && node.source.value === "react") report(node);
        },
        MemberExpression(node) {
          if (
            effects.has(key(source, node)) &&
            react(node.object) &&
            !(
              allowed.has(key(source, node)) &&
              node.parent.type === "CallExpression" &&
              node.parent.callee === node
            )
          )
            report(node);
        },
        VariableDeclarator(node) {
          if (node.id.type === "ObjectPattern" && react(node.init))
            destructured(source, node, effects, report);
          if (
            node.id.type === "Identifier" &&
            node.parent.parent.type === "ExportNamedDeclaration" &&
            react(node.init)
          )
            report(node);
        },
      };
    },
  ),
  "no-ui-io": rule(
    "no-ui-io",
    "UI must not manage transport, timers or document state.",
    "Move IO behind a platform adapter and pass data to the view.",
    (source, report) => {
      const banned = new Set([
        "fetch",
        "setTimeout",
        "setInterval",
        "document",
        "XMLHttpRequest",
        "WebSocket",
        "addEventListener",
        "requestAnimationFrame",
      ]);
      const browser = (node) => {
        const value = origin(source, node);
        return (
          value?.type === "Identifier" && ["window", "globalThis", "self"].includes(value.name)
        );
      };
      function transport(node) {
        if (
          node.source?.value !== "@arrakit/core" ||
          node.importKind === "type" ||
          node.exportKind === "type"
        )
          return;
        if (
          !node.specifiers ||
          node.specifiers.some(
            (specifier) =>
              specifier.type === "ImportNamespaceSpecifier" ||
              specifier.type === "ExportNamespaceSpecifier" ||
              [
                specifier.imported?.name,
                specifier.imported?.value,
                specifier.local?.name,
                specifier.local?.value,
              ].includes("readJson"),
          )
        )
          report(node);
      }
      return {
        ImportDeclaration: transport,
        ExportNamedDeclaration: transport,
        ExportAllDeclaration: transport,
        ImportExpression: transport,
        Identifier(node) {
          if (
            banned.has(node.name) &&
            source.getScope(node).references.some((ref) => ref.identifier === node) &&
            !binding(source, node)
          )
            report(node);
        },
        MemberExpression(node) {
          if (banned.has(key(source, node)) && browser(node.object)) report(node);
        },
        VariableDeclarator(node) {
          if (node.id.type === "ObjectPattern" && browser(node.init))
            destructured(source, node, banned, report);
        },
      };
    },
  ),
  "no-product-comments": rule(
    "no-product-comments",
    "Comments drift as code changes.",
    "Name the invariant, encode it as a type or add a regression test.",
    (source, report) => ({
      Program() {
        for (const comment of source.getAllComments()) {
          if (!/^SPDX-License-Identifier: [\w.+-]+$/.test(comment.value.trim())) report(comment);
        }
      },
    }),
  ),
};
export default { meta: { name: "@arrakit/eslint-plugin", version: "0.4.0" }, rules };
