# arrakit/no-ui-io

Keep timers, DOM and network calls outside views. Call an adapter from a feature operation.

| Avoid | Prefer |
|---|---|
| `window.fetch("/orders")` | `await orders.list()` |

The rule covers every `.tsx` file in a feature, its `ui/` folder and `shared/ui`. Tests are exempt. There are no other exemptions within these paths. No automatic fix. Moving effects, IO or explanatory text requires a semantic decision.
