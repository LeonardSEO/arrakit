import { afterEach, test, vi } from "vitest";
import assert from "node:assert/strict";
import { resource, readJson } from "../../packages/core/index.js";

afterEach(() => vi.restoreAllMocks());

test("one request serves two subscribers and only the latest can commit", async () => {
  const pending = [];
  const store = resource((signal) => new Promise((resolve) => pending.push({ signal, resolve })));
  const changes = [];
  const off = store.subscribe(() => changes.push(store.snapshot()));
  const other = store.subscribe(() => {});
  const first = store.refresh();
  assert.equal(store.refresh(), first);
  await Promise.resolve();
  assert.equal(pending.length, 1);
  const second = store.refresh(true);
  await Promise.resolve();
  assert.equal(pending[0].signal.aborted, true);
  pending[1].resolve("new");
  await second;
  pending[0].resolve("old");
  await first;
  assert.deepEqual(changes, [{ status: "ready", data: "new" }]);
  const last = store.refresh();
  await Promise.resolve();
  off();
  assert.equal(pending[2].signal.aborted, false);
  other();
  assert.equal(pending[2].signal.aborted, true);
  pending[2].resolve("ignored");
  await last;
  assert.equal(changes.length, 2);
});

test("GET retries temporary failures only and validates external responses", async () => {
  let calls = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    ++calls === 1 ? new Response(null, { status: 503 }) : Response.json({ name: "A" }),
  );
  const controller = new AbortController();
  const read = () => readJson("/test", (v) => v.name, controller.signal, 2);
  assert.equal(await read(), "A");
  assert.equal(calls, 2);
  await assert.rejects(
    readJson(
      "/test",
      () => {
        throw Error("bad payload");
      },
      controller.signal,
      3,
    ),
    /bad payload/,
  );
  assert.equal(calls, 3);
  controller.abort();
  await assert.rejects(read(), /abort/i);
  assert.equal(calls, 3);
  assert.throws(() => readJson("/test", String, controller.signal, 4), RangeError);
});

test("failed refresh cannot overwrite newer data and a new mount loads again", async () => {
  const pending = [];
  const store = resource(() => new Promise((resolve, reject) => pending.push({ resolve, reject })));
  const first = store.refresh();
  await Promise.resolve();
  const second = store.refresh(true);
  await Promise.resolve();
  pending[1].resolve("current");
  await second;
  pending[0].reject(Error("late"));
  await first;
  assert.deepEqual(store.snapshot(), { status: "ready", data: "current" });
  const off = store.subscribe(() => {});
  const update = store.refresh();
  await Promise.resolve();
  assert.equal(store.snapshot().status, "loading");
  pending[2].reject(Error("offline"));
  await update;
  assert.equal(store.snapshot().status, "error");
  off();
  const cleanup = store.subscribe(() => {});
  const next = store.refresh();
  await Promise.resolve();
  pending[3].resolve("restored");
  await next;
  assert.deepEqual(store.snapshot(), { status: "ready", data: "restored" });
  cleanup();
});

test("GET limits retries and cancellation interrupts backoff", async () => {
  let status = 400;
  const mock = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response(null, { status }));
  const c = new AbortController();
  const request = () => readJson("/orders", String, c.signal, 2);
  await assert.rejects(request(), /400/);
  assert.equal(mock.mock.calls.length, 1);
  status = 502;
  await assert.rejects(request(), /502/);
  assert.equal(mock.mock.calls.length, 3);
  const waiting = request();
  await new Promise((resolve) => setTimeout(resolve));
  c.abort();
  await assert.rejects(waiting, /abort/i);
  assert.equal(mock.mock.calls.length, 4);
});
