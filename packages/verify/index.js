#!/usr/bin/env node
import { mockedResponses } from "./network.js";
import { capture, compareVisual } from "./visual.js";
import {
  buildDigest,
  sourceRevision,
  digest,
  writeEvidence,
  writeSummary,
  checkFresh,
} from "./evidence.js";
import { runStep, alreadyTrue, assertObserved, inspectControls } from "./steps.js";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { assertScenario, maps, observations, validateMap } from "@arrakit/architecture";
import { build, preview } from "vite";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const heading = (page, title) =>
  page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();
const viewports = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];

async function inspect(page, log) {
  const result = await new AxeBuilder({ page }).analyze();
  const violations = result.violations.map((v) => ({
    id: v.id,
    help: v.helpUrl,
    targets: v.nodes.map((n) => n.target),
  }));
  log.accessibility.push({ url: page.url(), violations });
  assert.deepEqual(
    violations,
    [],
    "Accessibility failures: " + violations.map((v) => v.id).join(", "),
  );
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Unexpected horizontal scroll",
  );
}

async function requireChange(page, id, steps, index) {
  const next = steps.slice(index + 1);
  const leaves = next.findIndex(([op]) => op === "tab" || op === "profile");
  const outcomes = (leaves < 0 ? next : next.slice(0, leaves)).filter(
    ([op]) => op === "expect" || observations.includes(op),
  );
  if (!outcomes.length) return;
  for (const step of outcomes) if (!(await alreadyTrue(page, id, step))) return;
  throw Error(
    "Every later check already passes before this action. Assert a result that the action changes",
  );
}

async function navigate(page, url, feature, assets, log) {
  const { id, title } = feature;
  if (!assets) {
    await page.goto(new URL(feature.path, url).href);
    await heading(page, title);
    assert.equal(new URL(page.url()).pathname, feature.path);
    log.checks.push(["opened standalone feature", feature.path]);
    return;
  }
  const requests = [];
  page.on("request", (req) => requests.push(new URL(req.url()).pathname.slice(1)));
  await page.goto(url);
  await heading(page, "Arrakit");
  assert.ok(
    !Object.values(assets).some((c) => requests.includes(c)),
    "Home eagerly loaded a feature",
  );
  if (id === "_shell") return;
  const chunk = assets[id];
  assert.ok(chunk, "Missing lazy chunk for " + id);
  const release = Promise.withResolvers();
  await page.route(
    "**/" + chunk,
    async (route) => {
      await release.promise;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await page.getByRole("link", { name: title, exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("status").filter({ hasText: "Loading" }).waitFor();
  } finally {
    release.resolve();
  }
  await page.waitForURL(new URL(feature.path, url).href);
  await heading(page, title);
  assert.ok(
    requests.includes(chunk) &&
      !Object.values(assets).some((c) => c !== chunk && requests.includes(c)),
    "Only the selected view may load",
  );
  log.checks.push(["keyboard navigation and delayed lazy load", chunk]);
}

async function verifyOne(browser, url, feature, assets, viewport, output, revision, visual) {
  const { id, title, scenario, steps } = feature;
  const path = [
    id,
    revision.run,
    ...(scenario === "default" ? [] : [scenario]),
    String(viewport.width),
  ].join("/");
  const dir = join(output, path);
  mkdirSync(dir, { recursive: true });
  const started = performance.now();
  const log = {
    ...revision,
    id,
    scenario,
    viewport,
    acceptanceDigest: digest(JSON.stringify(feature)),
    authority: "local-map",
    checks: [],
    actions: [],
    errors: [],
    notices: [],
    consoleErrors: [],
    networkErrors: [],
    accessibility: [],
    unmatchedControlHints: [],
    passed: false,
  };
  const profiles = new Map();
  const network = mockedResponses(url, feature.responses, log);
  let profile = "main",
    page;
  async function selectTab(name) {
    if (!profiles.has(profile)) {
      const ctx = await browser.newContext({
        viewport,
        locale: "en-US",
        timezoneId: "UTC",
        colorScheme: "light",
        reducedMotion: "reduce",
        deviceScaleFactor: 1,
        serviceWorkers: "block",
        recordVideo: revision.evidence ? { dir } : undefined,
      });
      profiles.set(profile, { ctx, tabs: new Map() });
      ctx.setDefaultTimeout(7500);
      ctx.on("weberror", (error) => log.errors.push(error.error().message));
      await network.attach(ctx);
      if (revision.evidence) await ctx.tracing.start({ screenshots: true, snapshots: true });
    }
    const { ctx, tabs } = profiles.get(profile);
    if (!tabs.has(name)) {
      const next = await ctx.newPage();
      tabs.set(name, next);
      if (page) {
        await next.goto(new URL(feature.path, url).href);
        await heading(next, title);
      }
    }
    page = tabs.get(name);
    await page.bringToFront();
  }
  try {
    await selectTab("main");
    await navigate(page, url, feature, assets, log);
    if (id !== "_shell") assertScenario(feature, (await inspectControls(page, steps, log)) > 0);
    await inspect(page, log);
    if (revision.evidence) await capture(page, join(dir, "before.png"));
    const lastAction = steps.findLastIndex(([op]) => ["click", "fill", "press"].includes(op));
    for (const [index, step] of steps.entries()) {
      const [op, name] = step;
      const result = { step, passed: false };
      log.actions.push(result);
      if (index === lastAction) await requireChange(page, id, steps, index);
      if (op === "respond") result.observed = await network.respond(name);
      else if (op === "tab" || op === "profile") {
        if (op === "profile") profile = name;
        await selectTab(op === "profile" ? "main" : name);
        result.observed = { profile, url: page.url() };
      } else {
        result.observed = await runStep(page, id, step);
        if (result.observed === undefined) result.observed = "completed";
        assertObserved(step, result.observed);
      }
      result.passed = true;
      log.checks.push(step);
    }
    for (const { tabs } of profiles.values())
      for (const tab of tabs.values()) {
        await inspect(tab, log);
        if (id !== "_shell") assertScenario(feature, (await inspectControls(tab, steps, log)) > 0);
      }
    network.finish();
    log.checks.push(["axe and responsive layout"]);
    if (revision.evidence) {
      const after = await capture(page, join(dir, "after.png"));
      if (visual) await compareVisual(browser, log, dir, visual, after);
    }
  } catch (error) {
    log.errors.push(
      "At " + JSON.stringify(log.actions.at(-1)?.step ?? "setup") + ": " + error.message,
    );
  } finally {
    const record = (error) => log.errors.push(error.message);
    if (revision.evidence && page && !page.isClosed() && log.errors.length)
      await capture(page, join(dir, "failure.png")).catch(record);
    for (const [name, { ctx, tabs }] of profiles) {
      if (revision.evidence)
        await ctx.tracing
          .stop({ path: join(dir, name === "main" ? "trace.zip" : "trace-" + name + ".zip") })
          .catch(record);
      await ctx.close().catch(record);
      if (revision.evidence)
        for (const [tab, item] of tabs) {
          try {
            const video = item.video();
            assert.ok(video, "Missing recording");
            const file = name === "main" && tab === "main" ? "demonstration" : name + "." + tab;
            const recording = await video.path();
            try {
              execFileSync("ffmpeg", [
                "-loglevel",
                "error",
                "-i",
                recording,
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                join(dir, file + ".mp4"),
              ]);
            } catch (error) {
              if (error.code !== "ENOENT") throw error;
              renameSync(recording, join(dir, file + ".webm"));
              log.notices.push("FFmpeg not found. Kept " + file + ".webm");
            }
          } catch (error) {
            record(error);
          }
        }
    }
    log.elapsedMs = Math.round(performance.now() - started);
    log.passed = log.errors.length === 0;
    writeEvidence(dir, log);
    console.log(log.passed ? "PASS" : "FAIL", dir);
  }
  return {
    id,
    scenario,
    width: viewport.width,
    passed: log.passed,
    path: path + "/report.html",
    errors: log.errors,
  };
}

function expand({ scenarios = [], ...map }) {
  return [
    { ...map, scenario: "default" },
    ...scenarios.map((item) => ({
      ...map,
      scenario: item.id,
      steps: item.steps,
      responses: item.responses,
    })),
  ];
}

export async function verify({
  feature,
  evidence = false,
  root = resolve("apps/web"),
  output = resolve("artifacts/verification"),
  visual,
  dist,
  map,
  previous,
} = {}) {
  const run = randomUUID();
  const outDir = dist ? resolve(dist) : join(root, ".arrakit-tmp", run);
  const summary = { run, errors: [], results: [], passed: false };
  mkdirSync(output, { recursive: true });
  let browser, server;
  try {
    assert.ok(!!dist === !!map, "Specify both --dist and --map for standalone verification");
    const all = map ? [validateMap(json(map))] : maps(join(root, "src"), feature);
    const tasks = (
      feature
        ? all.filter((m) => m.id === feature)
        : map
          ? all
          : [{ id: "_shell", steps: [["expect", "Arrakit"]] }, ...all]
    ).flatMap(expand);
    if (!tasks.length) throw Error("Missing scenario for " + feature);
    let assets;
    if (!dist) {
      await build({ root, logLevel: "error", build: { manifest: true, outDir } });
      const manifest = json(join(outDir, ".vite/manifest.json"));
      assets = Object.fromEntries(
        Object.entries(manifest).flatMap(([source, { file }]) => {
          const id = /^src\/features\/([^/]+)\/view\.tsx$/.exec(source)?.[1];
          return id ? [[id, file]] : [];
        }),
      );
    }
    browser = await chromium.launch();
    const revision = {
      run,
      digest: buildDigest(outDir),
      verifierDigest: digest(
        JSON.stringify(
          ["index", "network", "evidence", "visual", "steps"].map((name) =>
            digest(readFileSync(join(import.meta.dirname, name + ".js"))),
          ),
        ),
      ),
      mapDigest: digest(JSON.stringify(all)),
      ...sourceRevision(dist ? outDir : root),
      browser: browser.version(),
      evidence: evidence || !!visual,
      visualDigest: visual && existsSync(visual) ? buildDigest(visual, false) : null,
    };
    Object.assign(summary, revision, {
      mode: map ? "standalone" : "arrakit",
      feature: feature ?? null,
      cases: tasks.flatMap((t) => viewports.map((v) => [t.id, t.scenario, v.width])),
    });
    if (previous) checkFresh(json(previous), summary);
    server = await preview({
      root: dist ? outDir : root,
      configFile: false,
      logLevel: "error",
      build: { outDir },
      preview: { port: 0, host: "127.0.0.1" },
    });
    for (const task of tasks)
      for (const viewport of viewports) {
        const result = await verifyOne(
          browser,
          server.resolvedUrls.local[0],
          task,
          assets,
          viewport,
          output,
          revision,
          visual,
        );
        summary.results.push(result);
        for (const error of result.errors)
          summary.errors.push([result.id, result.scenario, result.width, error].join(" · "));
      }
    assert.equal(buildDigest(outDir), revision.digest, "Build changed during verification");
  } catch (error) {
    summary.errors.push(error.message);
  } finally {
    const record = (error) => summary.errors.push(error.message);
    await browser?.close().catch(record);
    await server?.close().catch(record);
    if (!dist) rmSync(outDir, { recursive: true, force: true });
    summary.passed =
      summary.errors.length === 0 && summary.results.length === summary.cases?.length;
    writeSummary(output, summary);
  }
  if (!summary.passed) throw Error("Verification failed " + run + "\n" + summary.errors.join("\n"));
  return summary;
}
if (import.meta.main === undefined)
  throw Error("Arrakit needs Node.js 22.22+ or 24.2+. This is " + process.version);
if (import.meta.main) {
  const args = process.argv.slice(2);
  const options = {};
  while (args.length) {
    const option = args.shift();
    if (option === "--evidence") options.evidence = true;
    else if (["--feature", "--visual", "--dist", "--map", "--previous"].includes(option)) {
      if (!args[0] || args[0].startsWith("-")) throw Error("Provide a value for " + option);
      options[option.slice(2)] = args.shift();
    } else throw Error("Unknown verification option " + option);
  }
  await verify(options);
}
