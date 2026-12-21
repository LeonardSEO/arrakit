import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join, posix } from "node:path";
import { audit } from "@arrakit/architecture";

const name = ".arrakit.json";
const format = "arrakit/1";
const generatedBy = "@arrakit/cli";
const serialize = (value) => JSON.stringify(value, null, 2) + "\n";
const stat = (path) => lstatSync(path, { throwIfNoEntry: false });
const safeSource = /^(?:(?:apps|packages)\/[a-zA-Z0-9][\w.-]*\/)?src$/;

function requireSource(root, source) {
  if (typeof source !== "string" || !safeSource.test(source))
    throw Error("Choose a source such as src, apps/web/src or packages/ui/src");
  let dir = root;
  for (const part of source.split("/")) {
    dir = join(dir, part);
    if (!stat(dir)?.isDirectory()) throw Error("Missing or unsafe source directory " + source);
  }
  return source;
}

function sources(root) {
  const candidates = ["apps/web/src", "src"];
  for (const folder of ["apps", "packages"]) {
    if (!stat(join(root, folder))?.isDirectory()) continue;
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      const path = folder + "/" + entry.name + "/src";
      if (entry.isDirectory() && safeSource.test(path)) candidates.push(path);
    }
  }
  return [...new Set(candidates)].filter((path) => stat(join(root, path))?.isDirectory());
}

function readProfile(root) {
  const path = join(root, name);
  const info = stat(path);
  if (!info) return;
  const error = "Preserve the existing .arrakit.json and resolve its format first";
  if (!info.isFile()) throw Error(error);
  const text = readFileSync(path, "utf8");
  const profile = JSON.parse(text);
  if (
    profile?.format !== format ||
    typeof profile.source !== "string" ||
    !safeSource.test(profile.source) ||
    !Array.isArray(profile.baseline) ||
    !profile.baseline.every((id) => typeof id === "string" && /^[a-f0-9]{64}-[1-9]\d*$/.test(id)) ||
    new Set(profile.baseline).size !== profile.baseline.length
  )
    throw Error(error);
  return { profile, text };
}

function selected(root, requested, current, allowEmpty = false) {
  if (current && requested !== undefined && requested !== current.source)
    throw Error("Existing source is " + current.source + ". Review the profile before switching.");
  if (requested !== undefined || current) return requireSource(root, requested ?? current.source);
  const candidates = sources(root);
  if (!candidates.length && allowEmpty) return "apps/web/src";
  if (candidates.length > 1 && !["apps/web/src", "src"].includes(candidates[0]))
    throw Error("Select one source using --source from " + candidates.join(", "));
  return requireSource(root, candidates[0]);
}

export function generationSource(root, requested) {
  return selected(root, requested, readProfile(root)?.profile, true);
}

function compatibility(root, source) {
  const configs = [];
  const deps = Object.create(null);
  let framework = "unknown";
  let workspaces = false;
  const parent = posix.dirname(source);
  for (const dir of new Set([".", parent])) {
    const folder = join(root, dir);
    const manifest = join(folder, "package.json");
    const localDeps = Object.create(null);
    if (stat(manifest)?.isFile()) {
      const pkg = JSON.parse(readFileSync(manifest, "utf8"));
      Object.assign(localDeps, pkg.dependencies, pkg.devDependencies);
      Object.assign(deps, localDeps);
      workspaces ||= !!pkg.workspaces;
    }
    const files = readdirSync(folder).sort();
    framework =
      ["next", "vite", "react"].find(
        (key) => localDeps[key] || files.some((file) => file.startsWith(key + ".config.")),
      ) ?? framework;
    for (const file of files) {
      if (
        /^(?:eslint\.config\.[cm]?[jt]s|\.eslintrc(?:\..+)?|tsconfig(?:\..+)?\.json|(?:vite|next)\.config\.[cm]?[jt]s)$/.test(
          file,
        )
      )
        configs.push(posix.join(dir, file));
    }
  }

  const warnings = [];
  if (!deps.react)
    warnings.push("React dependency not detected. Verify the app manifest before generating JSX.");
  if (!configs.includes(posix.join(parent, "tsconfig.json")))
    warnings.push("Missing sibling tsconfig.json. Path aliases may not resolve in the audit.");
  if (configs.some((p) => posix.basename(p).startsWith("eslint.config.")))
    warnings.push(
      "Keep your existing flat config. Check plugin names and rule overlap before adding a preset.",
    );
  if (framework === "next")
    warnings.push(
      "Connect generated views to Next routes manually. Server rendering is outside the static audit.",
    );
  const candidates = sources(root);
  return {
    framework,
    configs,
    candidates,
    warnings,
    monorepo: workspaces || existsSync(join(root, "pnpm-workspace.yaml")) || candidates.length > 1,
    declared: Object.fromEntries(
      ["react", "typescript", "eslint", "vite", "next"]
        .filter((k) => deps[k])
        .map((k) => [k, deps[k]]),
    ),
  };
}

function inspect(root, requested) {
  const current = readProfile(root)?.profile;
  const source = selected(root, requested, current);
  const findings = audit(root, { source, features: false });
  const advisory = (item) => ["placement", "import-matrix"].includes(item.rule);
  const issues = findings.filter((item) => !advisory(item));
  const profile = current ?? { format, source, baseline: issues.map((e) => e.id), generatedBy };
  const known = new Set(profile.baseline);
  const active = new Set(issues.map((e) => e.id));
  return {
    profile,
    warnings: findings.filter(advisory),
    existing: issues.filter((e) => known.has(e.id)),
    new: issues.filter((e) => !known.has(e.id)),
    stale: profile.baseline.filter((id) => !active.has(id)),
    initialized: !!current,
  };
}

export function preview(root, source) {
  const report = inspect(root, source);
  const lines = serialize(report.profile).trimEnd().split("\n");
  const diff = report.initialized
    ? ""
    : [
        "--- /dev/null",
        "+++ b/" + name,
        "@@ -0,0 +1," + lines.length + " @@",
        ...lines.map((line) => "+" + line),
        "",
      ].join("\n");
  return { ...report, compatibility: compatibility(root, report.profile.source), diff };
}

export function adoption(root, apply = false, source) {
  const { profile, initialized } = inspect(root, source);
  if (apply && !initialized) writeFileSync(join(root, name), serialize(profile), { flag: "wx" });
  return profile;
}

export function auditReport(root) {
  if (!stat(join(root, name))) throw Error("Run init --dry-run before init --apply");
  const result = inspect(root);
  if (!result.initialized) throw Error("Missing audit profile");
  return result;
}

export function delta(root) {
  return auditReport(root).new;
}

export function rollback(root, digest) {
  const current = readProfile(root);
  if (current?.profile.generatedBy !== generatedBy)
    throw Error("Rollback requires a generated profile. Review legacy profiles manually.");
  const { profile, text } = current;
  const sha256 = createHash("sha256").update(text).digest("hex");
  if (digest !== undefined) {
    if (digest !== sha256) throw Error("Profile changed. Preview rollback again.");
    if (
      serialize({ format, source: profile.source, baseline: profile.baseline, generatedBy }) !==
      text
    )
      throw Error("Profile has custom fields or formatting. Review it manually.");
    unlinkSync(join(root, name));
  }
  return { file: name, profile, sha256, removed: digest !== undefined };
}
