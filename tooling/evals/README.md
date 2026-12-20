# Evaluation

Run pnpm benchmark. Each of three local repetitions uses fresh temporary directories and separate CLI processes. It measures creating a single feature, creating two different features at once, attempting the same slug concurrently, and checking the resulting graph. Exactly one process may win the collision. A focused Vitest case also delivers two mocked HTTP responses to one tab and checks the final persisted invoice. A second browser or database transaction is outside this pilot. Results go to artifacts/evals/pilot.json. The graph measurement excludes type checking, lint, browser verification and other gates.

The separate artifacts/evals/schedule.json contains five environments × ten identical prompts × two agent hosts × three repetitions. Every row starts unrun. There are no model or network calls in this scheduler. The early local pilot failed when Vitest wrote JSON to a file instead of stdout. The runner now names the output file and checks that exactly one test passed. Preserve failures when interpreting future trials.

For the full study, freeze the initial repository for each environment and use identical task data, acceptance tests, browser versions, tool access and time and token caps. Pair by scenario, model build, agent and repetition, randomize environment order and reset state between runs. Keep held-out behavior probes outside agent write access. Record tool versions, commit, task outcome, independent acceptance results, first-pass status, regressions, graph violations, interventions, token usage, elapsed time, merge conflicts, duplicate code, false positives, mutation score and gate time. Mark unavailable measurements as missing. Count timeouts and abandoned attempts as failures. Publish raw paired outcomes, failures, overhead and distributions including unsuccessful attempts in cost per success. A zero-success group has undefined cost per success.

The local pilot supplies no comparative quality or speed estimate for coding agents. Running the full study requires baseline repositories, independent acceptance fixtures, fixed model budgets and explicit authorization for external use.

## Static comparison

Run `pnpm benchmark:compare` from the checkout. The [local results](../../research/evaluations/static.json) contain the probes, environment, lock hash, timings, detections and diagnostics. Five rounds rotate the configuration order. Each launches a fresh process for the valid batch and another for the seeded batch per configuration. Each batch contains 17 source files. The tool checks identical source digests across configurations. All five use the same strict TypeScript configuration. The Vite reference uses recommended JS, TypeScript and React Hooks checks. Arrakit adds its preset, type-aware lint and graph audit. Skills and instructions are present in the relevant environments. Static tools do not read them.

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
