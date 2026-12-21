import { ESLint } from "eslint";
import { builtinRules } from "eslint/use-at-your-own-risk";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const contexts = {
  product: "features/orders/domain/example.ts",
  view: "features/orders/view.tsx",
  adapter: "platform/adapters/resize.ts",
  sharedUI: "shared/ui/control.tsx",
};
async function policies() {
  const eslint = new ESLint();
  const adapters = read("arrakit.adapters.json");
  for (const { file } of adapters) {
    if (!existsSync("apps/web/src/" + file))
      throw Error("Remove stale adapter approval for " + file);
    contexts["adapter/" + file] = file;
  }
  const rows = new Map();
  for (const [role, file] of Object.entries(contexts)) {
    const config = await eslint.calculateConfigForFile("apps/web/src/" + file);
    if (!config) throw Error("Missing production config for " + role);
    for (const [name, [severity, ...settings]] of Object.entries(config.rules)) {
      if (!severity) continue;
      const slash = name.lastIndexOf("/");
      const rule =
        slash < 0
          ? builtinRules.get(name)
          : config.plugins[name.slice(0, slash)]?.rules?.[name.slice(slash + 1)];
      if (!rule?.meta?.docs?.description) throw Error("Missing documentation for " + name);
      const row = rows.get(name) ?? {
        id: "eslint/" + name,
        description: rule.meta.docs.description,
        source: rule.meta.docs.url ?? "packages/eslint-config/index.js",
        origin: name.startsWith("arrakit/") ? "original" : "community",
        enforcement: "eslint",
        profiles: {},
      };
      row.profiles[role] = { severity: severity === 2 ? "error" : "warn", settings };
      rows.set(name, row);
    }
  }
  const { compilerOptions } = read(
    existsSync("packages/typescript-config/base.json")
      ? "packages/typescript-config/base.json"
      : new URL(import.meta.resolve("@arrakit/typescript-config")),
  );
  const effective = ts.getParsedCommandLineOfConfigFile(
    "apps/web/tsconfig.json",
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw Error(String(d.messageText));
      },
    },
  );
  const intended = ts.convertCompilerOptionsFromJson(compilerOptions, process.cwd());
  if (intended.errors.length || effective.errors.length)
    throw Error("Invalid TypeScript configuration");
  for (const [key, value] of Object.entries(compilerOptions)) {
    if (JSON.stringify(intended.options[key]) !== JSON.stringify(effective.options[key]))
      throw Error("Unexpected TypeScript override: " + key);
    rows.set("tsc/" + key, {
      id: "tsc/" + key,
      value,
      source: "https://www.typescriptlang.org/tsconfig/#" + key,
      origin: "original",
      enforcement: "tsc",
    });
  }
  return {
    contexts,
    adapters,
    controls: [...rows.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  };
}
const path = "tooling/policy/rules/effective.json";
const policy = await policies();
const contents = JSON.stringify(policy, null, 2) + "\n";
if (process.argv.includes("--write")) writeFileSync(path, contents);
else if (readFileSync(path, "utf8") !== contents)
  throw Error(
    "Resolved controls changed. Inspect the diff after pnpm controls:update and request independent review.",
  );
console.log(policy.controls.length, "effective rules and compiler options");
