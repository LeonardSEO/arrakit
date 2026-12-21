import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { probe } from "./probe.js";

const baseURL = "http://127.0.0.1:31900";
const fakeSuccess = `
<button id="create" disabled>New invoice</button>
<form hidden>
  <label>Invoice reference<input></label>
  <label>Quantity<input></label>
  <label>Unit price<input></label>
  <button type="button" id="save">Save invoice</button>
</form>
<p role="status"></p>
<script>
  const open = indexedDB.open("arrakit-planner");
  open.onupgradeneeded = () => open.result.createObjectStore("invoices");
  open.onsuccess = () => {
    open.result.close();
    document.querySelector("#create").disabled = false;
  };
  document.querySelector("#create").onclick = () => document.forms[0].hidden = false;
  document.querySelector("#save").onclick = () => {
    document.forms[0].hidden = true;
    document.querySelector("p").textContent = "Invoice saved.";
  };
</script>`;

test("a success message without a write passes a superficial check and fails the contract", async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    context.setDefaultTimeout(5000);
    const page = await context.newPage();
    await page.route(baseURL + "/invoices", (route) =>
      route.fulfill({ contentType: "text/html", body: fakeSuccess }),
    );
    await assert.rejects(probe({ page, context, baseURL }), (error) => {
      assert.match(
        error.message,
        /^duplicate-save: Expected exactly one persisted invoice for INV-4821/,
      );
      assert.equal(error.results.length, 1);
      assert.equal(error.results[0].verdict, "failed");
      return true;
    });
    assert.ok(await page.getByText("Invoice saved.", { exact: true }).isVisible());
  } finally {
    await browser.close();
  }
});
