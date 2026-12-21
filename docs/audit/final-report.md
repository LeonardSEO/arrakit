# Arrakit · local evaluation after 0.1.1

**Verdict.** The independent check detected a defect that a success-message check accepted. The same contract accepted the reference implementation across two Chromium viewport sizes. This working tree has local evidence for the implementation and the benchmark apparatus. It provides no estimate of agent productivity. This local evaluation predates publication. See the [release workflow](https://github.com/LeonardSEO/arrakit/actions/workflows/publish.yml) for hosted results.

Follow the [16-phase ledger](tracker.json) for the status, evidence, remaining gap and acceptance criteria of each workstream. The [baseline](baseline.md) identifies d97e4e3. Public sources establish the [design principles](dune-parity.md), [pstack decisions](pstack-coverage.md) and [alternative controls](reference-comparison.md). Arrakit's own engineering choices are recorded in [the registry](../rules/registry.md).

## From requirements to independently observed behavior

The acceptance author and implementation author were separate agents. Before implementation, a third reviewer approved planner contract v1. The reviewer asked for visible editor closure and an immediate storage read on retry. Both were added to the probe before its final review. The [known-bad page](../../acceptance/planner/probe.test.js) renders the success message and never stores the invoice. The reference app stores exactly one invoice, rejects a stale edit and recovers after a forced transaction abort. The [browser observations](verification-coverage.md) and [local app](../../examples/planner/README.md) describe the checks.

The original principle is to put as much responsibility as possible in the codebase. The example uses a unique index and an atomic version check for persistence, then types and static boundaries, tests and a separate browser oracle. A bounded request-order model explores state transitions. Human or agent judgment still matters for acceptance intent, false positives and exceptions.

## Commands and outcomes

| Local check | Observed outcome |
|---|---|
| pnpm install --frozen-lockfile | Passed using the existing lock |
| pnpm check | 60 Node tests, 11 Vitest cases, integrity, types, lint, both graphs and Knip passed |
| pnpm fast | Both read-only gates passed |
| pnpm build | Production build and compiler checks passed |
| pnpm verify and pnpm verify:evidence | Empty starter, desktop and mobile passed |
| pnpm demo | Eight passes across the shell, dashboard, invoice and settings |
| pnpm smoke | Ten dry runs matched archives. Both starter archives produced the same payload. Clean offline consumer passed before and after generation and detected the seeded failures |
| pnpm benchmark | [Three local repetitions](../../research/evaluations/pilot.json), including concurrent generators and same-name collisions, passed |
| pnpm benchmark:compare | Five repetitions of five static configurations on identical inputs |
| pnpm mutate | 157 detected of 159, with 2 survivors and zero timeouts |
| node examples/planner/check.js --evidence | Five features, 11 scenarios at two widths and a separate recovery script passed |
| pnpm accept examples/planner/dist planner | Three reviewed scenarios at two widths passed |
| Additional browser and review tests | 14 verification and agent tests passed with ARRAKIT_BROWSER_TESTS enabled. Five trust, negative-probe and release-script tests passed |

Build SHA-256 values for this run

| Scope | Digest |
|---|---|
| Empty starter and packed consumer | `bd013c633874f1209409d250c5858dfe7de7bf4cb858a7af9c586c88b5b3d2b7` |
| Demo | `64f5b5c0e1159ac9ee8b04a9d27ce7627cbfc8d50186a8d6a3b12cf4b09075f2` |
| Planner | `808f2e68d26276ee12a87295a1fbbdced51e52ab5f12678eadb04759e213fa30` |

## Counterexamples and costs

Independent review found missing coverage of React indirection, computed storage access, exported namespaces and sibling components compiled in place of the exported view. Paired [enforcement fixtures](enforcement-coverage.md) now cover those cases. An additional review reproduced four lost persistence assertions and rejected absent, stale, withdrawn and self-authored approvals. The baseline mutation run targeted core only. The expanded run initially detected 155 of 159 mutations. Adding a mixed-validity stored list and a no-op delete under quota failure caught two more. All 60 core mutations and 97 of 99 fixture mutations were detected. The survivors remove a string check before later validation throws and change ASCII case normalization. No equivalence proof is claimed.

The [before](../../research/evaluations/before.json) and [after](../../research/evaluations/after.json) static samples have matching input hashes. Both found 10/10 selected defects with Arrakit and 2/10 with Vite. Neither emitted diagnostics on the selected valid samples. In the later sample the full configuration took 633 ms at the median versus 479 ms for Vite. This sample favors Arrakit-specific policies. The separate [workspace experiment](performance.md) recorded 248 successful measurements. See the [candidate table](performance.md#generated-candidate) for the updated 0.2.0 timings. The release checks ran concurrently on the same host, so the timings include contention. Emitted bytes were unchanged at all four sizes.

## Benchmark readiness

[Calibration](../../research/evaluations/trials/calibration.json) contains 50 valid cases and ten defective Vite controls, all with the expected outcome. No paid calls, credentials or subscription capacity were used for trials. **Zero of 300 real jobs ran.** Calibration tests the evaluator. It does not measure an agent implementing these examples or prove every control passes each environment's own lint policy. [Study instructions](../../tooling/evals/README.md) detail budgets and the trusted adapter interface.

The final reviewer found an intermediate stale evaluator and 20 changed starting digests. The coordinator now binds resumable rows to the evidence, including spend and verdict. Calibration was rerun against the updated evaluator and starting states. The [offline bridge fixture](../../tooling/evals/parallel-test.mjs) exercised concurrent submissions for two roles in both Vite and Arrakit, and rejected changed spend. Run `node tooling/evals/parallel-test.mjs` on a POSIX host. This fixture starts local scripts only and writes no study rows.

With the matching local toolchain and planner build, run `node docs/audit/verify-results.mjs` to check frozen starts, calibration, approval and build digests, ledger paths and scale data. It requires the evaluated source snapshot. It validates recorded consistency without establishing the trustworthiness of a modified checkout.

## Before adoption

Read the [remaining limitations](remaining-limitations.md), especially the [review bootstrap](../decisions/0003-trust.md). The hosted review and independent acceptance jobs need a trusted base first. The current reviewer list cannot approve a change authored by its only member. Local independent review does not grant GitHub approval.
