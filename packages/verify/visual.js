import { join } from "node:path";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { digest } from "./evidence.js";

export async function capture(page, path) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return page.screenshot({ path, animations: "disabled", caret: "hide", scale: "css" });
}

function pixelDiff(images) {
  async function pixels(data) {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height);
  }
  return Promise.all(images.map(pixels)).then(([before, after]) => {
    const { width, height } = after;
    if (before.width !== width || before.height !== height)
      throw Error("Baseline dimensions do not match");
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    const diff = context.createImageData(width, height);
    let changed = 0;
    for (let i = 0; i < before.data.length; i += 4) {
      if ([0, 1, 2, 3].some((channel) => before.data[i + channel] !== after.data[i + channel])) {
        changed++;
        diff.data.set([226, 18, 71, 255], i);
      }
    }
    context.putImageData(diff, 0, 0);
    return { changed, total: width * height, png: canvas.toDataURL().split(",")[1] };
  });
}

export async function compareVisual(browser, log, dir, visual, after) {
  const name = [log.id, log.scenario, log.viewport.width].join(".");
  const base = join(visual, name);
  const identity = {
    name,
    browser: log.browser,
    platform: process.platform,
    contract: log.acceptanceDigest,
  };
  const candidate = { ...identity, sha256: digest(after), review: null, maxDiffRatio: 0 };
  writeFileSync(join(dir, "candidate.json"), JSON.stringify(candidate, null, 2));
  assert.ok(
    existsSync(base + ".json") && existsSync(base + ".png"),
    "No approved visual baseline: review candidate for " + name,
  );
  const approved = JSON.parse(readFileSync(base + ".json", "utf8"));
  for (const [key, value] of Object.entries(identity))
    assert.equal(approved[key], value, "Re-review baseline " + name + ": " + key + " changed");
  assert.ok(
    typeof approved.review === "string" && approved.review.trim(),
    "Missing independent visual review reference",
  );
  assert.ok(
    Number.isFinite(approved.maxDiffRatio) &&
      approved.maxDiffRatio >= 0 &&
      approved.maxDiffRatio < 1,
    "Invalid visual threshold",
  );
  const baseline = readFileSync(base + ".png");
  assert.equal(digest(baseline), approved.sha256, "Baseline differs from approved image");
  writeFileSync(join(dir, "approved.png"), baseline);
  const page = await browser.newPage();
  try {
    const { changed, total, png } = await page.evaluate(pixelDiff, [
      baseline.toString("base64"),
      after.toString("base64"),
    ]);
    writeFileSync(join(dir, "diff.png"), Buffer.from(png, "base64"));
    log.visual = { ...approved, changed, total };
    assert.ok(
      changed / total <= approved.maxDiffRatio,
      "Visual regression: " + changed + " of " + total + " pixels changed",
    );
  } finally {
    await page.close();
  }
}
