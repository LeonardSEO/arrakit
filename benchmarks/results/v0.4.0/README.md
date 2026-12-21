# Subscription pilot for 0.4.0

The [results](results.json) and [per-task observations](observations.json) cover one response per worker, with held-out TypeScript, import graph and browser checks. Run `node benchmarks/pilot.mjs` to validate the evidence links and recompute the summary. See the [operator guide](../../../tooling/evals/README.md#subscription-pilot) for the batch command.

## Observed outcomes

All 300 scheduled tasks returned a final result. 89 passed and 211 failed. Each cell below contains 30 attempts per host.

| Starting context | Codex | Claude | Combined |
| --- | ---: | ---: | ---: |
| Vite | 6 | 15 | 21/60 |
| Vite with instructions | 5 | 9 | 14/60 |
| Vite with selected pstack principles | 5 | 16 | 21/60 |
| Arrakit static | 6 | 9 | 15/60 |
| Arrakit with selected skills | 6 | 12 | 18/60 |

This pilot shows no advantage for Arrakit over plain Vite. In 82 of 150 Codex tasks the merged patch was empty. These submissions remain in the denominator. The pilot provided a fixed prompt and no repair cycle. It cannot tell us whether enforced feedback helps a tool-using agent correct its first submission.

## What was measured

- Five starting environments, ten tasks, three repetitions and two local hosts. The two-feature task requests independent patches from two workers in parallel. Each worker returns files as JSON. No generated tests or shell commands are executed.
- Each prompt contains the task, assigned role, app sources, TypeScript settings, ESLint entry point and any available AGENTS.md, architecture guide and two selected principle skills. The adapter does not send the full workspace. Both hosts use local subscription logins. The configuration records requested model names, including a moving Claude alias. CLI versions and evaluator inputs are pinned. Remote provider builds can change.
- The coordinator rejects unexpected paths and imports, compiles the returned files, runs a graph audit and exercises the result in Chromium. A browser pass alone is insufficient. An empty submission is kept, including any inherited behavior already present. The empty count includes only merged empty patches. Early rejections such as conflicting parallel submissions may lack a patch digest.
- The first nine jobs ran sequentially, then two lanes per host used the same conditions. The 120-second limit applies to a job, the 96,000-token acceptance cap is split for parallel workers. Time includes CLI startup. Host input context, cache handling and machine contention differ. Codex reported a skill-context warning. No claim is made about cost savings. Zero cost means no separate API charge assigned. First-pass success equals success by design. Intervention counts are fixed by the unattended protocol. Null fields are unmeasured.
- A preflight call with a mismatched permission digest was discarded before freezing the study policy. Diagnostic empty-response probes and the calibration controls are outside the study. Failed, timed-out and abandoned scheduled tasks remain in the observations.

## Reproduction limits

Use a disposable checkout of this version. Apply `git apply benchmarks/results/v0.4.0/frozen.patch` there before preparing a manifest. This restores the two package sources that changed during the pilot. They were outside the fixed prompt subset. All resumed jobs use the initial snapshot. Compare the 50 start digests and evaluator digest with the observations. Do not apply this historical patch to a release build.

This pilot cannot establish how agents perform with tools, self-correction or the complete skills inventory. It cannot measure product quality from a template alone. Treat failures as evidence about this constrained prompt and evaluator combination.
