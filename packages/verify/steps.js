import assert from "node:assert/strict";

const stateChecks = new Set(["enabled", "focused", "valid", "value", "checked", "count", "stored"]);

export async function runStep(page, id, step) {
  if (!stateChecks.has(step[0])) return perform(page, id, step);
  const deadline = Date.now() + 5000;
  for (;;) {
    const observed = await perform(page, id, step);
    if (matches(step, observed) || Date.now() >= deadline) return observed;
    await page.waitForTimeout(50);
  }
}

function matches(step, observed) {
  try {
    assertObserved(step, observed);
    return true;
  } catch {
    return false;
  }
}

export async function alreadyTrue(page, id, step) {
  const [op, a] = step;
  const text = page.getByText(a, { exact: true });
  if (op === "expect") return (await text.count()) === 1 && (await text.isVisible());
  if (op === "hidden") return !(await text.first().isVisible());
  if (op === "url") return new URL(page.url()).pathname === a;
  if (!["count", "stored"].includes(op)) {
    const target =
      op === "enabled"
        ? page.getByRole("button", { name: a, exact: true })
        : page.getByLabel(a, { exact: true });
    if ((await target.count()) !== 1) return false;
  }
  return matches(step, await perform(page, id, step));
}

async function perform(page, id, [op, a, b]) {
  const exact = { exact: true };
  const label = () => page.getByLabel(a, exact);
  const text = () => page.getByText(a, exact);
  switch (op) {
    case "expect":
      await text().waitFor({ state: "visible" });
      return text().innerText();
    case "hidden":
      await text().waitFor({ state: "hidden" });
      return "hidden";
    case "enabled":
      return page.getByRole("button", { name: a, exact: true }).isEnabled();
    case "focused":
      return label().evaluate((el) => document.activeElement === el);
    case "valid":
      return label().evaluate((el) => el.validity.valid);
    case "value":
      return label().inputValue();
    case "url":
      await page.waitForURL(new URL(a, page.url()).href);
      return new URL(page.url()).pathname;
    case "fill":
      await label().fill(b);
      return label().inputValue();
    case "press":
      return label().press(b);
    case "click":
      return text().click();
    case "checked":
      return label().isChecked();
    case "reload":
      await page.reload();
      return page.getByRole("heading", { level: 1 }).first().waitFor();
    case "count":
      return page.getByRole(a).count();
    case "stored":
      return page.evaluate((k) => localStorage.getItem(k), id);
    case "failWrite":
      return page.evaluate(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function () {
          Storage.prototype.setItem = original;
          throw new Error("Simulated quota error");
        };
      });
    case "corrupt":
      return page.evaluate((k) => localStorage.setItem(k, "{"), id);
    case "clear":
      return page.evaluate((k) => localStorage.removeItem(k), id);
    default:
      throw Error("Unknown verification step " + op);
  }
}

export function assertObserved([op, a, b], observed) {
  if (["enabled", "checked", "valid", "value", "count"].includes(op)) assert.equal(observed, b);
  if (op === "stored" || op === "url") assert.equal(observed, a);
  if (op === "focused") assert.equal(observed, true, "Expected focus on " + a);
}

export async function inspectControls(page, steps, log) {
  const controls = await page
    .locator(
      "main :is(button,input:not([type=hidden]),textarea,select,[role=button],[role=checkbox],[role=switch],[role=combobox],[contenteditable=true]):visible",
    )
    .evaluateAll((nodes) =>
      nodes.map(
        (el) =>
          el.getAttribute("aria-label") ||
          el.labels?.[0]?.innerText.trim() ||
          el.innerText.trim() ||
          "(unnamed)",
      ),
    );
  const actions = new Set(
    steps.filter(([op]) => ["click", "press", "fill"].includes(op)).map(([, name]) => name),
  );
  log.unmatchedControlHints = [
    ...new Set([...log.unmatchedControlHints, ...controls.filter((name) => !actions.has(name))]),
  ];
  return controls.length;
}
