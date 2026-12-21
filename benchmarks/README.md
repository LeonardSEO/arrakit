# Arrakit benchmarks

The historical 0.2.0 measurements cover tooling and the evaluator. The separate [0.4.0 subscription pilot](results/v0.4.0/README.md) records single-response submissions. Neither measures autonomous developer productivity.

## Recorded runs

The [0.2.0 snapshot](https://github.com/LeonardSEO/arrakit/tree/4271e0f105ad33463e033ce16d7966364d91a206) used Node 22.24.0 and pnpm 10.34.6 on macOS ARM64. It predates the application-only starter. Use the original commit to reproduce the historical inputs. A new run on main measures the current implementation.

| Experiment | Observation | Inputs and raw output |
| --- | --- | --- |
| Static analysis | Arrakit detected 10 of 10 seeded defects and the Vite reference detected 2. Eight defects target Arrakit policies. | [Initial comparison](results/v0.2.0/static.json), [before](results/v0.2.0/before.json), [after](results/v0.2.0/after.json) |
| Concurrent generation | Three repetitions passed, including a same-name collision. These were local processes. | [Pilot](results/v0.2.0/pilot.json) |
| Project size | 248 successful measurements across 10, 50, 100 and 500 generated routes. Workloads and test counts differ between revisions. | [Earlier revision](results/v0.2.0/scale.json), [0.2.0 candidate](results/v0.2.0/candidate.json) |
| Evaluator calibration | 50 positive controls passed. All 10 intentionally defective controls failed as expected. | [Observations](results/v0.2.0/trials/calibration.json) |

The extra checks cost time. At 500 routes, the seven checks took 19.94 seconds cold and 18.56 seconds warm on the 0.2.0 candidate. The earlier checkout took 18.92 and 15.06 seconds. Other processes shared the machine. The feedback experiment also found a missed floating promise with cached lint. Keep full lint uncached.

## Reproduce

Install the frozen dependencies, Chromium and FFmpeg. Use the [scenario definitions, budgets and scoring protocol](../tooling/evals/README.md). Run from the repository root.

```sh
node benchmarks/verify.mjs
pnpm benchmark
pnpm benchmark:compare
node tooling/evals/trials/index.js smoke artifacts/evals/calibration
pnpm test:distribution
node tooling/evals/scale.js --candidate
```

The first command checks snapshot hashes, scenario identities and recorded outcomes. It is available on main. The remaining commands create fresh output in `artifacts/` and do not call a model. Use `pnpm smoke` in place of `pnpm test:distribution` on 0.2.0. For the earlier scale sample use `node tooling/evals/scale.js d97e4e3` and repeat with `--feedback` after fetching history and warming the package store.

Keep each new result set separate. Record the source revision, dependency lock, machine, generated payload digest and timing conditions. Include regressions, negative results, unavailable metrics and failed attempts. Run paid or authenticated trials only with separately authorized budgets and isolated adapters.
