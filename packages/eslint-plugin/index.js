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
function globalRef(source, node) {
  let scope = source.getScope(node);
  while (scope) {
    const binding = scope.set.get(node.name);
    if (binding?.defs.length) return false;
    scope = scope.upper;
  }
  return true;
}
const effects = new Set(["useEffect", "useLayoutEffect"]);
function key(node) {
  return node.computed ? node.property.value : node.property.name;
}
const rules = {
  "no-direct-use-effect": rule(
    "no-direct-use-effect",
    "Direct React effects introduce lifecycle dependencies.",
    "Derive during render, handle an event or use a reviewed platform adapter.",
    (source, report, settings) => {
      const allowed = new Set(settings["arrakit/effects"] ?? []);
      const react = (node, seen = new Set()) => {
        if (seen.has(node)) return false;
        seen.add(node);
        if (node?.type === "CallExpression")
          return node.arguments[0]?.value === "react" && node.callee.name === "require";
        if (node?.type !== "Identifier") return false;
        let scope = source.getScope(node);
        while (scope) {
          const def = scope.set.get(node.name)?.defs[0];
          if (def)
            return (
              def.parent?.source?.value === "react" || (def.node.init && react(def.node.init, seen))
            );
          scope = scope.upper;
        }
        return node.name === "React";
      };
      function check(node) {
        if (node.source?.value !== "react") return;
        for (const spec of node.specifiers) {
          const name = spec.imported?.name ?? spec.imported?.value ?? spec.local?.name;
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
        ExportNamedDeclaration: check,
        ExportAllDeclaration(node) {
          if (node.source.value === "react") report(node);
        },
        MemberExpression(node) {
          if (
            effects.has(key(node)) &&
            react(node.object) &&
            !(
              allowed.has(key(node)) &&
              node.parent.type === "CallExpression" &&
              node.parent.callee === node
            )
          )
            report(node);
        },
        VariableDeclarator(node) {
          if (node.id.type === "ObjectPattern" && react(node.init))
            for (const p of node.id.properties)
              if (effects.has(p.key?.name ?? p.key?.value)) report(p);
        },
      };
    },
  ),
  "no-ui-io": rule(
    "no-ui-io",
    "UI must not manage transport, timers or document state.",
    "Move IO behind a platform adapter and pass data to the view.",
    (source, report) => {
      const banned = [
        "fetch",
        "setTimeout",
        "setInterval",
        "document",
        "XMLHttpRequest",
        "WebSocket",
      ];
      return {
        Identifier(node) {
          if (
            banned.includes(node.name) &&
            source.getScope(node).references.some((ref) => ref.identifier === node) &&
            globalRef(source, node)
          )
            report(node);
        },
        MemberExpression(node) {
          if (
            ["window", "globalThis", "self"].includes(node.object.name) &&
            globalRef(source, node.object) &&
            banned.includes(key(node))
          )
            report(node);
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
export default { meta: { name: "@arrakit/eslint-plugin", version: "0.1.0" }, rules };
