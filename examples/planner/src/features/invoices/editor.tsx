import { useState } from "react";
import { customers } from "../customers";
import { products } from "../products";
import { money } from "../../shared/money";
import { change } from "./owner";
import {
  statuses,
  subtotal,
  total,
  valid,
  type Draft,
  type Invoice,
  type Line,
} from "./domain/invoice";

function line(product = Object.keys(products)[0] ?? ""): Line {
  return { product, quantity: "1", price: ((products[product] ?? 0) / 100).toFixed(2) };
}

export function Editor({
  previous,
  close,
}: {
  previous: Invoice | undefined;
  close: (notice: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(
    previous ?? { reference: "", customer: customers[0] ?? "", status: "Draft", lines: [line()] },
  );
  const [error, setError] = useState("");
  const [confirming, confirm] = useState(false);
  type Action = "save" | "pay" | "delete";
  const [pending, setPending] = useState<Action | null>(null);
  function patch(index: number, value: Partial<Line>) {
    setDraft({
      ...draft,
      lines: draft.lines.map((item, i) => (index === i ? { ...item, ...value } : item)),
    });
  }
  function submit(action: Action) {
    const remove = action === "delete";
    if (pending) return;
    if (!remove && !valid(draft)) {
      setError(
        "Use a letter or digit followed by letters, digits or hyphens. Enter positive whole quantities up to 9999 and prices up to 999999.99.",
      );
      return;
    }
    setError("");
    setPending(action);
    const next = action === "pay" ? { ...draft, status: "Paid" } : draft;
    change(
      remove && previous ? { kind: "delete", previous } : { kind: "save", draft: next, previous },
    )
      .then((result) => {
        if (result === "saved") close(remove ? "Invoice deleted." : "Invoice saved.");
        else {
          setPending(null);
          setError(
            result === "duplicate"
              ? "That reference already exists."
              : "Invoice changed in another tab.",
          );
        }
      })
      .catch(() => {
        setPending(null);
        setError(
          remove ? "Could not delete invoice. Try again." : "Could not save invoice. Try again.",
        );
      });
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit("save");
      }}
    >
      <fieldset disabled={pending !== null}>
        <div className="title">
          <h1>{previous ? "Edit " + previous.reference : "New invoice"}</h1>
          <button type="button" onClick={() => close("")}>
            Cancel
          </button>
        </div>
        <div className="paper">
          <div className="details">
            <label>
              Invoice reference
              <input
                autoFocus
                required
                maxLength={32}
                placeholder="INV-5000"
                value={draft.reference}
                onChange={(event) =>
                  setDraft({ ...draft, reference: event.target.value.toUpperCase() })
                }
              />
            </label>
            <label>
              Customer
              <select
                value={draft.customer}
                onChange={(event) => setDraft({ ...draft, customer: event.target.value })}
              >
                {customers.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={pending === "pay" ? "Paid" : draft.status}
                onChange={(event) => setDraft({ ...draft, status: event.target.value })}
              >
                {statuses.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          </div>
          <h2>Items</h2>
          {draft.lines.map((item, i) => (
            <div className="item" key={i}>
              <label>
                Product
                <select
                  value={item.product}
                  onChange={(event) =>
                    patch(i, { ...line(event.target.value), quantity: item.quantity })
                  }
                >
                  {Object.keys(products).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                Quantity
                <input
                  required
                  inputMode="numeric"
                  maxLength={4}
                  value={item.quantity}
                  onChange={(event) => patch(i, { quantity: event.target.value })}
                />
              </label>
              <label>
                Unit price
                <input
                  required
                  inputMode="decimal"
                  maxLength={9}
                  value={item.price}
                  onChange={(event) => patch(i, { price: event.target.value.replace(",", ".") })}
                />
              </label>
              <strong>{money(subtotal(item))}</strong>
              {draft.lines.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, lines: draft.lines.filter((_, index) => index !== i) })
                  }
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            disabled={draft.lines.length === 20}
            onClick={() => setDraft({ ...draft, lines: [...draft.lines, line()] })}
          >
            Add item
          </button>
          <div className="balance">
            Total <strong>{money(total(draft.lines))}</strong>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="foot">
          <button className="primary" type="submit">
            {pending ? "Updating…" : "Save invoice"}
          </button>
          {previous === draft && draft.status === "Sent" && !confirming && (
            <button type="button" onClick={() => submit("pay")}>
              Mark as paid
            </button>
          )}
          {previous &&
            (confirming ? (
              <>
                <button className="danger" type="button" onClick={() => submit("delete")}>
                  Confirm deletion
                </button>
                <button type="button" onClick={() => confirm(false)}>
                  Keep
                </button>
              </>
            ) : (
              <button className="danger" type="button" onClick={() => confirm(true)}>
                Delete invoice
              </button>
            ))}
        </div>
      </fieldset>
    </form>
  );
}
