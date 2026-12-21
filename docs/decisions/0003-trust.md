# 0003 · Who decides whether a feature works?

## Before implementation

An agent outside the implementation role defines observable behavior, fault cases and expected durable state. Another reviewer challenges the cases, witnesses a known defect fail, then approves the exact contract and probe. Store these three files under `acceptance/<suite>/` in a trusted checkout. See the [planner example](https://github.com/LeonardSEO/arrakit/tree/main/acceptance/planner). Protect the entire directory, dependencies, evaluator and workflows. A changed assertion, including its order, needs fresh review. Keep earlier revisions in version control.

- `contract.json` contains an id, positive integer revision, author and ordered scenarios with unique ids and expected outcomes.
- `probe.js` exports async `probe({page,context,baseURL})`. Assert against observations outside the UI where possible. Return the ordered array of scenario records with id, expected, observed and verdict. Throw on failure and attach any observations to error.results.
- `review.json` repeats the id, revision and author. Add reviewer, decision approved, and SHA-256 hex digests of the exact contract.json and probe.js bytes under contract and probe. Never let the feature generator write this file.

The hashes detect drift. Anyone with write access to all three files can forge that record. For independent evaluation run only code and dependencies from the reviewed checkout. Transfer only the static candidate build to a separate disposable job. Never install dependencies from the candidate in that job. The example uses Chromium request interception and a snapshot of regular files. This is a functional harness for a local single-page app, without a general sandbox for hostile submissions.

From the trusted checkout run `pnpm accept examples/planner/dist planner` with the actual path to the candidate build and trusted suite name. The planner ships only in the Arrakit repository. Generated projects supply their own suites. The evaluator writes a unique artifacts/acceptance directory, report.json, screenshots, traces and videos. Check the build digest against the expected deployment. A local same-tree run exercises the method. A separate base-revision job enforces separation on pull requests when deployed.

## Hosting

1. Bootstrap the protected base **before** enabling the workflows. Independently review and land the trusted reviewer list, tooling/review.js, evaluator, contract and probe first. The original 0.1.1 base lacks those files. In generated projects configure local CODEOWNERS and .github/control-reviewers.json before the first push. The empty list blocks protected changes. This checkout initially lists only LeonardSEO. An owner-authored change needs a second trusted account added at bootstrap.
2. Require the review, quality and applicable evaluator jobs, current code-owner approval, stale approval dismissal and protection for workflow changes. Prevent direct pushes and unreviewed bypass. See [GitHub review events](https://docs.github.com/en/rest/pulls/reviews) and [secure use](https://docs.github.com/en/actions/reference/security/secure-use). No branch or account setting is changed by installing this package.
3. The review job reads the base policy, inspects changed paths without checking out candidate code, and requires a different listed human reviewer to approve the exact head. Re-run the job after approval. An approval withdrawn after a green job requires host enforcement. A modified PR workflow can falsify checks unless its source is protected independently.
4. The local diff gate rejects lost tests and removed or reordered actions per map scenario. It does not prove semantic equivalence, check every mock change or establish authorship. Preserve old cases during migrations. Review test bodies and mock responses separately. A deliberate retirement that removes coverage requires a separately reviewed policy change before removal.
5. The repository-only acceptance workflow checks the candidate suite and reruns the trusted base suite against its build. A release runs the suite at the release revision. A push or release cannot reconstruct the independence of a prior pull request.

## Request ownership

Each dashboard instance creates one requestOwner. begin returns a distinct abort signal. finish consumes a request at most once and allows only the latest started request to publish. cancel invalidates all pending requests before notifying listeners. The dashboard validates totals, bounds network waits with AbortSignal.timeout and retries on user action. The invoice planner separately uses optimistic version checks inside an IndexedDB transaction. Neither policy provides server-side guarantees.

The bounded checker in tooling/tests/ownership.spec.ts enumerates three starts in fixed order, every completion order with arbitrary overlap and zero or one cancellation while requests are pending. It compares each result with a reference machine and retries each finish. A deliberately broken implementation accepts an older completion and produces a counterexample. This models serialized JavaScript calls, excluding reentrant callbacks, distributed writes and arbitrary lengths. Run it with pnpm test. The browser demo also releases the second request before the first.
