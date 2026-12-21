import { it, expect, vi } from "vitest";
import * as fc from "fast-check";
import { discover } from "../../packages/core/index.js";
import { saveInvoice, readInvoices, deleteInvoice } from "../fixtures/invoices/owner";
import { render, cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/dom";
import { createElement } from "react";
import Settings from "../fixtures/settings/view";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

it("discovers deterministic, immutable metadata and loads only the chosen view", async () => {
  const b = vi.fn(async () => 2),
    a = vi.fn(async () => 1);
  const items = discover(
    { "b/entrypoint.ts": { title: "B" }, "a/entrypoint.ts": { title: "A" } },
    { "a/view.tsx": a, "b/view.tsx": b },
  );
  expect(items.map((x) => [x.id, x.title])).toEqual([
    ["a", "A"],
    ["b", "B"],
  ]);
  expect(Object.isFrozen(items) && items.every(Object.isFrozen)).toBe(true);
  expect(a).not.toHaveBeenCalled();
  expect(await items[0]?.load()).toBe(1);
  expect(b).not.toHaveBeenCalled();
  expect(discover({}, {})).toEqual([]);
});
it("rejects duplicate IDs, missing metadata, invalid IDs and orphan views", () => {
  const entry = { title: "Value" },
    view = async () => 0;
  expect(() =>
    discover({ "a/entrypoint.ts": entry, "b/a/entrypoint.ts": entry }, { "a/view.tsx": view }),
  ).toThrow(/duplicate/);
  expect(() => discover({ "a/entrypoint.ts": entry }, {})).toThrow(/view/);
  expect(() => discover({}, { "a/view.tsx": view })).toThrow(/entrypoint/);
  expect(() => discover({ "A/entrypoint.ts": entry }, {})).toThrow(/Invalid/);
  expect(() => discover({ "a/entrypoint.ts": { title: " " } }, { "a/view.tsx": view })).toThrow(
    /Add a title/,
  );
});
it("replaying a normalized invoice is idempotent", () => {
  fc.assert(
    fc.property(fc.stringMatching(/^[a-z0-9-]{1,40}$/), (key) => {
      localStorage.clear();
      expect(saveInvoice(" " + key + " ").kind).toBe("saved");
      expect(saveInvoice(key.toUpperCase()).kind).toBe("duplicate");
      expect(readInvoices()).toEqual([key]);
    }),
    { seed: 31, numRuns: 100 },
  );
});
it("cancel restores the saved selection", () => {
  localStorage.clear();
  const view = render(createElement(Settings));
  try {
    const input = view.getByRole("checkbox");
    fireEvent.click(input);
    fireEvent.click(view.getByText("Cancel"));
    expect(input).toHaveProperty("checked", false);
  } finally {
    cleanup();
  }
});
it("two concurrent response handlers do not duplicate an invoice", async () => {
  const server = setupServer(
    http.get("https://example.test/invoice", () => HttpResponse.text("INV-RACE")),
  );
  server.listen({ onUnhandledRequest: "error" });
  try {
    localStorage.clear();
    const results = await Promise.all(
      [0, 1].map(
        async () => saveInvoice(await (await fetch("https://example.test/invoice")).text()).kind,
      ),
    );
    expect(results.sort()).toEqual(["duplicate", "saved"]);
    expect(readInvoices()).toEqual(["INV-RACE"]);
  } finally {
    server.close();
  }
});
it("accepts multisegment slugs and rejects invalid affixes, title types and non-callable views", () => {
  const view = async () => 0;
  const entries = { "orders-2026/entrypoint.ts": { title: "Orders" } };
  const views = { "orders-2026/view.tsx": view };
  expect(() => discover({ "orders-2026/entrypoint.ts": null }, views)).toThrow(/Add a title/);
  expect(discover(entries, views)[0]?.id).toBe("orders-2026");
  for (const id of ["1a", "ax!", "a-c!", "a-", "a--b"])
    expect(() => discover({ [id + "/entrypoint.ts"]: { title: "X" } }, {})).toThrow(/Invalid/);
  expect(() => discover({ "orders-2026/entrypoint.ts": { title: 12 } }, views)).toThrow(
    /Add a title/,
  );
  expect(() => discover(entries, JSON.parse('{"orders-2026/view.tsx":1}'))).toThrow(/view/);
  expect(() =>
    discover(
      { "a/entrypoint.ts/b/entrypoint.ts": { title: "B" } },
      { "a/entrypoint.ts/b/view.tsx": view },
    ),
  ).not.toThrow();
});
it("rename rejects duplicate and stale references, repeated deletion preserves other invoices", () => {
  localStorage.clear();
  saveInvoice("A");
  saveInvoice("B");
  expect(saveInvoice("b", "A").kind).toBe("duplicate");
  expect(readInvoices()).toEqual(["A", "B"]);
  expect(saveInvoice("C", "A").kind).toBe("saved");
  expect(saveInvoice("D", "A").kind).toBe("stale");
  expect(readInvoices()).toEqual(["C", "B"]);
  expect(deleteInvoice("C").kind).toBe("deleted");
  expect(deleteInvoice("C").kind).toBe("deleted");
  expect(readInvoices()).toEqual(["B"]);
});

it("rejects non-string and duplicate references without overwriting invalid storage", () => {
  try {
    for (const raw of ["[123]", '["inv-1","INV-1"]']) {
      localStorage.setItem("invoices", raw);
      expect(readInvoices()).toBeNull();
      expect(saveInvoice("INV-2").kind).toBe("unavailable");
      expect(localStorage.getItem("invoices")).toBe(raw);
    }
  } finally {
    localStorage.clear();
  }
});
