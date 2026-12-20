# Feature ownership

Start with the least powerful mechanism that prevents the mistake. Use structure and types before syntax checks, graph analysis, behavioral tests, browser observation, formal models and discretionary review. See [the decision](../decisions/0001-foundation.md).

Each apps/web/src/features/<slug> owns entrypoint.ts, view.tsx and verification.json. The folder sets the route and storage namespace. Keep the entrypoint tiny. Vite gathers these titles at build time and emits separate lazy view imports. Use a unique title for keyboard navigation. There is no shared registration list.

Add domain/, api/, ui/, tests/ and an index.ts only when needed. Use immutable values and discriminated results. A public index exposes commands and read models. Never pass out a mutable store. Domain code cannot depend on React, other feature layers or platform infrastructure. Keep effects inside reviewed platform/adapters. Storage access is deliberately narrow. Only owner.ts may call getItem or setItem with its feature ID. The demo models one browser tab. Server concurrency needs a transactional or idempotent backend.

The app composes features. Features can consume public index.ts contracts, platform adapters, shared code and core. Lower layers cannot reach back. The structural checker resolves TypeScript paths, relative imports, type imports, ordinary reexports, literal dynamic calls and workspace symlinks. It stops cross-feature traversal at the public contract and checks each module independently. Dependency Cruiser checks cycles as a second view. Reflection, computed property indirection, external packages and arbitrary runtime mutations are outside this static analysis.

## Verification maps

Each map contains id, path, title, data, exceptions and steps. The first three must match the running app. Data and exceptions are documentation, never skip switches. A fresh browser context starts with empty storage. Each step is an array beginning with an operation. Use expect with exact visible text, fill with label and value, press with label and key, click with exact text, checked with label and boolean, count with role and number, reload, or stored with the expected serialized string. The fixture-only fault steps failWrite, corrupt and clear simulate one quota error or modify the feature key in an isolated context.

The runner requires an expectation, checks the heading and URL, delays the lazy chunk and checks actual chunk requests. It inspects browser errors, HTTP failures, initial and final axe results and horizontal overflow at two widths. Screenshots are evidence. There is no approved pixel baseline. A generated heading-only feature has a heading-only scenario. Expand the map with actual user actions before delivery. Only use synthetic data in recordings.

For a screen with controls, include a real user action and a specific postcondition after the last action or reload. A title alone only covers a static screen. Declare optional synthetic responses as an ordered array of objects with path and body. Use ["respond", 1] to release the first request. The [dashboard example](../../tooling/fixtures/dashboard/verification.json) releases request 4 before 3 and asserts the newest total again after both finish. Interception is limited to same-origin /api/ requests. This exercises the client under controlled ordering. Run separate integration tests for a real backend.

Effects require [an explicit exception](../rules/no-direct-use-effect.md) per file and API. [Decision 0002](../decisions/0002-controls.md) covers adapter review, deleted tests, browser assertions and production compiler checks.
