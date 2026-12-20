#!/usr/bin/env node
import { mockedResponses } from "./network.js";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { assertScenario, maps } from "@arrakit/architecture";
import { build, preview } from "vite";
import { join, resolve } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

async function runStep(page, id, [op, a, b]) {
  const exact = { exact: true };
  switch (op) {
    case "expect":
      return page.getByText(a, exact).waitFor({ state: "visible" });
    case "fill":
      return page.getByLabel(a, exact).fill(b);
    case "press":
      return page.getByLabel(a, exact).press(b);
    case "click":
      return page.getByText(a, exact).click();
    case "checked":
      return assert.equal(await page.getByLabel(a, exact).isChecked(), b);
    case "reload":
      await page.reload();
      return page.getByRole("heading", { level: 1 }).first().waitFor();
    case "count":
      return assert.equal(await page.getByRole(a).count(), b);
    case "stored":
      return assert.equal(await page.evaluate((k) => localStorage.getItem(k), id), a);
    case "failWrite":
      return page.evaluate(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function () {
          Storage.prototype.setItem = original;
          throw new Error("Simulated quota error");
        };
      });
    case "corrupt":
      return page.evaluate((k) => localStorage.setItem(k, "{"), id);
    case "clear":
      return page.evaluate((k) => localStorage.removeItem(k), id);
    default:
      throw Error("Unknown verification step " + op);
  }
}
async function inspect(page) {
  const result = await new AxeBuilder({ page }).analyze();
  assert.deepEqual(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
    "Accessibility failures: " +
      result.violations.map((v) => v.id + " " + v.nodes.map((n) => n.target)).join(", "),
  );
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Unexpected horizontal scroll",
  );
}
async function verifyOne(browser, url, feature, assets, viewport, output, revision) {
  const { id, title, steps } = feature;
  const dir = join(output, id, revision.run, String(viewport.width));
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({
    viewport,
    recordVideo: revision.evidence ? { dir } : undefined,
  });
  const log = { ...revision, id, viewport, checks: [], errors: [], passed: false };
  const page = await ctx.newPage();
  const video = page.video();
  page.setDefaultTimeout(7500);
  const requests = [];
  page.on("pageerror", (err) => log.errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") log.errors.push(msg.text());
  });
  page.on("requestfailed", (req) => log.errors.push(req.url() + " " + req.failure()?.errorText));
  page.on("response", (r) => {
    if (r.status() >= 400) log.errors.push(r.url() + " " + r.status());
  });
  page.on("request", (req) => requests.push(new URL(req.url()).pathname.slice(1)));
  if (revision.evidence) await ctx.tracing.start({ screenshots: true, snapshots: true });
  try {
    const network = await mockedResponses(page, url, feature.responses, log.errors);
    const chunk = assets[id];
    if (chunk)
      await page.route("**/" + chunk, async (route) => {
        await new Promise((r) => setTimeout(r, 350));
        await route.continue();
      });
    await page.goto(url);
    await page.getByRole("heading", { name: "Arrakit", exact: true }).waitFor();
    assert.ok(
      !Object.values(assets).some((c) => requests.includes(c)),
      "Home eagerly loaded a feature",
    );
    if (id !== "_shell") {
      assert.ok(chunk, "Missing lazy chunk for " + id);
      const link = page.getByRole("link", { name: title, exact: true });
      await link.focus();
      await page.keyboard.press("Enter");
      await page.waitForURL(new URL(feature.path, url).href);
      await page.getByRole("heading", { name: title, exact: true }).waitFor();
      assert.ok(
        requests.includes(chunk) &&
          !Object.values(assets).some((c) => c !== chunk && requests.includes(c)),
        "Only the selected view may load",
      );
      const controls = page.locator(
        "main :is(button,input:not([type=hidden]),textarea,select,[role=button],[role=checkbox],[role=switch],[role=combobox],[contenteditable=true]):visible",
      );
      assertScenario(feature, (await controls.count()) > 0);
      log.checks.push(["keyboard navigation and delayed lazy load", chunk]);
    }
    await inspect(page);
    if (revision.evidence) await page.screenshot({ path: join(dir, "before.png") });
    for (const step of steps) {
      if (step[0] === "respond") await network.respond(step[1]);
      else await runStep(page, id, step);
      log.checks.push(step);
    }
    await inspect(page);
    network.finish();
    log.checks.push(["axe and responsive layout"]);
    if (revision.evidence) await page.screenshot({ path: join(dir, "after.png") });
    assert.deepEqual(log.errors, []);
    log.passed = true;
  } catch (err) {
    log.errors.push(err.message);
    throw err;
  } finally {
    try {
      if (revision.evidence) await ctx.tracing.stop({ path: join(dir, "trace.zip") });
      await ctx.close();
      if (video)
        execFileSync("ffmpeg", [
          "-loglevel",
          "error",
          "-i",
          await video.path(),
          "-pix_fmt",
          "yuv420p",
          "-movflags",
          "+faststart",
          join(dir, "demonstration.mp4"),
        ]);
    } catch (error) {
      log.passed = false;
      log.errors.push(error.message);
      throw error;
    } finally {
      writeFileSync(join(dir, "assertions.json"), JSON.stringify(log, null, 2));
      writeFileSync(
        join(dir, "report.md"),
        "# " +
          id +
          " · " +
          (log.passed ? "PASS" : "FAIL") +
          "\n\nBuild SHA-256 " +
          revision.digest +
          "\n\n" +
          log.checks.map((step) => "- " + JSON.stringify(step)).join("\n") +
          "\n" +
          log.errors.join("\n"),
      );
      console.log(log.passed ? "PASS" : "FAIL", dir);
    }
  }
}
export async function verify({
  feature,
  evidence = false,
  root = resolve("apps/web"),
  output = resolve("artifacts/verification"),
} = {}) {
  const all = maps(join(root, "src"));
  const tasks = feature
    ? all.filter((m) => m.id === feature)
    : [{ id: "_shell", steps: [["expect", "Arrakit"]] }, ...all];
  if (!tasks.length) throw Error("Missing scenario for " + feature);
  const run = randomUUID(),
    outDir = join(root, ".arrakit-tmp", run);
  let server, browser;
  try {
    await build({ root, logLevel: "error", build: { manifest: true, outDir } });
    const manifest = JSON.parse(readFileSync(join(outDir, ".vite/manifest.json"), "utf8"));
    const assets = Object.fromEntries(
      all.map((m) => [m.id, manifest["src/features/" + m.id + "/view.tsx"]?.file]),
    );
    const hash = createHash("sha256").update(JSON.stringify(all));
    for (const path of readdirSync(outDir, { recursive: true, withFileTypes: true })
      .filter((x) => x.isFile())
      .map((x) => join(x.parentPath, x.name))
      .sort())
      hash.update(readFileSync(path));
    const revision = {
      run,
      digest: hash.digest("hex"),
      commit: process.env.GITHUB_SHA ?? null,
      evidence,
    };
    server = await preview({
      root,
      logLevel: "error",
      build: { outDir },
      preview: { port: 0, host: "127.0.0.1" },
    });
    const url = server.resolvedUrls.local[0];
    browser = await chromium.launch();
    for (const task of tasks)
      for (const viewport of [
        { width: 1280, height: 800 },
        { width: 390, height: 844 },
      ])
        await verifyOne(browser, url, task, assets, viewport, output, revision);
  } finally {
    await browser?.close();
    await server?.close();
    rmSync(outDir, { recursive: true, force: true });
  }
}
if (import.meta.main) {
  const args = process.argv.slice(2),
    idx = args.indexOf("--feature");
  if (idx !== -1 && (!args[idx + 1] || args[idx + 1].startsWith("-")))
    throw Error("Provide a feature slug");
  await verify({
    feature: idx === -1 ? undefined : args[idx + 1],
    evidence: args.includes("--evidence"),
  });
}
