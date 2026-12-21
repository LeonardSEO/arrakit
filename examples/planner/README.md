# Ledger

A browser-only invoice planner that exercises Arrakit on five lazy routes. It stays outside the starter. Start in the repository root with the workspace dependencies and Playwright Chromium installed.

```sh
pnpm exec vite examples/planner
```

Open the printed URL. The dashboard shows invoice totals. Customers and Products are read-only catalogs. Invoices supports creating, editing, marking sent invoices as paid, deleting and filtering. The form accepts up to twenty lines, whole quantities and prices with up to two decimals. The Settings page changes pagination in this browser.

## Local data

Use fictional data. The first visit seeds twelve invoices. Clearing site data removes all changes. The example uses one browser origin without a backend, authentication, synchronization across devices or guaranteed offline startup.

The invoice owner checks the stored revision and writes the next revision in one IndexedDB transaction. A unique index guards against duplicate references. On conflict the losing tab keeps the unsaved draft. Cancel and reopen to load the latest version. Payment displays the pending change immediately and reverts on failure. Success appears only after the transaction completes. The dashboard reads a fresh snapshot on navigation.

## Checks

```sh
node examples/planner/check.js
node examples/planner/check.js --evidence
```

The check runs Arrakit architecture validation with a named database owner, the typed ESLint preset, TypeScript, the starter's React Compiler build and each feature map against the resulting static files. Chromium exercises desktop and mobile layouts with axe. Each run writes reports under `artifacts/planner/`. The second command also records video, screenshots and traces and requires FFmpeg. Use the printed report paths for the current run.

An extra Playwright exercise interrupts a local payment transaction, retries while the browser is offline, checks a fresh profile and injects a malformed record. These probes simulate storage faults in isolated browser contexts. Independent acceptance uses the [reviewed planner contract](../../acceptance/planner/README.md) and a separate evaluator against `examples/planner/dist`.

To reproduce a conflict manually, open the same invoice in two tabs, edit a price in each and save the first tab. Saving the second tab must preserve its draft and report a conflict. Reloading should show the first tab's price.
