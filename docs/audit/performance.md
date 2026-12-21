# Local feedback at 10 to 500 features

Use a checkout with the full Git history, a populated pnpm store, the locked pnpm version and Playwright Chromium already installed. Run from the repository root against a trusted commit. The runner executes code from that commit, including its install and test scripts.

```sh
node tooling/evals/scale.js d97e4e3
node tooling/evals/scale.js d97e4e3 --feedback
```

The [raw observations](../../research/evaluations/scale.json) combine the two local files `artifacts/evals/scale.json` and `artifacts/evals/feedback.json` under `scale` and `feedback`. A nonzero gate code or null code is a failure even if subsequent measurements succeeded. Each run replaces its own local result. Check `endedAt` before using it. To measure a later revision, pass its commit ID. Uncommitted changes are excluded. This records the pre-upgrade cost of Arrakit 0.1.1.

## Workload

Each size starts with a fresh Git archive in a temporary directory. The first install runs frozen and offline, with a warm package store. Generation calls the existing generator once per feature from a single Node process. Each generated route has its own title, lazy heading, entrypoint and verification map. The experiment scales the number of modules, keeping the business logic trivial. Real forms, state and API integrations can have different costs.

Cold means the first pass in this new workspace. Warm repeats the same gates in separate processes on the same files without regenerating them. Neither flushes the operating system cache. The runner times each part of `pnpm check` separately. Production build includes type checking again. Browser verification builds again, launches Chromium, checks the first generated route at both screen sizes and includes a deliberate lazy-load delay. It never extrapolates one screen to the cost of checking all routes. Packaging, mutation and release workflows are separate from this scale experiment.

Wall times include process startup. Peak RSS uses the maximum resident set size reported by the host time utility for a command, in bytes. This is not a sum across concurrently resident processes. Missing memory data stays null. Bundle size sums every file emitted into dist, including lazy chunks. Gzip compresses each file separately. Neither size measures the initial network transfer. The digest hashes sorted relative paths and per-file SHA-256 values, separate from the verifier’s digest.

## Results

The host was an Apple M4 with 10 logical CPUs, Node 22.24.0 and pnpm 10.34.6. The lockfile resolved React 19.3.1, Vite 8.4.4, TypeScript 5.9.3, ESLint 10.17.0 and Playwright 1.66.1. Local headless Chromium reported 161.0.8219.4. Other development processes shared this machine. Each scale row is one observation per state. Treat differences as diagnostic clues, especially at small sizes.

Wall times in milliseconds, cold / warm. Generation ran once per project. Check is a sum of the seven separately launched gates. Build and verify overlap in work.

| Features | Generate | Install | Check | Typecheck | Lint | Graph | Tests | Build | Verify one |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 229 | 1683 / 376 | 11289 / 9628 | 969 / 775 | 1758 / 1322 | 1219 / 1095 | 4866 / 4327 | 1740 / 1372 | 3691 / 3410 |
| 50 | 262 | 1766 / 538 | 12448 / 10916 | 1042 / 1095 | 2112 / 1369 | 1358 / 1153 | 5226 / 4719 | 2321 / 1555 | 3913 / 3674 |
| 100 | 298 | 1927 / 371 | 12646 / 12298 | 1384 / 985 | 2346 / 2408 | 1270 / 1415 | 4913 / 5174 | 2106 / 1741 | 3582 / 3631 |
| 500 | 436 | 1982 / 518 | 18922 / 15055 | 1914 / 1258 | 5039 / 4015 | 1818 / 1403 | 6621 / 5749 | 4409 / 3431 | 4329 / 4818 |

Graph combines architecture and Dependency Cruiser. Both builds of each size had identical bundle digests.

| Features | Files | Bytes | Gzip bytes | Highest measured RSS (MiB) | Gate |
| ---: | ---: | ---: | ---: | ---: | --- |
| 10 | 13 | 301673 | 97503 | 426 | test |
| 50 | 53 | 315769 | 106473 | 427 | test |
| 100 | 103 | 333359 | 117616 | 471 | lintCached |
| 500 | 503 | 475714 | 207687 | 1016 | lint |

## Feedback decisions

For 100 features, three paired runs alternated the order of serial and concurrent type checking plus architecture validation. Serial median and range were 1953 ms (1815–2116 ms). Concurrent median and range were 1252 ms (1043–1477 ms). These two checks only read the source files. Keep both exit codes and retain the full quality gate before delivery.

Use parallel execution as an optional local shortcut. One warm 500-feature observation actually took 2629 ms concurrently against a combined 1776 ms serially, so the 100-feature result is no guarantee under load. At 500 features, tests and lint account for 9764 of the 15055 warm check milliseconds. During edits, check the architectural graph and type errors before waiting for those gates. A focused lint run on one generated feature took 1728 ms warm. Incremental TypeScript with an unchanged project took 683 ms versus 1258 ms for the full check. Recheck after edits. These shortcuts alone cannot validate all consumers.

Keep typed ESLint uncached for acceptance. The feedback experiment primes a content cache with a function that returns a number and a caller that ignores the result. Changing only the callee to return a promise produced zero cached diagnostics. A full lint correctly reported `@typescript-eslint/no-floating-promises` in the unchanged caller. The raw `cache` object records all three outcomes. Even the warm 500-feature cached pass took 4590 ms versus 4015 ms for full lint in this sample.

At the pinned revision, the always-on instructions occupy 1016 bytes and the 83 skill entry files total 492311 bytes. Read the relevant skill selectively. These are UTF-8 input sizes. Actual tokens, selected context and model costs are unmeasured. No model was invoked.

## Generated candidate

The [0.2.0 run](../../research/evaluations/candidate.json) uses the same runner, generated slugs, warm package store and 31 measurements per size. Reproduce with `node tooling/evals/scale.js --candidate` from a checkout of v0.2.0. The command materializes the same reviewed file payload as the generator and writes artifacts/evals/candidate.json. The two smoke-tested starter archives and this trial shared SHA-256 `fe9591428f622c479b92ed1873d256bfaea9c193a92c1b664cff18dcb329d682` over the decompressed files.gz payload.

The original run used an archived development checkout. The new one used a generated project, with expanded tests and without repository-only experiments, the reference app or developer features. Wall times are single cold / warm observations in milliseconds, not causally isolated speed comparisons. Release checks ran concurrently on the same machine. Both passes check every static module but launch one generated route.

| Features | Earlier seven checks | Candidate seven checks | Candidate tests | Candidate build | Candidate verify one | Peak MiB | Bundle bytes |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 11289 / 9628 | 21493 / 19926 | 13895 / 13564 | 2122 / 2030 | 5203 / 5322 | 438 | 301673 |
| 50 | 12448 / 10916 | 22902 / 23699 | 14836 / 15100 | 2458 / 2476 | 6354 / 5691 | 442 | 315769 |
| 100 | 12646 / 12298 | 24021 / 22592 | 15189 / 14548 | 2975 / 2295 | 6107 / 5818 | 468 | 333359 |
| 500 | 18922 / 15055 | 19940 / 18558 | 11421 / 10967 | 2864 / 2578 | 6011 / 6005 | 1039 | 475714 |

The candidate took longer to run its expanded test suite in this sample. Keep the two independent checks in `pnpm fast` for local edits and retain all checks for acceptance. The clean and warm builds of each candidate matched. Candidate scaling covers generated heading-only routes, not an invoice planner duplicated hundreds of times.
