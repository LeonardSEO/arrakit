# Agents and optional skills

[AGENTS.md](../AGENTS.md) is the common entry point. Keep implementation constraints in the build, compiler, graph and tests. The installer copies files only. It does not configure providers, grant permissions or call models.

## Install a subset

From a target directory, point `arrakit_root` at this checkout and run the preview first.

```sh
node "$arrakit_root/packages/skills/index.js" --list
node "$arrakit_root/packages/skills/index.js" --skill architect --skill tdd
node "$arrakit_root/packages/skills/index.js" --skill architect --skill tdd --apply
```

The packaged executable is `arrakit-skills`. Repeat `--skill` for additional IDs. Without selectors the installer retains the complete collection, including its lockfile. A subset leaves any existing lockfile alone. It includes local Markdown links transitively and retains license files. For example, selecting `principle-explain-the-number` also installs `benchmark-checklist`. Selecting `poteto-help` brings in most pstack guides, referenced skills and dormant Benny material. Prose suggestions to consult another skill are optional. Inspect the preview before applying. Unknown names, existing conflicts and linked parent directories stop the operation. Record newly created files and preserve local edits when rolling back.

In a full checkout, `pnpm agents:link` creates Claude and OpenCode links to the same skill directory. It preserves conflicting locations. A standalone skills install has no workspace scripts. Point the host at the installed directory if necessary.

## Local integration checks

| Host | Observed locally | Remaining check |
| --- | --- | --- |
| Codex CLI 0.179.0 | App server listed architect and tdd in a fresh project | Model execution |
| Claude Code 2.1.339 | SDK initialization listed both commands via the project link | Model execution |
| OpenCode 2.4.6 | Standalone debug configuration resolved the project's AGENTS.md instruction | Skill discovery and model execution |
| Cursor | Project rule points to AGENTS.md. No Cursor executable found on PATH | Runtime rule and skill discovery |
| T3 Code | Installed launcher reported that the desktop app was missing | Provider-specific discovery |

`node tooling/agent-audit.js --probe` repeats the first three checks with installed CLIs on macOS. It uses a temporary home and project, explicit environment variables and a network sandbox. Only OpenCode needs loopback for its standalone server. The checks send no task prompts. Missing hosts cause a nonzero exit. These observations cannot establish model behavior or compatibility with other versions.

## Audit and overlaps

Run `node tooling/agent-audit.js` to check the [audit](../tooling/policy/agent-audit.json). After a reviewed upstream change, regenerate with `node tooling/agent-audit.js --write` and inspect the diff. The automated test compares the inventory against the skill lock.

- The 83 entry files comprise 63 manual invocation hints, 17 using host defaults and three dormant Benny references. One default entry also has a hidden hint. Providers may interpret these fields differently. Keep high-impact workflows such as setup and automation explicit.
- No unresolved relative Markdown links were found by the inventory scanner. Fenced examples, prose references and external URLs are outside that check.
- Six entry files exceed 16,000 UTF-8 bytes. Load design and Lean reference files on demand. Source sizes include Markdown, JS, shell and Python in the skill directory joined by newlines. Byte counts are independent of tokenizer and host context policy.
- The model examples in arena, poteto-mode, setup-pstack and swarm are upstream references. Check the available provider and budget before delegation. Tool mentions flag text for review, including examples. The template supplies Playwright. It does not provision external MCP services, tmux, Lean, agent-browser or cloud accounts.
- The entry licenses comprise 80 MIT, two Apache-2.0 and one CC BY 4.0. Preserve individual terms and notices. Design assets have separate credits and restrictions. See [third-party notices](../THIRD_PARTY_NOTICES.md).

| Review group | Project decision |
| --- | --- |
| Test policy | Prefer the targeted tdd workflow for regressions. Reserve the broader test-driven-development workflow for explicit requests. Record browser evidence once. |
| Approval scope | Use brainstorming for unresolved choices. Existing user decisions govern reversible work. Installer, publication, communication and external-service examples do not grant permission. Keep review independent. |
| Design | Choose a single visual direction consistent with the product. Apply the focused UI review only where relevant. |
| Writing | Use unslop for prose and unslop-design for visuals. The product comment rule does not apply to documentation. |
| Delegation | Keep model choices and budgets explicit. Do not start a team or an automation solely because an example names one. |

## Prove enforcement without instructions

`node --test tooling/tests/agents.test.js` checks a fresh pair of features with no project instructions. A private dependency fails and switching to a public command clears the diagnostic. The full Arrakit integrity gate separately checks the distribution's instruction files, so deleting those files from a full checkout still fails integrity.

With Chromium and FFmpeg installed, run `ARRAKIT_BROWSER_TESTS=1 node --test tooling/tests/agents.test.js` in a POSIX shell. A temporary application with no agent files generates Orders, catches a storage write in the view, replaces the broken implementation and verifies **Submit order** at two widths. Inspect the HTML, screenshots, traces and videos under `artifacts/agent-evidence/`.

The scripted repair exercises the developer tools. No fresh model session was run. Agent comprehension, autonomous diagnosis and human interventions remain unmeasured. Use the [agent study](../tooling/evals/README.md) to record those observations separately.

## Candidate-level coverage

Run `node tooling/line-audit.mjs > artifacts/line-review.jsonl` after creating the artifacts directory. Optionally pass the original instructions.jsonl path as the first argument to check its SHA-256 against the pinned index. The report binds each candidate to a file, line, text hash, rationale, decision IDs and evidence targets. It contains references rather than original text.

The 106 explicit principle decisions are line reviews. The other 3,201 lines receive a policy by source group. A linked runtime check does not imply that every sentence in the same source is enforced. Keep examples, report fixtures, optional solver setup and dormant automations distinct from active rules. An independent semantic review of these grouped lines remains open.
