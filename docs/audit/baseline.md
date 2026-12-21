# Baseline · 2026-12-21

Clean main at [d97e4e3](https://github.com/LeonardSEO/arrakit/tree/d97e4e33a5ed93c5cc7bea672435879782d29873). Node 22.24.0, pnpm 10.34.6, all Arrakit packages 0.1.1. The frozen lock resolved React 19.3.1, TypeScript 5.9.3, Vite 8.4.4, ESLint 10.17.0, Playwright 1.66.1. This was the initial working tree. Independent research and later edits in disjoint paths overlapped longer commands. The separate [scale experiment](performance.md) ran archived baseline source.

| pnpm invocation | Exit | Approximate wall seconds |
|---|---:|---:|
| install --frozen-lockfile | 0 | 1 |
| check | 0 | 10 |
| build | 0 | 1 |
| verify | 0 | 2 |
| verify:evidence | 0 | 2 |
| demo | 0 | 23 |
| smoke | 0 | 69 |
| benchmark | 0 | 5 |
| benchmark:compare | 0 | 54 |
| mutate | 0 | 15 |

The shell compiled two functions, emitted 295.37 kB of JavaScript (94.84 kB gzip) and passed at widths 1280 and 390. Node ran 25 tests and Vitest ran seven. All 46 mutations in core were detected. Eight demo checks exercised the shell and three fixture screens. Ten packed archives and the offline generated consumer passed. Three generator repetitions passed. [Five rounds of static checks](../../research/evaluations/before.json) detected two of ten seeded violations in each Vite arm and ten in each Arrakit arm with zero diagnostics on the chosen valid samples. These numbers say nothing about population false-positive rates or model productivity.

The existing architecture isolated modules, gated direct effects and checked storage keys. React Compiler counted successes per file. A compiled sibling could hide a missed view. Developers wrote their own maps, stored evidence used a combined digest, and independent review was logged. The documentation did not claim live control enforcement, approved visual references or completed agent trials. Local browser fixtures did not cover a transactional conflict between tabs. No fresh hosted CI run was performed for this baseline. See the [limitations](remaining-limitations.md) for what still needs external evidence.
