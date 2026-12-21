import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import assert from "node:assert/strict";

export const digest = (value) => createHash("sha256").update(value).digest("hex");
export function buildDigest(dir, app = true) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true });
  assert.ok(
    !files.some((entry) => entry.isSymbolicLink()),
    "Provide a self-contained dist without symlinks",
  );
  const paths = files
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort();
  assert.ok(!app || paths.includes("index.html"), "Missing index.html in the built app");
  return digest(JSON.stringify(paths.map((path) => [path, digest(readFileSync(join(dir, path)))])));
}

export function sourceRevision(root) {
  const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
  const head = git("rev-parse", "HEAD");
  const status = git("status", "--porcelain", "--untracked-files=normal");
  return {
    commit: head.status === 0 ? head.stdout.trim() : (process.env.GITHUB_SHA ?? null),
    dirty: status.status === 0 ? !!status.stdout.trim() : null,
  };
}
export function checkFresh(previous, identity) {
  assert.equal(previous.passed, true, "Previous evidence did not pass");
  for (const key of [
    "digest",
    "mapDigest",
    "feature",
    "mode",
    "browser",
    "visualDigest",
    "verifierDigest",
  ]) {
    assert.equal(previous[key], identity[key], "Stale verification evidence: " + key);
  }
  assert.deepEqual(previous.cases, identity.cases, "Incomplete or stale scenario coverage");
  assert.deepEqual(
    previous.results.map((row) => [row.id, row.scenario, row.width, row.passed]),
    identity.cases.map((item) => [...item, true]),
    "Incomplete or failed previous results",
  );
}

const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const html = (title, body) =>
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' +
  escape(title) +
  "</title><style>body{font:16px/1.5 system-ui;max-width:70rem;margin:2rem auto;padding:0 1rem}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f6f7fb;padding:1rem}a{color:#2358b4}</style><h1>" +
  escape(title) +
  "</h1>" +
  body;
const link = (url, label) => '<a href="' + escape(url) + '">' + escape(label) + "</a>";
const verdict = (log) => (log.passed ? "PASS" : "FAIL");
export function writeEvidence(dir, log) {
  const title = [verdict(log), log.id, log.scenario, log.viewport.width].join(" · ");
  log.files = readdirSync(dir)
    .filter((name) => /^[\w.-]+\.(?:png|webm|mp4|zip|json)$/.test(name))
    .sort();
  const raw = JSON.stringify(log, null, 2);
  writeFileSync(join(dir, "assertions.json"), raw);
  writeFileSync(
    join(dir, "report.md"),
    "# " +
      title +
      "\n\nBuild SHA-256 " +
      log.digest +
      "\n\n" +
      log.checks.map((step) => "- " + JSON.stringify(step)).join("\n") +
      "\n" +
      log.errors.join("\n"),
  );
  writeFileSync(
    join(dir, "report.html"),
    html(
      title,
      [...log.files, "assertions.json", "report.md"].map((name) => link(name, name)).join(" · ") +
        "<pre>" +
        escape(raw) +
        "</pre>",
    ),
  );
}

export function writeSummary(output, summary) {
  const filename = join(output, summary.run);
  writeFileSync(filename + ".json", JSON.stringify(summary, null, 2));
  writeFileSync(
    filename + ".html",
    html(
      verdict(summary) + " · " + summary.run,
      link(summary.run + ".json", "Run JSON") +
        "<pre>" +
        escape(summary.errors.join("\n")) +
        "</pre><ul>" +
        summary.results
          .map(
            ({ path, id, scenario, width, passed }) =>
              "<li>" + link(path, [verdict({ passed }), id, scenario, width].join(" · ")) + "</li>",
          )
          .join("") +
        "</ul>",
    ),
  );
  console.log(
    "Evidence report",
    filename + ".html",
    "Build SHA-256",
    summary.digest ?? "unavailable",
  );
}
