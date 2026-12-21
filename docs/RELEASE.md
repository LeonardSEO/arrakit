# Release checklist

Local evidence can be reproduced from the [start instructions](../README.md). Local archives do not establish registry availability or a hosted release.

| Acceptance item | Evidence and remaining work |
|---|---|
| Five research categories | [Findings](../research/findings.md) cover all five. Recheck the [reviewed source snapshot](audit/pstack-coverage.md) and uncertain attributions. |
| Traceable rules | [Policy groups](../research/rules) and [effective settings](../research/rules/effective.json) distinguish upstream evidence from local decisions. Check catalog drift with pnpm integrity. Review any new control independently. |
| License review | [Notices](../THIRD_PARTY_NOTICES.md) and [dependency metadata](../research/dependency-licenses.json) cover local inputs. Recheck final redistribution terms, including bundled assets, on the release target. Two local-only skills are excluded. |
| Single-command project | Local generator and packed offline consumer via pnpm smoke. Validate registry installation after publication is authorized. |
| Isolated features | Run pnpm feature:create with a new slug. Discovery requires no registry edits. |
| Automatic boundary detection | Run pnpm check. The packed consumer also tests an indirect dependency through a bridge and a second writer. Static limits are [documented](architecture/README.md). |
| Lint fixtures | [Rule fixtures](../tooling/tests/lint.test.js) and [typed checks](../tooling/tests/policy.test.js) exercise accepted and rejected examples. |
| Recovery guidance | Inspect rule messages and the bad and good examples in the registry. Test recommendation quality with real agent tasks. |
| Behavior | pnpm demo covers persistence, failures and concurrent responses with deterministic test data. API integration with a real service is outside this template. |
| Visual evidence | pnpm verify:evidence and pnpm demo write screenshots, trace, MP4 and machine-readable assertions for desktop and mobile widths. No pixel baseline is approved. |
| Independence from prompts | [Static comparison](../tooling/evals/README.md) runs with and without instruction files. |
| Claude Code and Codex | Local discovery was checked. Independent end-to-end coding tasks with the same acceptance tests remain open. Check Cursor, OpenCode and T3 Code on supported hosts. |
| Concurrent work | pnpm benchmark checks concurrent generator processes and same-name collisions. Real parallel agents and Git conflict rates remain unmeasured. |
| Reproducible benchmarks | [Static measurements](../research/evaluations/static.json) and a local pilot are available. Use the frozen starts and independently graded tasks with authorized host adapters. The agent study remains unrun. |
| CI and installation | [Workflow](../.github/workflows/quality.yml), local smoke test and instructions are present. Review hosted execution, branch protection, reviewer ownership and clean installs for each release. Confirm namespace rights before any registry publication. |

Run the [independent acceptance procedure](decisions/0003-trust.md) before publishing. Release preflight depends on the acceptance and package checks. Keep template fixtures under tooling/fixtures and the planner outside distribution. Adding one to the shipped application would change the empty starting state. Generate archives from the reviewed file list and skill lock. Never include local artifacts, credentials or ignored skill directories in a release.
