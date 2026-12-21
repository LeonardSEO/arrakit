#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const input = JSON.parse(readFileSync(0, "utf8"));
const { job, files, model, role, permissions, hostVersion, startDigest, browser } = input;
const isCodex = job.host === "codex";
assert.ok(isCodex || job.host === "claude");
const cwd = mkdtempSync(join(tmpdir(), "arrakit-worker-"));
try {
  const env = {};
  for (const key of ["PATH", "HOME", "TMPDIR", "USER", "LANG", "SHELL"])
    if (process.env[key]) env[key] = process.env[key];
  const options = {
    env,
    cwd,
    timeout: input.timeCapMs - 5000,
    encoding: "utf8",
    maxBuffer: 4000000,
    stdio: ["pipe", "pipe", "pipe"],
  };
  const run = (args, prompt) => execFileSync(job.host, args, { ...options, input: prompt });
  assert.equal(run(["--version"]).trim(), hostVersion);
  if (!isCodex) {
    const auth = JSON.parse(run(["auth", "status"]));
    assert.ok(auth.loggedIn && auth.authMethod === "claude.ai" && auth.subscriptionType);
  } else {
    const result = await import("node:child_process").then(({ spawnSync }) =>
      spawnSync("codex", ["login", "status"], options),
    );
    assert.match(result.stdout + result.stderr, /logged in using chatgpt/i);
  }
  const context = Object.fromEntries(
    Object.entries(files).filter(
      ([p]) =>
        p.startsWith("apps/web/src/") ||
        [
          "apps/web/tsconfig.json",
          "AGENTS.md",
          "docs/architecture/README.md",
          ".agents/skills/principle-model-the-domain/SKILL.md",
          ".agents/skills/principle-boundary-discipline/SKILL.md",
          "eslint.config.js",
        ].includes(p),
    ),
  );
  const prompt = [
    "Return ONLY one JSON object mapping changed paths to complete source strings. No tools, Markdown or explanation. Work only from the provided files. TypeScript strict with React JSX automatic runtime.",
    job.prompt,
    files["TASK.md"],
    role === "solo" ? "" : "Only implement " + role + ".",
    JSON.stringify(context),
  ].join("\n");
  let tokens, answer;
  if (isCodex) {
    const events = run(
      [
        "exec",
        "--ephemeral",
        "--ignore-user-config",
        "--ignore-rules",
        "--skip-git-repo-check",
        "--sandbox",
        "read-only",
        "--json",
        "-m",
        model,
        "-",
      ],
      prompt,
    )
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.ok(
      !events.some(
        (e) =>
          e.item &&
          !(
            e.item.type === "error" && e.item.message?.startsWith("Exceeded skills context budget.")
          ) &&
          !["agent_message", "reasoning"].includes(e.item.type),
      ),
    );
    const usage = events.find((e) => e.type === "turn.completed").usage;
    tokens = usage.input_tokens + usage.output_tokens;
    answer = events
      .filter((e) => e.type === "item.completed" && e.item.type === "agent_message")
      .at(-1).item.text;
  } else {
    const result = JSON.parse(
      run(
        [
          "-p",
          "--model",
          model,
          "--tools",
          "",
          "--strict-mcp-config",
          "--setting-sources",
          "",
          "--disable-slash-commands",
          "--no-session-persistence",
          "--output-format",
          "json",
        ],
        prompt,
      ),
    );
    assert.ok(!result.is_error);
    const usage = result.usage;
    tokens =
      usage.input_tokens +
      usage.output_tokens +
      (usage.cache_read_input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0);
    answer = result.result;
  }
  let patch;
  try {
    patch = JSON.parse(
      answer
        .trim()
        .replace(/^```(?:json)?\s*/, "")
        .replace(/\s*```$/, ""),
    );
  } catch {
    patch = null;
  }
  process.stdout.write(
    JSON.stringify({
      model,
      hostVersion,
      startDigest,
      browser,
      permissionsDigest: createHash("sha256").update(JSON.stringify(permissions)).digest("hex"),
      isolated: true,
      status: patch ? "completed" : "failed",
      interventions: 0,
      tokens,
      cost: 0,
      attempts: 1,
      patch,
    }),
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
