import { spawn, execFileSync } from "node:child_process";
import { createInterface } from "node:readline";
import {
  realpathSync,
  copyFileSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { inventory } from "./skills.js";
import { install } from "../packages/skills/index.js";
import assert from "node:assert/strict";

const read = (path) => readFileSync(path, "utf8");
const reviewGroups = {
  "test-policy": [
    "tdd",
    "test-driven-development",
    "verification-before-completion",
    "show-me-your-work",
    "principle-prove-it-works",
  ],
  "approval-scope": [
    "brainstorming",
    "writing-plans",
    "principle-never-block-on-the-human",
    "setup-pstack",
    "automate-me",
    "find-skills",
    "thermo-nuclear-code-quality-review",
    "agent-browser",
  ],
  "product-design": [
    "frontend-design",
    "apple-design",
    "design-taste-frontend",
    "unslop-design",
    "unslop-ui",
    "ux-clarity",
    "make-bot-ui",
  ],
  writing: ["technical-writing", "unslop", "humanize-writing", "no-prose", "no-comments"],
  delegation: ["swarm", "arena", "interrogate", "poteto-mode", "setup-pstack", "untangle-codebase"],
};
function licensePath(path, files) {
  const local = ["/LICENSE", "/LICENSE.txt"]
    .map((s) => dirname(path).replaceAll("\\", "/") + s)
    .find((file) => files[file]);
  return (
    local ??
    (path.includes("/thermo-nuclear-code-quality-review/")
      ? ".agents/LICENSE-cursor-team-kit"
      : ".agents/LICENSE")
  );
}
const matches = (text, pattern) => [...new Set(text.match(pattern) ?? [])].sort();
export function agentAudit() {
  const { skills, files, unresolvedRelativeLinks } = inventory();
  const records = skills.map((path) => {
    const id = path.split("/").at(-2);
    const raw = read(path);
    const header = raw.split("---")[1];
    const license = licensePath(path, files);
    const terms = read(license);
    const spdx = /Apache License/.test(terms)
      ? "Apache-2.0"
      : /Attribution 4.0 International/.test(terms)
        ? "CC-BY-4.0"
        : /Permission is hereby granted, free of charge/.test(terms)
          ? "MIT"
          : "review-needed";
    const source = Object.keys(files)
      .filter((p) => p.startsWith(path.slice(0, -8)) && /\.(?:md|py|sh|m?js)$/.test(p))
      .map(read)
      .join("\n");
    return {
      id,
      path,
      license,
      spdx,
      invocation: path.includes("/automations/")
        ? "dormant"
        : /^disable-model-invocation:\s*true\s*$/m.test(header)
          ? "manual-hint"
          : "host-default",
      hidden: /^hidden:\s*true\s*$/m.test(header),
      entryBytes: Buffer.byteLength(raw),
      sourceBytes: Buffer.byteLength(source),
      reviewGroups: Object.keys(reviewGroups).filter((key) => reviewGroups[key].includes(id)),
      toolMentions: matches(
        source,
        /\b(?:MCP|Task|AskQuestion|Subagent|Cursor|Slack|GitHub|Linear|Playwright|ffmpeg|tmux|Lean|python3|bun|pnpm|npm|npx|agent-browser|gh|lake|git)\b/g,
      ),
      modelExamples: matches(
        source,
        /\b(?:claude-(?:sonnet|opus|fable)|gemini|gpt)[-.]\d[a-z0-9.-]*[a-z0-9]\b/gi,
      ),
    };
  });
  return { unresolvedRelativeLinks, records };
}

async function probe() {
  if (process.platform !== "darwin") throw Error("Local discovery requires the macOS sandbox");
  const home = realpathSync(mkdtempSync(join(tmpdir(), "arrakit-discovery-")));
  const cwd = join(home, "project");
  const env = {
    HOME: home,
    PATH: process.env.PATH,
    CODEX_HOME: join(home, "codex"),
    CLAUDE_CONFIG_DIR: join(home, "claude"),
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    OPENCODE_DISABLE_AUTOUPDATE: "true",
    OPENCODE_DISABLE_MODELS_FETCH: "true",
  };
  const expected = ["architect", "tdd"];
  const denied = "(version 1) (allow default) (deny network*)";
  const local =
    denied +
    ' (allow network-inbound (local ip "localhost:*")) (allow network-bind (local ip "localhost:*")) (allow network-outbound (remote ip "localhost:*"))';
  const sandbox = "/usr/bin/sandbox-exec";
  const opts = { cwd, env, timeout: 10000 };
  try {
    mkdirSync(join(cwd, ".git"), { recursive: true });
    mkdirSync(env.CODEX_HOME);
    for (const file of ["AGENTS.md", "CLAUDE.md", "opencode.json"])
      copyFileSync(file, join(cwd, file));
    install(cwd, true, expected);
    execFileSync(process.execPath, [resolve("tooling/agents.js")], opts);
    const results = {};
    for (const host of ["codex", "claude", "opencode"]) {
      try {
        const run = (args, input) =>
          execFileSync(sandbox, ["-p", host === "opencode" ? local : denied, host, ...args], {
            ...opts,
            input,
            encoding: "utf8",
            stdio: "pipe",
          });
        const version = run(["--version"]).trim();
        if (host === "opencode") {
          const config = JSON.parse(run(["debug", "config", "--standalone"]));
          const match = config.find((item) => item.path === join(cwd, "opencode.json"));
          assert.deepEqual(match?.info?.instructions, ["AGENTS.md"]);
          results[host] = { version, instructions: match.info.instructions };
        } else {
          let names;
          if (host === "claude") {
            const output = run(
              [
                "--print",
                "--input-format",
                "stream-json",
                "--output-format",
                "stream-json",
                "--verbose",
                "--no-session-persistence",
                "--setting-sources",
                "project",
                "--strict-mcp-config",
              ],
              JSON.stringify({
                type: "control_request",
                request_id: "local-init",
                request: { subtype: "initialize" },
              }) + "\n",
            );
            const response = output
              .trim()
              .split("\n")
              .map((row) => JSON.parse(row))
              .find(
                (msg) =>
                  msg.type === "control_response" && msg.response?.request_id === "local-init",
              );
            names = response.response.response.commands.map((cmd) => cmd.name);
          } else {
            const proc = spawn(
              sandbox,
              ["-p", denied, host, "app-server", "--listen", "stdio://"],
              { ...opts, stdio: ["pipe", "pipe", "ignore"] },
            );
            const send = (message) => proc.stdin.write(JSON.stringify(message) + "\n");
            const lines = createInterface({ input: proc.stdout });
            try {
              send({
                id: 1,
                method: "initialize",
                params: { clientInfo: { name: "arrakit_probe", version: "1" } },
              });
              for await (const line of lines) {
                const row = JSON.parse(line);
                if (row.error) throw Error("Discovery failed");
                if (row.id === 1) {
                  send({ method: "initialized" });
                  send({ id: 2, method: "skills/list", params: { cwds: [cwd] } });
                }
                if (row.id === 2) {
                  names = row.result.data.flatMap((d) => d.skills.map((s) => s.name));
                  break;
                }
              }
            } finally {
              lines.close();
              proc.stdin.end();
              proc.kill();
            }
          }
          assert.ok(expected.every((id) => names.includes(id)));
          results[host] = { version, discovered: expected };
        }
      } catch {
        results[host] = { status: "failed or unavailable" };
        process.exitCode = 1;
      }
    }
    console.log(JSON.stringify(results, null, 2));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  if (process.argv[2] === "--probe") await probe();
  else {
    const report = JSON.stringify(agentAudit(), null, 2) + "\n";
    const path = "tooling/policy/agent-audit.json";
    if (process.argv[2] === "--write") writeFileSync(path, report);
    else
      assert.ok(
        report === read(path),
        "Agent audit changed. Review node tooling/agent-audit.js --write",
      );
  }
}
