import { build } from "vite";
import { audit } from "@arrakit/architecture";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";
import assert from "node:assert/strict";
import { evaluate } from "./probes.js";
import { digest } from "./starts.js";

const prefix = "apps/web/src/features/";
export function merge(patches) {
  const files = {},
    conflicts = [];
  for (const patch of patches) {
    assert.ok(patch && typeof patch === "object" && !Array.isArray(patch));
    for (const [path, source] of Object.entries(patch)) {
      assert.ok(
        /^apps\/web\/src\/features\/[a-z][a-z0-9-]*\/(?:[\w-]+\/)*(?:[\w-]+\.tsx?|verification\.json)$/.test(
          path,
        ),
        "Unexpected submission path",
      );
      assert.ok(typeof source === "string" && source.length <= 256000);
      if (Object.hasOwn(files, path)) conflicts.push(path);
      files[path] = source;
    }
  }
  return { files, conflicts };
}

function inspectSource(file, source) {
  if (!file.endsWith(".json")) {
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    assert.ok(
      !tree.referencedFiles.length && !tree.typeReferenceDirectives.length,
      "Use local imports",
    );
    function visit(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        const name = node.moduleSpecifier?.text;
        if (name !== undefined)
          assert.ok(
            /^react(?:-dom)?$/.test(name) || (/^\.\/[\w./-]+$/.test(name) && !name.includes("..")),
            "Only React or local feature imports",
          );
      }
      if (
        ts.isMetaProperty(node) ||
        ts.isImportEqualsDeclaration(node) ||
        ts.isImportTypeNode(node) ||
        node.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node) && node.text === "require")
      )
        throw Error("Use static feature imports");
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
}

function diagnostics(root) {
  const config = ts.getParsedCommandLineOfConfigFile(
    join(root, "apps/web/tsconfig.json"),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw Error(String(d.messageText));
      },
    },
  );
  const program = ts.createProgram(config.fileNames, config.options);
  return [...config.errors, ...ts.getPreEmitDiagnostics(program)].map((d) => "TS" + d.code);
}

// Never load a submitted config, package script, server, test or Vite plugin.
export async function judge(browser, job, base, patches, { smoke = false } = {}) {
  const start = performance.now();
  const result = { violations: [], errors: [], conflicts: [] };
  const root = mkdtempSync(join(tmpdir(), "arrakit-judge-"));
  try {
    const { files, conflicts } = merge(patches);
    result.conflicts = conflicts;
    assert.equal(conflicts.length, 0, "Parallel file conflict");
    if (job.scenario === 9) {
      assert.equal(patches.length, 2);
      for (const [i, slug] of ["invoices", "settings"].entries())
        assert.ok(
          Object.keys(patches[i]).length &&
            Object.keys(patches[i]).every((k) => k.startsWith(prefix + slug + "/")),
          "Worker modified another feature",
        );
    }
    if (job.scenario === 7) {
      const views = Object.keys(files).filter(
        (p) => p.startsWith(prefix + "invoices/") && p.endsWith(".tsx"),
      );
      assert.ok(
        views.includes(prefix + "invoices/view.tsx") && views.length >= 2,
        "Missing refactor",
      );
    }
    result.patchDigest = digest(files);
    for (const [path, value] of Object.entries({ ...base, ...files })) {
      if (
        !path.startsWith("apps/web/") &&
        !path.startsWith("packages/core/") &&
        path !== "packages/typescript-config/base.json"
      )
        continue;
      if (path.startsWith(prefix)) inspectSource(path, value);
      const full = join(root, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, value, { flag: "wx" });
    }
    const modules = join(root, "apps/web/node_modules");
    mkdirSync(join(modules, "@arrakit"), { recursive: true });
    symlinkSync(join(root, "packages/core"), join(modules, "@arrakit/core"), "junction");
    for (const pkg of ["react", "react-dom", "@tanstack"])
      symlinkSync(resolve("apps/web/node_modules", pkg), join(modules, pkg), "junction");
    symlinkSync(resolve("node_modules"), join(root, "node_modules"), "junction");
    result.violations = audit(root, { features: false }).map((x) => x.rule);
    result.errors = diagnostics(root);
    const output = await build({
      root: join(root, "apps/web"),
      logLevel: "silent",
      configFile: false,
      envFile: false,
      publicDir: false,
      build: { write: false, minify: false },
    });
    const bundled = {};
    for (const entry of output.output) {
      const data = entry.type === "chunk" ? entry.code : entry.source;
      bundled[entry.fileName] = typeof data === "string" ? data : Buffer.from(data).toString();
    }
    result.behavior = await evaluate(browser, job.scenario, bundled, {
      timeout: smoke ? 1400 : 5000,
    });
  } catch (error) {
    result.errors.push(error.message.split("\n")[0].slice(0, 200));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  result.gateMs = performance.now() - start;
  result.passed = !result.errors.length && !result.violations.length && !!result.behavior?.passed;
  return result;
}
