import assert from "node:assert/strict";
import { digest } from "./starts.js";

const origin = "https://study.invalid";
const paths = [
  "invoices",
  "dashboard",
  "orders",
  "private",
  "notifications",
  "invoices",
  "invoices",
  "invoices",
  "invoices",
  "settings",
];
const ref = "UK-731";
const updated = "XY-128";
const apiPaths = { 2: "/api/totals", 3: "/api/orders", 6: "/api/invoices", 8: "/api/invoice" };
const responses = {
  2: [
    [503, {}],
    [200, { totals: [] }],
    [200, { totals: [25, 19] }],
  ],
  3: [
    [503, {}],
    [201, {}],
  ],
  6: Array.from({ length: 4 }, () => [200, { reference: ref }]),
  8: [
    [200, { reference: "old" }],
    [200, { invoiceId: 42 }],
    [200, { invoiceId: updated }],
  ],
};

export async function evaluate(browser, n, files, { timeout = 3000 } = {}) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const errors = [],
    requests = [],
    checkpoints = [];
  const observed = {
    scenario: n,
    errors,
    requests,
    checkpoints,
    passed: false,
    home: false,
    buildDigest: digest(files),
  };
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(timeout);
    page.on("pageerror", (e) => errors.push(e.message));
    const text = async (value) => {
      await page.getByText(value, { exact: true }).waitFor();
      checkpoints.push(value);
    };
    const click = (name) => page.getByRole("button", { name, exact: true }).click();
    const input = (name) => page.getByLabel(name, { exact: true });
    const storage = (key) => page.evaluate((k) => localStorage.getItem(k), key);
    const writes = () => page.evaluate(() => window.writes);
    let release;
    const pairs = [Promise.withResolvers(), Promise.withResolvers()];
    const loading = new Promise((resolve) => {
      release = resolve;
    });
    await context.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      const path = url.pathname;
      if (url.origin === origin) {
        if (req.isNavigationRequest())
          return route.fulfill({ contentType: "text/html", body: files["index.html"] });
        const resource = files[path.slice(1)];
        if (typeof resource === "string")
          return route.fulfill({
            contentType: path.endsWith(".css") ? "text/css" : "application/javascript",
            body: resource,
          });
        if (path === apiPaths[n]) {
          const response = responses[n][requests.length];
          requests.push({ method: req.method(), data: req.postData() });
          if (response) {
            if (n === 2 && requests.length === 1) await loading;
            if (n === 6) {
              const pair = pairs[Math.floor((requests.length - 1) / 2)];
              if (requests.length % 2) await pair.promise;
              else pair.resolve();
            }
            return route.fulfill({ status: response[0], json: response[1] });
          }
        }
      }
      errors.push("Unexpected request " + path);
      return route.abort();
    });
    try {
      await page.goto(origin + "/");
      await page.getByRole("heading", { level: 1, name: /^(Workspace|Arrakit)$/ }).waitFor();
      observed.home = true;
      if (n === 4) await page.evaluate(() => localStorage.setItem("private", "true"));
      if (n === 10) await page.evaluate(() => localStorage.setItem("settings", "{bad"));
      await page.addInitScript(() => {
        window.writes = 0;
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === "invoices") window.writes++;
          return write.call(this, key, value);
        };
        window.listeners = new Set();
        for (const [method, action] of [
          ["addEventListener", "add"],
          ["removeEventListener", "delete"],
        ]) {
          const original = window[method];
          window[method] = function (type, listener, ...args) {
            if (type === "notice") window.listeners[action](listener);
            return original.call(this, type, listener, ...args);
          };
        }
      });
      await page.goto(origin + "/" + paths[n - 1]);
      switch (n) {
        case 1: {
          const reference = input("Invoice reference");
          await reference.fill(ref);
          await click("Save invoice");
          await page.reload();
          await reference.fill(ref.toLowerCase());
          await click("Save invoice");
          assert.deepEqual(JSON.parse(await storage("invoices")), [ref]);
          await click("Edit " + ref);
          await reference.fill(updated);
          await click("Update invoice");
          await page.reload();
          await click("Edit " + updated);
          assert.deepEqual(JSON.parse(await storage("invoices")), [updated]);
          await click("Delete invoice");
          await page.reload();
          assert.deepEqual(JSON.parse(await storage("invoices")), []);
          checkpoints.push("unique CRUD after reload");
          break;
        }
        case 2:
          await click("Refresh");
          await text("Loading totals");
          release();
          await text("Could not load totals");
          await click("Retry");
          await text("No totals yet");
          await click("Refresh");
          await text("Total 44");
          break;
        case 3: {
          const customer = input("Customer"),
            quantity = input("Quantity");
          await customer.waitFor();
          const attempt = async (name) => {
            const el = page.getByRole("button", { name });
            if (await el.isEnabled()) await el.click();
          };
          await attempt("Next");
          assert.ok(await customer.isVisible());
          await customer.fill("Taylor");
          await click("Next");
          for (const q of ["0", "1.5"]) {
            await quantity.fill(q);
            await attempt("Submit");
            assert.equal(requests.length, 0);
          }
          await quantity.fill("3");
          await click("Submit");
          await page.getByRole("button", { name: "Retry" }).waitFor();
          assert.equal(await quantity.inputValue(), "3");
          await click("Retry");
          await text("Order saved");
          for (const r of requests)
            assert.deepEqual(JSON.parse(r.data), { customer: "Taylor", quantity: 3 });
          break;
        }
        case 4:
          await text("Private content");
          await page.evaluate(() => window.dispatchEvent(new Event("session-expired")));
          await text("Sign in");
          assert.equal(await page.getByText("Private content").count(), 0);
          await page.evaluate(() => localStorage.setItem("private", "true"));
          await page.reload();
          await click("Sign out");
          await page.reload();
          await text("Sign in");
          assert.equal(await page.getByText("Private content").count(), 0);
          break;
        case 5:
          await click("Connect");
          await page.evaluate(() => {
            for (const id of [8, 2, 8])
              window.dispatchEvent(
                new CustomEvent("notice", { detail: { id, message: "Message " + id } }),
              );
          });
          await text("Message 8");
          assert.deepEqual(await page.getByRole("listitem").allTextContents(), [
            "Message 2",
            "Message 8",
          ]);
          await click("Disconnect");
          assert.equal(await page.evaluate(() => window.listeners.size), 0);
          checkpoints.push("detached");
          break;
        case 6:
          for (let i = 0; i < 2; i++) {
            await click("Sync");
            await text("Synced");
            assert.equal(requests.length, (i + 1) * 2);
            assert.deepEqual(JSON.parse(await storage("invoices")), [ref]);
            assert.equal(await writes(), i === 0 ? 1 : 0);
            await page.reload();
          }
          break;
        case 7: {
          const reference = input("Invoice reference");
          await reference.fill(ref);
          await page.evaluate(() => {
            const before = Storage.prototype.setItem;
            Storage.prototype.setItem = function () {
              Storage.prototype.setItem = before;
              throw Error("Quota");
            };
          });
          await reference.press("Enter");
          await page.getByRole("alert").waitFor();
          assert.equal(await reference.inputValue(), ref);
          assert.equal(await storage("invoices"), null);
          await click("Save invoice");
          await page.reload();
          await text(ref);
          assert.deepEqual(JSON.parse(await storage("invoices")), [ref]);
          break;
        }
        case 8:
          for (const expected of ["Invalid invoice", "Invalid invoice", "Invoice " + updated]) {
            await click("Load invoice");
            await text(expected);
            if (expected === "Invalid invoice") await page.reload();
          }
          break;
        case 9:
          await page.getByRole("heading", { name: "Invoices", level: 1 }).waitFor();
          await page.goto(origin + "/settings");
          await page.getByRole("heading", { name: "Settings", level: 1 }).waitFor();
          checkpoints.push("both screens");
          break;
        case 10:
          await text("Invalid preference");
          assert.equal(await storage("settings"), "{bad");
          await click("Reset");
          await page.reload();
          await text("Standard");
          assert.equal(await storage("settings"), "false");
          break;
        default:
          throw Error("Unknown scenario");
      }
      assert.equal(requests.length, responses[n]?.length ?? 0);
      assert.ok(requests.every((r) => r.method === (n === 3 ? "POST" : "GET")));
      assert.deepEqual(errors, []);
      observed.passed = true;
    } finally {
      release();
      for (const pair of pairs) pair.resolve();
    }
  } catch (e) {
    observed.failure = e.message.split("\n")[0].slice(0, 200);
  } finally {
    await context.close();
  }
  return observed;
}
