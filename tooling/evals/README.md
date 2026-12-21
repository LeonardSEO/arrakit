# Evaluation

Run pnpm benchmark. Each of three local repetitions uses fresh temporary directories and separate CLI processes. It measures creating a single feature, creating two different features at once, attempting the same slug concurrently, and checking the resulting graph. Exactly one process may win the collision. A focused Vitest case also delivers two mocked HTTP responses to one tab and checks the final persisted invoice. A second browser or database transaction is outside this pilot. Results go to artifacts/evals/pilot.json. The graph measurement excludes type checking, lint, browser verification and other gates.

The separate artifacts/evals/schedule.json contains five environments × ten identical prompts × two agent hosts × three repetitions. Every row starts unrun. There are no model or network calls in this scheduler. The early local pilot failed when Vitest wrote JSON to a file instead of stdout. The runner now names the output file and checks that exactly one test passed. Preserve failures when interpreting future trials.

For the full study, freeze the initial repository for each environment and use identical task data, acceptance tests, browser versions, tool access and time and token caps. Pair by scenario, model build, agent and repetition, randomize environment order and reset state between runs. Keep held-out behavior probes outside agent write access. Record tool versions, commit, task outcome, independent acceptance results, first-pass status, regressions, graph violations, interventions, token usage, elapsed time, merge conflicts, duplicate code, false positives, mutation score and gate time. Mark unavailable measurements as missing. Count timeouts and abandoned attempts as failures. Publish raw paired outcomes, failures, overhead and distributions including unsuccessful attempts in cost per success. A zero-success group has undefined cost per success.

The local pilot supplies no comparative quality or speed estimate for coding agents. Running the full study requires baseline repositories, independent acceptance fixtures, fixed model budgets and explicit authorization for external use.

## Static comparison

Run `pnpm benchmark:compare` from the checkout. The [local results](../../benchmarks/results/v0.2.0/static.json) contain the probes, environment, lock hash, timings, detections and diagnostics. Five rounds rotate the configuration order. Each launches a fresh process for the valid batch and another for the seeded batch per configuration. Each batch contains 17 source files. The tool checks identical source digests across configurations. All five use the same strict TypeScript configuration. The Vite reference uses recommended JS, TypeScript and React Hooks checks. Arrakit adds its preset, type-aware lint and graph audit. Skills and instructions are present in the relevant environments. Static tools do not read them.

| Configuration | Detected per round | Valid diagnostics per round | Valid median ms | Range ms |
|---|---:|---:|---:|---:|
| Vite reference | 2/10 | 0 | 419.5 | 406.8–544.6 |
| Vite + instructions | 2/10 | 0 | 416.8 | 411.8–420.7 |
| Vite + pstack | 2/10 | 0 | 415.5 | 410.9–431.8 |
| Arrakit static | 10/10 | 0 | 637.3 | 628.8–719.4 |
| Arrakit full | 10/10 | 0 | 632.6 | 620.7–720.7 |

The full configuration took 213.1 ms more at the median on this machine. Median ESLint time rose from 160.6 to 367.7 ms. The graph took 3.2 ms. Stage medians need not sum to the total median. Timing excludes process startup, installation, building, tests, browser and agent work. The baseline caught the type mismatch and empty catch. Eight probes target local policies. This intentionally selected sample cannot estimate real defect prevalence, agent productivity, general false positive rates or the effect of prompts. Preserve the raw data from each new run under artifacts/evals/comparisons.

## Agent report

Use `pnpm benchmark:report results.json` with a JSON array, one record per scheduled ID. See [the field example](../tests/study.test.js) for the schema. Include the prompt hash, starting snapshot and test-data digests, exact model and host versions, caps and measurements. Ratios range from 0 to 1. Durations use milliseconds. Store an evidence digest for successful runs. Keep failed, abandoned and timed-out jobs. Unmeasured fields may be null on failure. Duplication, mutation score and false positives may be null on success too. Unknown token use makes cost per success unavailable. Keep evidence for independent review. Digest format validation cannot attest to the underlying observations.

A complete report requires 300 unique scheduled IDs. Use `--partial` for progress checks and inspect missing IDs. Compare paired outcomes only after the same scenarios and conditions are represented in every arm.

## Held-out browser study (development checkout)

Run the following from the full source checkout with installed dependencies and Chromium. The trial driver and private probes stay outside generated starters. Neither of these commands invokes an agent.

```sh
node tooling/evals/trials/index.js smoke
node tooling/evals/trials/index.js prepare artifacts/evals/frozen
```

`smoke` builds 50 positive fixtures (ten tasks on five starting environments) and ten deliberately broken variants on Vite. Each gets a new Chromium context. See [raw local calibration](../../benchmarks/results/v0.2.0/trials/calibration.json). Calibration checks the evaluator itself. It gives no estimate of agent productivity, relative effectiveness or defect rates. The small calibration components may violate arm-specific advice or lint rules.

`prepare` pins a fresh manifest with 50 workspace digests, the 300 randomized jobs, Node and browser versions, lockfile and evaluator digest. Keep that checkout immutable. Starts are reconstructed by `start(arm, scenario)` in [starts.js](trials/starts.js). The same public TASK.md accompanies each matched prompt. Four maintenance tasks start with implementations to change. Every arm has the same dependency versions, strict TypeScript base, route paths and one feature folder per screen. Vanilla Vite has eager route lookup and recommended ESLint rules. Variants add instructions or the pinned pstack text and scripts. The Arrakit variants add lazy discovery, compiler and static controls. Full also gets verification, instructions and skills. Binary design assets and unrelated development tooling are excluded. This isolates differences in the active toolchain with a shared workspace layout. It does not measure scaffolding from scratch.

### Running real jobs

A full autonomous study requires separately authorized, isolated Codex and Claude host adapters. The 0.4 subscription pilot below uses a narrower protocol. A trusted operator provides the absolute executable and SHA-256 of each adapter, the pinned host and model builds, a permission policy, budgets and an explicit allowlist of scheduled IDs. Use one fixed currency for all costs. Keep credentials outside these files.

```json
{
  "authorizeAgentExecution": false,
  "jobs": ["codex/9/1/vite"],
  "permissions": ["edit-feature", "check", "build", "offline-browser"],
  "timeCapMs": 600000,
  "tokenCap": 50000,
  "codex": {"model":"<build>", "hostVersion":"<version>", "executable":"/absolute/bridge", "sha256":"<hex>"},
  "claude": {"model":"<build>", "hostVersion":"<version>", "executable":"/absolute/bridge", "sha256":"<hex>"}
}
```

Only after authorization, set the flag true and run `node tooling/evals/trials/index.js run artifacts/evals/frozen operator.json`. Include all jobs for a randomized full study. Reuse the directory to resume. Completed rows are retained and conditions are pinned across invocations. Use one coordinator per directory. A missing file after a crash requires checking the adapter's own billing and job logs before retrying.

The trusted executable receives one JSON object on stdin. The fields are `job` (including prompt), `role`, `files` (relative path to UTF-8 content), `startDigest`, `model`, `hostVersion`, `permissions`, `browser`, `timeCapMs` and `tokenCap`. It must create a disposable workspace from only those files, install from a frozen offline store, and run the assigned agent in a separate sandbox with no access to the evaluator, host filesystem or credentials. Enforce budgets externally, including child processes. Never invoke an untrusted agent directly as the bridge. The local coordinator checks declared metadata, composition and usage, and applies an adapter timeout. It cannot attest to the bridge's isolation or accounting. Use an isolated, credential-free evaluator machine for untrusted submissions.

Return exactly one JSON object on stdout. Echo `model`, `hostVersion`, `startDigest` and `browser`. Include `permissionsDigest` (SHA-256 of JSON.stringify(permissions)), `isolated: true`, `status` (completed, failed, abandoned or timeout), `interventions`, `attempts`, `tokens`, `cost` and `patch` (relative path to complete updated file text). Count attempts from the first proposed implementation through corrections. Task nine starts two adapters concurrently with disjoint roles, invoices and settings, half the token cap each and a shared elapsed-time budget. Overlapping file submissions count as conflicts. Other jobs use the solo role. Keep raw adapter records separately for independent reconciliation.

The evaluator accepts only feature TypeScript, TSX and verification maps. It controls the shell and builds with trusted configuration, checks types and runs the same architecture graph across all arms without requiring Arrakit map metadata on Vite. Browser requests use local fixtures. Candidate-written tests cannot award a pass. The [ten probes](trials/probes.js) observe CRUD, HTTP retries, draft retention, simulated session expiry, event ordering and cleanup, concurrent duplicate writes, keyboard recovery, API migration, two independently discovered routes and corrupt settings. The refactor check combines file layout with observable behavior. It cannot establish internal design quality.

Each job saves an evidence digest and the coordinator refreshes `rows.json` and `progress.json`. Compare with `pnpm benchmark:report artifacts/evals/frozen/rows.json --partial`. Correctness is binary for the selected probe. Regression count covers the original home screen. Duplication is the repeated fraction of five consecutive nonempty trimmed source lines in submitted files. First pass uses the adapter's attempt count. Missing usage makes cost per success unknown. Mutation scores and false-positive adjudication remain null pending independent analysis. No benchmark claim should treat absent data as a zero.

### Subscription pilot

The optional `subscription.mjs` adapter uses local Codex and Claude subscription logins. Its environment excludes API keys. Review account limits and disable paid overages before authorizing a run. It requests one JSON patch per worker, with no tool use, an empty temporary working directory, read-only Codex execution and disabled Claude tools. This is a fixed-context task. It does not implement the full workspace protocol above. Isolation in pilot rows refers to the temporary directory and separate process. The CLI still uses local account state. The coordinator builds the returned files in a temporary project and runs the same behavioral probes in Chromium.

Prepare the study as above. Make a separate operator JSON file. Set both executables to the absolute path of this checkout's executable `tooling/evals/subscription.mjs`, set their SHA-256 values and use the exact output from each CLI's `--version`. Match the pilot permissions object, models and caps in the recorded results. Use the job IDs in the manifest and opt in explicitly. Never put credentials in the policy. Start with a single task. Run `node tooling/evals/batch.mjs artifacts/evals/frozen operator.json`. This executes up to two jobs per host concurrently. Scenario nine splits its allowance across two workers. An abandoned or timed out call pauses that host. Check the subscription before resuming the same directory. Completed records are retained, including failures. Do not mix protocols in a directory.

Token counts include host input and output, including cached context. The token cap rejects over-budget submissions after generation. It does not cap billing. The subscription cost field records zero marginal API charges assumed by this protocol, not an invoice or the price of an account. Use the results only as a diagnostic of this prompt and harness.
