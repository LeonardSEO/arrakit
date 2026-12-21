# Application boundaries

Put each feature in `apps/web/src/features/<slug>`. Its directory defines its route. Vite discovers `entrypoint.ts` and loads `view.tsx` on demand. Record user actions and expected results in `verification.json`. The app shell composes these features.

Keep domain logic independent of React. Share commands and read models through a feature's public `index.ts`. Put infrastructure behind `platform/` and reusable, feature-independent code in `shared/`. Only the owning feature's `owner.ts` can write its named storage key.

## Verification maps

Give each map an id, path, title, data, exceptions and steps. Match the directory name and exported title. Use `expect` for exact text, `fill` and `press` by label, `click` by text, `checked` for a checkbox, `count` by role, `reload` for navigation and `stored` for the expected serialized value. Finish every interaction with a specific assertion.

Run `pnpm check` before review and exercise the changed behavior with [browser verification](../verification.md). For reviewed effect exceptions see [the adapter policy](../rules/no-direct-use-effect.md). Review the updated control snapshot after running `pnpm controls:update`. Require independent approval for policy, verification and workflow changes.

## Data features

Run `pnpm feature:create orders --data` only for pages that need persistence. See the generated FLOW.md for the recovery path. The feature hook subscribes to an external store. Its composition.ts selects the repository, service.ts coordinates refreshes and data/mapper.ts rejects invalid records. Keep writes in owner.ts. The example uses a single tab.

Place generated clients under platform/generated and consume them from platform/adapters. Map unknown responses to feature types before rendering. Use readJson from @arrakit/core with an AbortSignal and a decoder for a GET. It makes one attempt by default. Up to three attempts are available for temporary gateway errors. Use resource for a shared read, refresh(true) to supersede a request and the returned unsubscribe function for cleanup.

Split production functions over 100 nonblank code lines and files over 350. Keep tests and generated clients separate from handwritten product code.
