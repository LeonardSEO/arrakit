import { ledger, buildClient } from "./server.mjs";
import { once } from "node:events";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

execFileSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "--noEmit", "-p", "examples/ledger"],
  { stdio: "inherit" },
);
await buildClient();
const dir = mkdtempSync(join(tmpdir(), "ledger-"));
const path = join(dir, "test.sqlite");
const { server, provision } = ledger(path);
const browser = await chromium.launch();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const endpoint = url + "/api/invoices";
async function login(key) {
  const page = await (await browser.newContext()).newPage();
  page.setDefaultTimeout(5000);
  await page.goto(url + "/invoices");
  await page.getByLabel("Access key").fill(key);
  await page.getByText("Sign in").click();
  await page.getByText("New invoice").waitFor();
  return page;
}
const headers = async (page) => ({
  origin: url,
  "x-ledger-page": await page.locator("meta[name=session]").getAttribute("content"),
});
const post = async (page, data) =>
  page.request.post(endpoint, { data, headers: await headers(page) });
const list = async (page) =>
  (await page.request.get(endpoint, { headers: await headers(page) })).json();
try {
  assert.equal((await fetch(endpoint)).status, 401);
  const key = provision();
  const a = await login(key),
    b = await login(key),
    other = await login(provision());
  await a.getByText("New invoice").click();
  await a.getByLabel("Invoice reference").fill("SYNC-1");
  await a.getByText("Save invoice").click();
  await a.getByText("Invoice saved.").waitFor();
  await b.reload();
  await b.getByText("SYNC-1", { exact: true }).waitFor();
  const [record] = await list(b);
  assert.equal(record.version, 1);
  assert.deepEqual(await list(other), []);
  assert.equal((await post(other, { kind: "delete", previous: record })).status(), 409);
  assert.equal((await post(a, { kind: "save", draft: record })).status(), 409);
  assert.equal((await post(a, { kind: "save", draft: { ...record, lines: [] } })).status(), 400);
  assert.equal(
    (
      await a.request.post(endpoint, { data: {}, headers: { origin: "https://other.invalid" } })
    ).status(),
    403,
  );
  const update = { kind: "save", draft: { ...record, status: "Paid" }, previous: record };
  const results = await Promise.all([post(a, update), post(b, update)]);
  assert.deepEqual(results.map((r) => r.status()).sort(), [200, 409]);
  assert.equal((await list(a))[0].version, 2);
  const tab = await a.context().newPage();
  await tab.goto(url + "/invoices");
  await tab.getByText("New invoice").click();
  await tab.getByLabel("Invoice reference").fill("STALE");
  await a.getByText("Sign out").click();
  await a.getByText("Sign in").waitFor();
  assert.equal((await a.request.get(endpoint)).status(), 401);
  assert.equal((await list(b))[0].status, "Paid");
  await a.getByLabel("Access key").fill(provision());
  await a.getByText("Sign in").click();
  await a.getByText("New invoice").waitFor();
  const rejected = tab.waitForResponse(endpoint);
  await tab.getByText("Save invoice").click();
  assert.equal((await rejected).status(), 403);
  assert.deepEqual(await list(a), []);
  console.log(
    "PASS access, separate sessions, synchronization on reload, isolation, duplicate detection, validation, origin, optimistic concurrency and logout",
  );
} finally {
  await browser.close();
  server.close();
  await once(server, "close");
  rmSync(dir, { recursive: true, force: true });
}
