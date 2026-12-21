# arrakit/no-direct-use-effect

Keep direct React effects out of product code. Derive during render, handle an event or isolate synchronization in a reviewed adapter.

| Avoid | Prefer |
|---|---|
| `import { useEffect as sync } from "react"` | `const total = items.length` |

Each exception requires a specific file, API, owner, review reference and reason in [arrakit.adapters.json](../../arrakit.adapters.json). The list starts empty. For a real ResizeObserver adapter, a reviewable entry would be `{"rule":"arrakit/no-direct-use-effect","owner":"web","review":"PR-9","file":"platform/adapters/resize.ts","apis":["useEffect"],"reason":"Subscribe to ResizeObserver and release it on unmount"}`. Only direct calls qualify. Optional expires dates use YYYY-MM-DD and expire at midnight UTC. A review reference records provenance. The reviewer gate verifies approval separately. Refresh the effective catalog after independent review. No automatic fix. Moving effects, IO or explanatory text requires a semantic decision.

[Evidence](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=352s) · [fixtures](../../tooling/tests/lint.test.js). The exact ESLint scope and exceptions are Arrakit decisions.
