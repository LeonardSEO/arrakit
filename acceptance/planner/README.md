# Planner acceptance contract, revision 1

An independent acceptance author fixed these outcomes before the reference app was built. The three scenarios form one ordered journey in a fresh browser context. A failure stops the journey. Later scenarios have no result.

| Reviewed input | SHA-256 of exact file bytes |
| --- | --- |
| contract.json | `9ee5263f893d40dd8e97dd19f7e3d36fd60b823310a0993ca9108fd8aaf4fec2` |
| probe.js | `98bf976d35859c085fcc7ccba793be6bf99d5ca53c2d1707b262fe6e106b80f4` |

Treat this table as a fingerprint for review. Approval must come from an independent reviewer outside the candidate's write scope. Keep the approved files together in a trusted checkout. Pin its revision and compare both digests before loading the probe there. Preserve the old revision when proposing a new one. Changing the probe, browser harness, fixtures or expected behavior requires a fresh review.

The caller supplies a new Playwright context with service workers blocked, a page in that context and a local base URL serving the candidate build with an SPA fallback for `/invoices`. Set a bounded timeout on the context. Call `await probe({page, context, baseURL})` from `probe.js`. Capture the returned observations or the thrown error and its partial `results`. Record the trusted revision, candidate build digest, browser and viewport with the outcome. Close the context after collecting evidence.

The observer reads IndexedDB from a separate blank same-origin page. Tab B retains a stale editor while tab A saves. The fault test aborts the next invoice transaction through the browser's main-thread object-store write methods. Switching to a worker or another persistence model needs a reviewed fault injector. These checks cover one browser profile and synthetic data. They do not establish remote isolation, durable disk flush after a crash or correctness under every interleaving.

Run `node --test acceptance/planner/probe.test.js` from the repository root with Playwright Chromium installed. This isolated fixture shows success without saving anything. The test only passes when the success message is visible and the independent storage assertion rejects that exact defect. It does not evaluate the real app.
