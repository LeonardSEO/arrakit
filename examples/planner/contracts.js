import { build } from "vite";
import { join } from "node:path";
import assert from "node:assert/strict";

export async function contracts(browser, base) {
  const bundle = await build({
    configFile: false,
    logLevel: "error",
    build: {
      write: false,
      lib: { entry: join(import.meta.dirname, "contract-probe.js"), formats: ["es"] },
    },
  });
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.route("**/contract-probe.js", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: bundle[0].output[0].code,
      }),
    );
    await page.route("**/contract.html", (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
    );
    await page.goto(new URL("/contract.html", base).href);
    const results = await page.evaluate(async () => {
      const probe = await import("/contract-probe.js");
      if ((await indexedDB.databases()).length) throw Error("Database opened before first use");
      return probe.exercise();
    });
    for (const [name, result] of Object.entries(results.adapters))
      assert.deepEqual(
        result,
        ["saved", "duplicate", "invalid", "saved", "conflict", 2, "Paid", "conflict", "saved", 0],
        name,
      );
    assert.deepEqual(Object.keys(results.adapters), ["memory", "indexedDB"]);
    assert.deepEqual(results.reads, ["NEW", "NEW"]);
    console.log(
      "PASS lazy access, memory and IndexedDB contracts, concurrent updates and late reads",
    );
  } finally {
    await context.close();
  }
}
