# arrakit/no-ui-io

Keep timers, DOM and network calls outside views. Call an adapter from a feature operation.

| Avoid | Prefer |
|---|---|
| `window.fetch("/orders")` | `await orders.list()` |

Use named imports from `@arrakit/core` in the UI. Keep `readJson` and namespace imports in adapters to keep transport code out of views.

The rule covers every `.tsx` file in a feature, its `ui/` folder and `shared/ui`. Tests are exempt. There are no other exemptions within these paths. No automatic fix. Moving effects, IO or explanatory text requires a semantic decision.

[Evidence](../decisions/0001-foundation.md#react) · [fixtures](../../tooling/tests/lint.test.js). The exact ESLint scope and exceptions are Arrakit decisions.
