import { defineConfig, type Plugin } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import type { Logger } from "babel-plugin-react-compiler";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { randomUUID } from "node:crypto";

export default defineConfig(({ command }) => {
  let root = "";
  const events: Array<{
    file: string;
    kind: string;
    line?: number;
    name?: string | null;
    reason?: string;
  }> = [];
  const source = (file: string) => relative(root, file).split(sep).join("/");
  const logger: Logger = {
    logEvent(filename, event) {
      if (!filename || !("fnLoc" in event)) return;
      const file = source(filename);
      if (!file.startsWith("src/")) return;
      const row = { file, kind: event.kind, line: event.fnLoc?.start.line ?? 1 };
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
      const missing = ["src/app/main.tsx", ...views].filter(
        (file) => !compiled.some((e) => e.file === file),
      );
      const rejected = events.filter((e) =>
        ["CompileSkip", "CompileError", "PipelineError"].includes(e.kind),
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
              ...missing.map((file) => file + " needs a compiled component"),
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
