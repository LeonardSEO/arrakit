---
name: ux-clarity
description: Audit, design, or improve the structure of websites, dashboards and apps. Use for information architecture, task hierarchy, navigation, unclear labels, cognitive load, discoverability, forms, tables and interaction patterns. Preserve functionality, permissions and the design system. Skip requests limited to visual polish, branding or animation.
---

# UX Clarity

Make interfaces easy to understand, navigate, and act on. Organize for users' actual tasks, not the database schema, developer architecture, stakeholder org chart, or the amount of available data. Improve task success and decision confidence rather than optimizing for fewer clicks, fewer elements, or visual minimalism by themselves.

## Choose the right mode

- **Audit:** The user asks for a review, critique, UX heuristics, or why a layout is confusing. Inspect available screens and flows; produce prioritized findings. Do not change code unless requested.
- **Structure:** The user asks how content, navigation, sections, dashboards, or workflows should be organized. Design a proposed hierarchy and justify key choices; do not invent a visual brand.
- **Implement:** The user explicitly asks to fix, reorganize, or build UI. Inspect the existing app, make scoped changes, and verify behavior. Do not stop at a report when implementation is authorized.

Stay within the requested surface. Choose depth independently of mode.

- **Focused** — For a narrow question, identify the task and constraint, give one recommendation and its trade-off, then stop. Skip the full audit. For a small edit, still verify the affected behavior.
- **Standard** — For a screen or flow, inventory the affected tasks, prioritize findings and define acceptance checks.
- **Comprehensive** — For a broad review or restructuring, follow the full workflow across roles, transitions and recovery paths.

## Workflow

### 1. Establish the user's job and available evidence

Start with available screens, routes, components, role rules, analytics and feedback. Identify the actor, job, entry point, success condition, urgency and constraints. Ask only if a missing answer would change a material decision.

When interaction evidence matters and testing is permitted, run the app using its documented setup. Open a browser or simulator, follow the main task by keyboard where applicable, try a narrow viewport and use safe fixtures to exercise empty and failed loads separately. Avoid real submissions or external effects. If blocked, state what you inspected and the smallest check still needed. A screenshot cannot verify an interaction.

Use one evidence label per finding. **Verified** means directly observed in a running interface or reproduced by a relevant test. **Reported** means described by a user or stakeholder. **Inferred** means predicted from code, static images or reasoning. Separate a reported symptom from an inferred cause.

### 2. Inventory the actual information and actions

For the affected scope, map each route, section, dataset, action, filter, and state to a user task. Note repetition, hidden actions, ambiguous labels, dead ends, misplaced settings, missing recovery paths, and information users must compare side by side.

For journeys spanning screens, trace entry → decision → action → confirmation → return. At each transition check what carries over, what the user must remember and how they recover. Read [Cognitive load](references/cognitive-load.md) for repeated decisions, context switching or competing actions.

Classify elements as:

- **Primary:** Needed to complete the current user's principal task or urgent next action.
- **Supporting:** Needed to understand, compare, or confidently complete that task.
- **Secondary:** Useful but not typically needed in the current task state.
- **Administrative:** Configuration, historical reporting, and maintenance outside the active workflow.

This is a per-role, per-context classification, not a universal ranking. Preserve essential status, safety, consent, price, and error information even if visually secondary.

### 3. Fix structure before decoration

Organize around user mental models and lifecycle stages. Give each concept a clear canonical location, while providing contextual links when several entry points are useful. Avoid displaying duplicate-looking items without explaining their distinct identity, version, or scope. Use labels users recognize; explain what a destination contains or what an action does.

Determine separately:

1. **Global IA:** Major destinations and their relationships.
2. **Local IA:** Sections, subtasks, and views within a destination.
3. **Task hierarchy:** What should users see and do first, next, and optionally.
4. **Visual hierarchy:** Reading order, alignment, headings, whitespace, density, and action emphasis using the existing visual language.
5. **Interaction states:** Default, selected, loading, saved, empty, invalid, cancelled, and recovered.

Give the most important task or coherent group of tasks clear priority. Allocate useful space and attention while keeping the context needed for correct decisions visible alongside the work. Do not assume every page must have exactly one action or focal point; keep independent urgent actions discoverable when the workflow requires them.

**Make text earn its place.** Remove repetition and filler. Keep consequences, costs, missing values, blockers and unsaved changes visible at the point of action. Put secondary definitions and history behind named, keyboard- and touch-accessible controls. Preserve accessible alternatives. Never rely on tooltips for essential context.

Follow an existing approved product reference for visual consistency while preserving task-specific patterns: an editor remains an editor and a list remains a list. Keep product-specific colors, dimensions, and component styling in the product's design guidance rather than turning them into universal UX rules.

### 4. Choose the least confusing interaction pattern

Read [Pattern selection](references/pattern-selection.md) when deciding between pages, tabs, segmented controls, accordions, filters, tables, cards, summaries, and drill-downs. State *why* a pattern fits and *when it would be worse* than the alternative.

Core guardrails:

- **Tabs:** Use for peer views or modes within the same context. Do not hide information users need to compare simultaneously; make active state and labels clear.
- **Accordions:** Use for optional detail and settings, not to bury important actions or conceal a page's purpose.
- **Filters:** Narrow one collection by attributes, including combinable statuses. Show applied filters. A work queue groups items needing action across statuses.
- **Dedicated pages:** Use for genuinely distinct destinations, deep tasks, or complex forms; maintain orientation and an easy return path.
- **Dashboards:** Lead with the decisions, exceptions, and next actions of the actual role, not every metric available. Read [Dashboards, tables, and forms](references/dashboards-tables-forms.md) for operational workflows.
- **Progressive disclosure:** Reveal complexity at the time it becomes relevant, but keep critical tasks, comparison information, and recoverability accessible.

Do not add tabs, accordions, modals, or cards merely to make the page look organized. Often clearer grouping, simpler labels, or reordered sections are enough.

### 5. Evaluate the task path

Use [Heuristic audit](references/heuristic-audit.md) for reviews. For each finding identify the location, role, task, evidence label, likely consequence, severity (0–4), smallest effective fix, trade-off and acceptance check. Rank by task impact, reach, confidence, effort and regression risk.

If the task already works well, explain what supports it and return no findings. If evidence is insufficient, name the gap. Never fill a quota, invent a UX score or present a preference as a defect.

### 6. Recommend or implement, then verify

Preserve routes, data, permissions, keyboard access and capabilities unless a change is explicitly in scope. For implementation, record current behavior, make the smallest effective change using existing components and verify the affected paths against the inventory. Use the [regression checklist](references/validation.md) and relevant [interaction checks](references/interaction-patterns.md).

For uncertain choices, propose a lightweight test from [Validation](references/validation.md). Report only what was tested. Do not invent user outcomes or performance gains.

## Deliverable

Match output to the user's request. For a focused question, give one recommended change and its rationale, not a giant audit. For a substantial review or reorganization, use this compact format:

1. **Goal and current user task:** Role, desired outcome, and relevant assumptions.
2. **Key findings:** Prioritized findings using the fields in step 5. Omit the table and unnecessary redesign sections if there are no issues.
3. **Proposed structure:** Before/after section order or navigation tree; primary, supporting, and secondary content.
4. **Pattern decisions:** Explain tabs versus accordions versus filters versus separate pages only where the choice is material.
5. **Acceptance checks:** Testable tasks, important interaction states, and any unknowns requiring evidence.

In implementation mode, include changed files and checks performed, rather than repeating the whole proposal. Use a diagram or wireframe only when it makes the proposed structure clearer or the user requests one.

## Non-goals and boundaries

- Do not turn a structure audit into a brand refresh, SEO campaign, animation pass, or performance project.
- Do not use aesthetic uniformity to erase necessary distinctions between task states or risk levels.
- Do not use arbitrary rules such as "three clicks," "seven menu items," or "one button per page" as pass/fail thresholds.
- Do not optimize a dashboard by hiding information that must be compared together.
- Do not silently alter permissions, business rules, calculations, analytics semantics, or destructive actions.
- Do not force speculative hooks, browser dependencies, or new UI libraries. Use available tools when they genuinely help.

## Reference routing

- **Choosing a UI organizational pattern:** [Pattern selection](references/pattern-selection.md)
- **Severity, Nielsen-style review, usability checks:** [Heuristic audit](references/heuristic-audit.md)
- **Task-first operational dashboards, tables, filters, forms:** [Dashboards, tables, and forms](references/dashboards-tables-forms.md)
- **Testing assumptions, acceptance criteria, confidence:** [Validation](references/validation.md)
- **Conflicting stakeholder requests and native navigation:** [Worked examples](references/worked-example.md)
- **Source attribution and deliberate adaptations:** [Source notes](references/source-notes.md)
