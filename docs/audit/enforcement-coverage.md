# Enforcement coverage

The [effective policy](../../research/rules/effective.json) records the active ESLint presets and compiler options. The [plugin](../../packages/eslint-plugin/index.js), [architecture audit](../../packages/architecture/index.js) and [production compiler gate](../../apps/web/vite.config.ts) cover complementary failure modes. Keep these controls independent of agent prompts.

## Regressions exercised

Run `node --test tooling/tests/architecture.test.js tooling/tests/enforce.test.js tooling/tests/lint.test.js tooling/tests/policy.test.js`. All 20 tests passed locally on Node 22.24.0. Before implementation, the targeted suite reproduced the missed public cycle, wildcard exposure, missed browser and React aliases and the absence of a narrow IndexedDB owner exception. Two new interfaces had no implementation at that point. The workspace alias fixture already passed. Additional paired cases came from independent review.

| Boundary | Rejected | Allowed |
| --- | --- | --- |
| Feature graph | A cycle through two public barrels, direct or aliased imports of internal files, indirect re-exports through a symlinked workspace package | One-way dependencies on explicit public contracts, including type imports |
| Public exports | Wildcards and direct namespace re-exports from feature `index.ts` | Explicitly named commands and read models |
| Dynamic imports | Computed paths and cross-feature private imports with Vite queries | Literal imports of public contracts |
| IndexedDB | A database without an owner, an unused or duplicate grant, a second feature opening the database, nonliteral database names, deletion, invalid expiry dates | An explicitly approved owner opening its one named database |
| Browser I/O | Global fetch, timers, document, sockets, animation frames and subscriptions, including common aliases and destructuring in configured UI paths | UI events that call a feature operation, injected objects and locally shadowed bindings |
| Effects | Named and namespace imports used for effects, destructuring dynamic React imports, React namespace re-exports, constant and static template member names | Type-only references, unrelated objects, direct approved calls in a reviewed adapter |
| Comments | Explanatory and suppression comments in product code | String literals and SPDX license identifiers |
| Verification | Unsafe paths, duplicate scenario IDs, malformed controls, unsupported response methods, contradictory failure modes, observations missing after actions | Original single-scenario maps, additional named scenarios with separate deterministic response schedules |

The graph cycle pass follows all resolved local dependencies. Boundary traversal stops at an allowed public entry and checks that entry independently. This preserves legitimate delegation. A cycle can produce one witness instead of a diagnostic for every starting point. Existing adoption baselines may therefore need reviewed reconciliation. The checker uses TypeScript module resolution and canonical workspace paths. It cannot infer arbitrary dynamic paths, custom bundler aliases, package internals hidden behind declarations, the meaning of explicitly named exports or runtime data flow. Type-only dependencies still count. Domain code must stay independent of framework imports and platform modules.

An IndexedDB approval in `audit(root, { source, indexedDBOwners })` has the following shape.

```json
{
  "rule": "single-writer",
  "feature": "invoices",
  "database": "arrakit-planner",
  "owner": "planner",
  "reason": "Commit versioned updates in one local transaction",
  "review": "acceptance/planner/contract.json"
}
```

Only `features/invoices/owner.ts` may call `indexedDB.open("arrakit-planner", 1)` with that grant. The list defaults to empty. Optional `expires` dates use YYYY-MM-DD at midnight UTC. The review string is a reference. Review enforcement and transactional behavior require independent checks. The audit cannot prove that a handle is never leaked or that arbitrary computed keys never resolve to storage objects. Storage identifier checks are conservative and may flag shadowed names.

## Compiler

The build records compiler events under `artifacts/compiler`. CompileSkip, CompileError, CompileDiagnostic and PipelineError reject a build. A feature view must match a CompileSuccess at the default component's source line and column and, when declared, function name. This covers ordinary function declarations, arrow bindings, local default aliases, `satisfies` and direct React memo or forwardRef wrappers. Custom wrappers, generated source transforms and indirect exports can require factoring the view into a named component. The shell still requires one successful component. No percentage of all functions is claimed.

A local Vite 8.4.4 production build with the three demonstration features recorded five successes. A fixture with a compiled helper and a lowercase default function failed the compiler gate. Replacing it with an exported PascalCase arrow binding passed. The focused tests also reject a local function masquerading as React memo.

## Decisions on remaining candidates

- **React.** The official React Hooks recommended preset checks hook ordering, dependencies, purity, mutation, render-time state changes, refs, nested components and compiler compatibility. Blocking direct effects in product code removes common synchronization chains. Review adapter cleanup and unnecessary manual memoization in context. Prefer event handlers, derived values and subscription adapters. Effect and UI rules use lexical resolution. Aliases through arbitrary mutable data structures, computed string construction or runtime indirection remain outside the guarantee.
- **TypeScript.** Strict typing, exact optional properties, checked indexed access, typed ESLint unsafe-operation rules, non-null and assertion restrictions, switch exhaustiveness, promise checks and suppression controls already cover the corresponding syntax. External data still needs runtime validation. Validate both malformed and valid input against the actual boundary.
- **Ownership and errors.** Keep SDKs behind adapters and business logic outside the routing shell. Avoid mutable global exports. These semantic policies require review beyond the enforced graph. Empty catches and common unhandled promises are linted. A misleading fallback, infinite retry strategy or swallowed failure with a nonempty handler needs a fault-injection test.
- **Maintenance.** Knip and TypeScript cover dead code and unused symbols. Track duplication, obsolete compatibility code, complexity, nesting, oversized functions and redundant wrappers during review. No reliable population-level false-positive estimates justify new thresholds. No linter migration or automatic fixes were introduced.

## Rule timing

ESLint 10.17.0 reported the following milliseconds for the three demo views combined. One cold pass preceded five warm passes in one process. No custom rule reported a violation on these valid views. This small sample does not estimate project-wide false positives. Parser cost, the type service and other lint rules are excluded.

| Rule | Cold | Warm samples | Warm median |
| --- | ---: | --- | ---: |
| no-product-comments | 0.107167 | 0.030668, 0.075208, 0.041458, 0.046668, 0.022458 | 0.041458 |
| no-direct-use-effect | 0.314378 | 0.345955, 0.048421, 0.094668, 0.054127, 0.042375 | 0.054127 |
| no-ui-io | 0.180078 | 0.069879, 0.062040, 0.090456, 0.068051, 0.055199 | 0.068051 |

Run the following at the repository root to reproduce the measurement.

```sh
node --input-type=module <<'JS'
import { ESLint } from "eslint";
import preset from "@arrakit/eslint-config";
import { readFileSync } from "node:fs";
const overrideConfig = preset("src").map(c => ({...c,
  languageOptions: {...c.languageOptions, parserOptions: {projectService:false}},
  rules: Object.fromEntries(Object.entries(c.rules ?? {}).filter(([id]) => id.startsWith("arrakit/")))
}));
const linter = new ESLint({overrideConfigFile:true, overrideConfig, stats:true});
const samples = ["settings","invoices","dashboard"].map(id =>
  readFileSync("tooling/fixtures/"+id+"/view.tsx","utf8"));
for (let run = 0; run < 6; run++) {
  const ms = {};
  for (const source of samples) {
    const [result] = await linter.lintText(source,{filePath:"src/features/a/view.tsx"});
    if (result.messages.length) throw Error(JSON.stringify(result.messages));
    for (const [id, timing] of Object.entries(result.stats.times.passes[0].rules))
      ms[id] = +((ms[id] ?? 0) + timing.total).toFixed(6);
  }
  console.log(run, ms);
}
JS
```
