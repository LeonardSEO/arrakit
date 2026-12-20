# arrakit/no-ui-io

Keep timers, DOM and network calls outside views. Call an adapter from a feature operation.

| Avoid | Prefer |
|---|---|
| `window.fetch("/orders")` | `await orders.list()` |

No exemptions within the configured UI paths. No automatic fix. Moving effects, IO or explanatory text requires a semantic decision.

[Evidence](../decisions/0001-foundation.md#react) · [fixtures](../../tooling/tests/lint.test.js). The exact ESLint scope and exceptions are Arrakit decisions.
