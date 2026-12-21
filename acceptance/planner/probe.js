import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const spec = JSON.parse(readFileSync(new URL("./contract.json", import.meta.url), "utf8"));
const { controls, messages, reference, quantity } = spec;
const button = (page, name) => page.getByRole("button", { name: controls[name], exact: true });
const input = (page, name) => page.getByLabel(controls[name], { exact: true });
const message = (page, name) => page.getByText(messages[name], { exact: true });

async function readInvoices(reader) {
  return reader.evaluate(
    ({ database, store }) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open(database);
        open.onupgradeneeded = () => open.transaction.abort();
        open.onerror = () => reject(new Error("Missing or unavailable database " + database));
        open.onsuccess = () => {
          const db = open.result;
          try {
            const tx = db.transaction(store, "readonly");
            const rows = tx.objectStore(store).getAll();
            tx.oncomplete = () => resolve(rows.result);
            tx.onabort = () => reject(new Error("Could not read " + store));
          } catch (error) {
            reject(error);
          } finally {
            db.close();
          }
        };
      }),
    spec.storage,
  );
}

function checkCommit(rows, originals, version, totalCents) {
  const others = rows.filter((row) => row.reference !== reference);
  assert.deepEqual(others, originals, "Unrelated invoices changed");
  const matches = rows.filter((row) => row.reference === reference);
  assert.equal(matches.length, 1, "Expected exactly one persisted invoice for " + reference);
  const observed = Object.fromEntries(spec.storage.fields.map((key) => [key, matches[0][key]]));
  assert.deepEqual(observed, { reference, totalCents, version });
  return observed;
}

async function checkDraft(page, cents) {
  assert.equal(Number(await input(page, "quantity").inputValue()), quantity, "Unexpected quantity");
  const price = await input(page, "price").inputValue();
  assert.equal(Number(price), cents / 100, "Unexpected unit price " + price);
  assert.equal(await message(page, "success").isVisible(), false, "Misleading success");
}

async function waitForCommit(page) {
  await message(page, "success").waitFor();
  await button(page, "save").waitFor({ state: "hidden" });
}

async function openDraft(page, cents) {
  await button(page, "edit").click();
  await input(page, "price").waitFor();
  await checkDraft(page, cents);
}

async function abortNextWrite(page) {
  return page.evaluateHandle(({ database, store }) => {
    const state = { aborted: false };
    const prototype = IDBObjectStore.prototype;
    const methods = ["put", "add"];
    const originals = new Map(methods.map((key) => [key, prototype[key]]));
    for (const [key, write] of originals) {
      prototype[key] = function (...args) {
        const request = write.apply(this, args);
        if (this.name === store && this.transaction.db.name === database) {
          for (const method of methods) prototype[method] = originals.get(method);
          this.transaction.abort();
          state.aborted = true;
        }
        return request;
      };
    }
    return state;
  }, spec.storage);
}

export async function probe({ page, context, baseURL }) {
  const results = [];
  const target = new URL(spec.path, baseURL).href;
  const reader = await context.newPage();
  let second;
  const scenario = async (id, run) => {
    const { action, expected } = spec.scenarios.find((item) => item.id === id);
    try {
      const observed = await run();
      results.push({ id, action, expected, observed, verdict: "passed" });
    } catch (cause) {
      const error = new Error(id + ": " + cause.message, { cause });
      results.push({ id, action, expected, observed: cause.message, verdict: "failed" });
      error.results = results;
      throw error;
    }
  };

  try {
    let originals;
    await scenario("duplicate-save", async () => {
      const blank = new URL("/" + randomUUID(), target).href;
      await reader.route(blank, (route) =>
        route.fulfill({ contentType: "text/html", body: "<title>Storage observer</title>" }),
      );
      await reader.goto(blank);
      assert.equal(await reader.title(), "Storage observer");
      await page.goto(target);
      await button(page, "create").click({ trial: true });
      originals = await readInvoices(reader);
      assert.ok(!originals.some((row) => row.reference === reference), "Dirty test data");
      await button(page, "create").click();
      await input(page, "reference").fill(reference);
      await input(page, "quantity").fill(String(quantity));
      await input(page, "price").fill("12.34");
      await button(page, "save").dblclick();
      await waitForCommit(page);
      checkCommit(await readInvoices(reader), originals, 1, 3702);
      await page.reload();
      await openDraft(page, 1234);
      return checkCommit(await readInvoices(reader), originals, 1, 3702);
    });

    await scenario("stale-edit", async () => {
      second = await context.newPage();
      await second.goto(target);
      await openDraft(second, 1234);
      await input(second, "price").fill("99.99");
      await input(page, "price").fill("25.20");
      await button(page, "save").click();
      await waitForCommit(page);
      const committed = await readInvoices(reader);
      const observed = checkCommit(committed, originals, 2, 7560);
      await button(second, "save").click();
      await message(second, "conflict").waitFor();
      await checkDraft(second, 9999);
      assert.deepEqual(await readInvoices(reader), committed, "Stale edit changed storage");
      return observed;
    });

    await scenario("abort-retry", async () => {
      await page.reload();
      await openDraft(page, 2520);
      await input(page, "price").fill("7.15");
      const before = await readInvoices(reader);
      const fault = await abortNextWrite(page);
      await button(page, "save").click();
      await message(page, "failed").waitFor();
      assert.equal((await fault.jsonValue()).aborted, true, "Fault was not exercised");
      await checkDraft(page, 715);
      assert.deepEqual(await readInvoices(reader), before, "Aborted write changed storage");
      await button(page, "save").press("Enter");
      await waitForCommit(page);
      assert.equal(await message(page, "failed").isVisible(), false, "Stale error");
      checkCommit(await readInvoices(reader), originals, 3, 2145);
      await page.reload();
      await openDraft(page, 715);
      return checkCommit(await readInvoices(reader), originals, 3, 2145);
    });
    assert.deepEqual(
      results.map(({ id }) => id),
      spec.scenarios.map(({ id }) => id),
    );
    return results;
  } finally {
    await second?.close();
    await reader.close();
  }
}
