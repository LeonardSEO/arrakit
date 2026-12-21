import { contracts } from "./contracts.js";
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";

const server = await preview({
  root: import.meta.dirname,
  preview: { port: 0, host: "127.0.0.1" },
});
let browser;
try {
  browser = await chromium.launch();
  await contracts(browser, server.resolvedUrls.local[0]);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(5000);
  const url = new URL("/invoices", server.resolvedUrls.local[0]).href;
  const button = (name) => page.getByRole("button", { name, exact: true });
  const status = page.getByRole("combobox", { name: "Status", exact: true });
  await page.goto(url);
  await status.selectOption("Paid");
  assert.equal(await page.getByRole("button", { name: /^Edit INV/ }).count(), 5);
  await status.selectOption("Sent");
  await button("Edit INV-4812").press("Enter");
  await context.setOffline(true);
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = original;
      const request = original.apply(this, args);
      this.transaction.abort();
      return request;
    };
  });
  await button("Mark as paid").press("Enter");
  await page.getByText("Could not save invoice. Try again.").waitFor();
  assert.equal(await status.inputValue(), "Sent");
  await button("Mark as paid").press("Enter");
  await page.getByText("Invoice saved.").waitFor();
  await context.setOffline(false);
  await page.reload();
  await button("Edit INV-4812").click();
  assert.equal(await status.inputValue(), "Paid");
  const second = await browser.newPage();
  await second.goto(url);
  await second.getByRole("button", { name: "Edit INV-4812" }).click();
  assert.equal(
    await second.getByRole("combobox", { name: "Status", exact: true }).inputValue(),
    "Sent",
  );
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("arrakit-planner");
        request.onerror = () => reject(Error("Could not inject corrupt data"));
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("invoices", "readwrite");
          tx.objectStore("invoices").add({
            reference: "CORRUPT",
            version: 1,
            totalCents: "invalid",
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(Error("Failed to inject invalid row"));
        };
      }),
  );
  await page.reload();
  await page.getByRole("alert").filter({ hasText: "Cannot read invoices." }).waitFor();
  assert.equal(await button("New invoice").count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS payment rollback and offline retry, profile separation, invalid row rejection");
} finally {
  await browser?.close();
  await server.close();
}
