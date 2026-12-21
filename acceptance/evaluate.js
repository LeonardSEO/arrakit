import { chromium } from "playwright";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, readdirSync, lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, join, extname } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const hash = (data) => createHash("sha256").update(data).digest("hex");
const here = import.meta.dirname;
const baseURL = "http://127.0.0.1:4173";
const mime = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

export function approved(directory) {
  const read = (file) => readFileSync(join(directory, file));
  const review = JSON.parse(read("review.json"));
  const contract = JSON.parse(read("contract.json"));
  assert.equal(review.decision, "approved");
  assert.ok(
    review.reviewer?.trim() && contract.author?.trim() && review.reviewer !== contract.author,
  );
  for (const key of ["revision", "id", "author"]) assert.equal(review[key], contract[key]);
  assert.equal(review.contract, hash(read("contract.json")), "Contract changed since review");
  assert.equal(review.probe, hash(read("probe.js")), "Evaluator changed since review");
  assert.ok(
    contract.id?.trim() && Number.isSafeInteger(contract.revision) && contract.revision > 0,
  );
  assert.ok(
    contract.scenarios?.length &&
      contract.scenarios.every((s) => s.id?.trim() && s.expected?.trim()),
  );
  assert.equal(new Set(contract.scenarios.map((s) => s.id)).size, contract.scenarios.length);
  return { review, ids: contract.scenarios.map((s) => s.id) };
}

export function snapshot(root) {
  const files = new Map();
  const walk = (path, key) => {
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      for (const file of readdirSync(path).sort()) walk(join(path, file), key + "/" + file);
    } else {
      assert.ok(stat.isFile() && stat.nlink === 1, "Supply regular static files only");
      files.set(key, readFileSync(path));
    }
  };
  walk(root, "");
  assert.ok(files.has("/index.html"), "Missing index.html in static build");
  return {
    files,
    digest: hash(
      JSON.stringify([...files.keys()].sort().map((key) => [key.slice(1), hash(files.get(key))])),
    ),
  };
}

async function evaluate(root, suite) {
  const out = resolve("artifacts/acceptance", randomUUID());
  mkdirSync(out, { recursive: true });
  const report = {
    verdict: "failed",
    evaluator: hash(readFileSync(import.meta.filename)),
    started: new Date().toISOString(),
    results: [],
    errors: [],
  };
  let browser;
  try {
    assert.match(suite, /^[a-z][a-z0-9-]*$/);
    const directory = join(here, suite);
    assert.ok(lstatSync(directory).isDirectory(), "Missing trusted suite");
    const { review, ids } = approved(directory);
    report.review = review;
    report.evaluatorRevision =
      spawnSync("git", ["rev-parse", "HEAD"], {
        cwd: here,
        encoding: "utf8",
      }).stdout?.trim() || null;
    report.candidateRevision = process.env.CANDIDATE_SHA ?? "local snapshot";
    const { files, digest } = snapshot(root);
    report.build = digest;
    const { probe } = await import(pathToFileURL(join(directory, "probe.js")).href);
    browser = await chromium.launch();
    report.browser = browser.version();
    for (const width of [1280, 390]) {
      const row = { width, verdict: "failed", results: [] };
      report.results.push(row);
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        serviceWorkers: "block",
        recordVideo: { dir: out },
      });
      context.setDefaultTimeout(7500);
      context.on("page", (p) => {
        p.on("pageerror", (error) => report.errors.push(error.message));
        p.on("console", (msg) => {
          if (msg.type() === "error") report.errors.push(msg.text());
        });
      });
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== baseURL || route.request().method() !== "GET") {
          report.errors.push("Unexpected request " + url.pathname);
          return route.abort();
        }
        const path = route.request().isNavigationRequest()
          ? "/index.html"
          : decodeURIComponent(url.pathname);
        if (!files.has(path)) {
          report.errors.push("Missing asset " + path);
          return route.fulfill({ status: 404 });
        }
        return route.fulfill({
          body: files.get(path),
          contentType: mime[extname(path)] ?? "application/octet-stream",
        });
      });
      await context.tracing.start({ screenshots: true, snapshots: true });
      const page = await context.newPage();
      try {
        row.results = await probe({ page, context, baseURL });
        assert.deepEqual(
          row.results.map((s) => s.id),
          ids,
        );
        assert.ok(row.results.every((s) => s.verdict === "passed"));
        assert.deepEqual(report.errors, []);
      } catch (error) {
        row.results = error.results ?? row.results;
        throw error;
      } finally {
        if (!page.isClosed())
          await page.screenshot({ path: join(out, width + ".png"), fullPage: true });
        await context.tracing.stop({ path: join(out, width + ".zip") });
        await context.close();
      }
      assert.deepEqual(report.errors, []);
      row.verdict = "passed";
    }
    report.verdict = "passed";
  } catch (error) {
    report.errors.push(error.message);
    throw error;
  } finally {
    report.ended = new Date().toISOString();
    writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
    console.log(report.verdict, out, report.build);
    await browser?.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await evaluate(resolve(process.argv[2] ?? "examples/planner/dist"), process.argv[3] ?? "planner");
