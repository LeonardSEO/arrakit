import { it, expect } from "vitest";
import { requestOwner } from "../../packages/core/index.js";

type Policy = typeof requestOwner;
function check(policy: Policy) {
  let traces = 0;
  function walk(prefix: string[], pending: string[], remaining: string[], mayCancel: boolean) {
    if (!pending.length && !remaining.length) {
      traces++;
      const model = policy();
      const tokens = new Map<string, AbortSignal>();
      let winner: string | undefined;
      for (const action of prefix) {
        const name = action.slice(1);
        if (action.startsWith("+")) {
          tokens.set(name, model.begin());
          winner = name;
        } else if (action === "cancel") {
          model.cancel();
          for (const token of tokens.values()) expect(token.aborted).toBe(true);
          winner = undefined;
        } else {
          const token = tokens.get(name);
          if (!token) throw Error("missing begin");
          if (model.finish(token) !== (winner === name))
            throw Error("stale publication " + prefix.join(" "));
          expect(model.finish(token)).toBe(false);
          tokens.delete(name);
          if (winner === name) winner = undefined;
        }
      }
      return;
    }
    const next = remaining[0];
    if (next) walk([...prefix, "+" + next], [...pending, next], remaining.slice(1), mayCancel);
    for (const id of pending)
      walk(
        [...prefix, "-" + id],
        pending.filter((x) => x !== id),
        remaining,
        mayCancel,
      );
    if (pending.length && mayCancel) walk([...prefix, "cancel"], pending, remaining, false);
  }
  walk([], [], ["A", "B", "C"], true);
  return traces;
}

it("bounded replay rejects a stale result even after the winner has completed", () => {
  expect(check(requestOwner)).toBeGreaterThan(15);
  expect(() =>
    check(() => {
      const live = new Set<AbortController>();
      return {
        begin() {
          const c = new AbortController();
          live.add(c);
          return c.signal;
        },
        finish(signal) {
          const c = [...live].find((item) => item.signal === signal);
          return c !== undefined && live.delete(c);
        },
        cancel() {
          for (const c of live) c.abort();
          live.clear();
        },
      };
    }),
  ).toThrow(/stale publication/);
});

it("owners are isolated, cancellation is idempotent and subsequent loads work", () => {
  const a = requestOwner(),
    b = requestOwner();
  const token = a.begin(),
    other = b.begin();
  expect(b.finish(token)).toBe(false);
  a.cancel();
  a.cancel();
  expect(token.aborted).toBe(true);
  expect(other.aborted).toBe(false);
  expect(b.finish(other)).toBe(true);
  expect(a.finish(a.begin())).toBe(true);
});

import { saveInvoice, deleteInvoice, readInvoices } from "../fixtures/invoices/owner";
it("corrupt, duplicate and unreadable invoices never get silently overwritten", () => {
  for (const data of [
    "null",
    "[5]",
    '["a","A"]',
    '[""]',
    '["*"]',
    "[null]",
    '["OK","*"]',
    "not-json",
  ]) {
    localStorage.setItem("invoices", data);
    expect(readInvoices()).toBeNull();
    expect(saveInvoice("INV-1")).toEqual({ kind: "unavailable" });
    expect(deleteInvoice("A")).toEqual({ kind: "unavailable" });
    expect(localStorage.getItem("invoices")).toBe(data);
  }
  localStorage.clear();
});
it("validates the full reference, reports failed persistence and preserves the previous list", () => {
  localStorage.clear();
  for (const key of ["", "*a", "a*", "A".repeat(41), "a b"])
    expect(saveInvoice(key)).toEqual({ kind: "invalid" });
  const name = "Z9-".repeat(13) + "X";
  expect(saveInvoice(" " + name + " ")).toEqual({ kind: "saved", invoices: [name] });
  expect(saveInvoice(name, name)).toEqual({ kind: "saved", invoices: [name] });
  expect(saveInvoice("NEW", "missing")).toEqual({ kind: "stale", invoices: [name] });
  expect(saveInvoice(name.toLowerCase())).toEqual({ kind: "duplicate", invoices: [name] });
  expect(deleteInvoice("missing")).toEqual({ kind: "deleted", invoices: [name] });
  const write = Storage.prototype.setItem;
  try {
    Storage.prototype.setItem = () => {
      throw Error("quota");
    };
    expect(deleteInvoice("absent")).toEqual({ kind: "deleted", invoices: [name] });
    expect(saveInvoice("NEXT")).toEqual({ kind: "failed" });
    expect(deleteInvoice(name)).toEqual({ kind: "failed" });
    expect(readInvoices()).toEqual([name]);
  } finally {
    Storage.prototype.setItem = write;
    localStorage.clear();
  }
});
