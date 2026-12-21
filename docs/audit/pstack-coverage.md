# pstack coverage

The [pinned pstack tree](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/pstack) is version 0.15.51. A fresh checkout of that revision matched all 643 vendored files byte for byte. The other two matching files are the [Cursor Team Kit review skill](https://github.com/cursor/plugins/tree/6e5454d3122958dd6a90e7299668a37cf2440ec3/cursor-team-kit/skills/thermo-nuclear-code-quality-review) and its license. Subsequent LeonardSEO and Lean skill extensions are outside this corpus.

## Counting and reviewing the source

The original extractor identifies physical Markdown lines. It ignores headings, frontmatter and fenced code. Its 3,307 candidates include **3,169 from pstack** and 138 from the additional reviewer. Each line is a locator. A list, example, qualification or report often makes sense only in the context of the whole document.

| Review unit | Markdown documents | Candidate lines | Interpretation |
|---|---:|---:|---|
| Original principles | 24 | 106 | Existing decisions checked against full texts, including descriptions |
| Benny | 11 | 777 | Dormant automation, capabilities, templates and failure cases |
| Guides and Claude Code adapter | 12 | 388 | Host conventions and examples illustrating other rules |
| Playbooks | 22 | 212 | Task-specific workflows and their exceptions |
| Statechart golden reports | 43 | 451 | Expected results of intentionally valid and invalid examples |
| Other skills, overview, agents and references | 48 | 1,235 | Design, implementation, verification, measurement, communication and orchestration |
| Cursor Team Kit | 1 | 138 | Additional maintainability review |
| **Total** | **161** | **3,307** | **0 documents awaiting an initial contextual review** |

[principles.json](../../research/sources/pstack/principles.json) records the first 24 decisions. The original [line index](../../research/sources/pstack/instructions.jsonl) retains its historical reviewed flags. The [second review](../../research/sources/pstack/review.json) maps the 137 remaining documents to 84 decisions. These were grouped by engineering outcome after reading the instructions, examples and exceptions. Multiple sources can support one decision. Repeated examples do not generate new rules. The ledger maps each document to all its decisions without implying each line independently supports every decision.

Run the following from the repository root.

```sh
node tooling/extract.js --check
node tooling/pstack-review.js --self-test
node tooling/pstack-review.js --ledger
```

The last command emits one JSON object per document with its path, content digest, candidate line numbers and decision IDs. The source inventory, independent tree digest, revision and original index digest detect drift even if the vendor lock and line index are regenerated together. The self-test simulates a changed tree, changed index, missing coverage and duplicate decision. For an update, diff the affected sources against the previous pin, review changed examples and exceptions in context, reconcile decisions and refresh the digest only after review. A passing check demonstrates structural coverage. It cannot certify a reviewer's interpretation.

## How decisions map to Arrakit

For each requirement, choose the first practical control in this order.

1. Architecture can remove a second writer or isolate a session.
2. Types can encode distinct states and identifiers.
3. Compiler diagnostics can reject omitted variants.
4. Lint can recognize a local syntax violation and point to a replacement.
5. Repository checks can compare configurations, source trees and maps.
6. Tests can replay observable failures against controlled inputs.
7. Runtime checks can see browser state and user actions.
8. Formal checks can examine interleavings beyond individual test runs.
9. Judgment remains for tradeoffs, intent and authorizations.

The ledger's `layer` is the proposed first applicable control. A file target (20 decisions) names the closest existing implementation or place to extend it. It does **not** certify full compliance. Other targets are `skill` (30 contextual workflows), `optional` (25 separately invoked capabilities) and `excluded` (9 outside the browser template or this authorization). Only the [effective controls](../../research/rules/effective.json) and their tests substantiate enforcement claims.

| Example | Decision and boundary |
|---|---|
| Product comments | The [agent profile](../../.agents/agents/comment-sicko.md) permits contract docs and several justified exceptions. Arrakit's [product rule](../rules/no-product-comments.md) is stricter and only permits its SPDX form within scope. Preserve third-party material outside this scope. |
| Type contracts | A plain numeric duration in [the examples](../../.agents/skills/typescript-best-practices/references/patterns.md) still admits negative values. A non-empty tuple guarantees its first element, not an arbitrary computed index. Validate values at entry and keep checked indexing. |
| Storage proof | [Create a note](../../.agents/skills/create-verification-skill/references/feature-map-example/create-note.md) requires reopening the result. A browser screenshot alone cannot prove persistence. Compare the saved value after reload and prove a no-write implementation fails. |
| Behavioral changes | A characterization test protects a refactor. Change a promise only on independent evidence of changed intent. Replay the defect through the same user path. |
| Model drift | A passing stale model proves only the old description. Compare changed writers and atomic steps with the prior revision. Replay a broken variant. Retain the prior sync point if blocked. |
| Agent evaluation | [Eval](../../.agents/skills/poteto-mode/playbooks/eval.md) requires private criteria, sanitized inputs, evidence of exposure, failures in denominators and counterbalanced subjective comparisons. A schedule or local simulation cannot demonstrate agent performance. |
| Delegation and shipping | A missing vendor check stays missing. The watcher’s clean result is advisory. Explicit permission, independent behavioral assessment and forge approval remain separate. |

## Script evidence

The script review focused on workflow entry points, module contracts, critical decision branches and test fixtures. It was not a line-by-line code audit of every helper. The [watcher](../../.agents/skills/poteto-mode/scripts/watch-pr/policy.ts) separates conflicts, review threads, CI and merge gates. Its bootstrap can install dependencies using Bun. The [worktree audit](../../.agents/skills/poteto-mode/scripts/worktree-audit.sh) may fetch a remote and read transcripts. Neither helper ran. The [decision logger](../../.agents/skills/show-me-your-work/scripts/log.sh) appends rows, flattens delimiters and quotes formula prefixes. The [statechart pipeline](../../.agents/skills/statechart/scripts/pipeline.ts) separates chart projection from checking. The [Lean pipeline](../../.agents/skills/statechart/scripts/lean/pipeline.ts) checks axiom preservation across transformations.

Local Node 22.24.0 replay passed 33 TLC report cases, 10 Lean report cases and 15 pipeline checks. For example, the TwoPhase fixture exposes an inconsistent commit in five steps. Its corrected counterpart has no such finding. WithSorry flags both direct and transitive proof gaps. These runs replay committed solver output. They did not execute TLC, install Lean, prove the planner or exercise live integrations.

```sh
cd .agents/skills/statechart/scripts
node --test --test-name-pattern="writes the committed chart and report from TLC's output$" test/cli.test.ts
node --test --test-name-pattern='lean corpus replay' test/lean-cli.test.ts
node --test test/pipeline.test.ts
```

## Alternative ports

These pinned trees were inspected as references only. All four root licenses are MIT. Their installers, hooks, external providers and nested license terms remain separate from Arrakit.

| Reference | Adoptable idea and limit |
|---|---|
| [Pstack Claude](https://github.com/michael-denyer/pstack-claude/blob/ef14a979d2c0769e98d11ec2d45ac0a41ceaea6c/installer/lib/detect.mjs) | Inject platform and PATH for deterministic host detection including Windows executable extensions. No live Windows result here. |
| [Portable Skills](https://github.com/pasevin/pstack-portable-skills/blob/74a304705e9cbf7921ce897af3e1d1ebf0e46aa7/README.md) | The smaller set has 55 skill files and explicitly omits five playbooks. Keep the complete official pin and explain capability gaps. |
| [T3 Code port](https://github.com/subhan-io/pstack/blob/8d9acb24e6772952b0ccd79ec3dacc4a4335d003/skills/poteto-mode/scripts/orch/store.ts) | Separate unit state and SHA-bound verdict records. The sibling plan checker validates heading and checklist text, which cannot replace checking actual evidence. |
| [Open Pstack](https://github.com/ericlitman/open-pstack/blob/30383d5d8f5ed519fb80950d89485aaf4e782900/.claude/skills/verify-open-pstack/scripts/doctor.ts) | Probe available host capabilities in an isolated home. Keep login-dependent checks separate from offline fixtures. |
