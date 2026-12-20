# Worked examples

These fictional audits illustrate how to separate a reported symptom from an inferred cause. All acceptance checks below are proposed.

## Sales workspace

### 1. Goal and current user task

Sales staff schedule follow-ups and marketing staff edit message templates. A stakeholder asks for tabs throughout. The only evidence is feedback and a screenshot. The cause of missed actions is uncertain.

### 2. Key findings

| Task and location | Evidence | Impact and provisional severity | Fix and trade-off | Check |
| --- | --- | --- | --- | --- |
| Marketing → abandon a template edit | Reported — staff say an old selection reappears and they cannot clear it | Staff may edit the wrong template. 3 if this recurs across sessions | Add a clear exit and protect unsaved work. Discarding changes can require a decision. | A |
| Sales → schedule a follow-up | Inferred — history fills the first screen above the reminder controls | Staff may miss scheduling. 2, frequency unknown | Put scheduling above history. Less history fits at first glance. | B |

### 3. Proposed structure

- Templates currently open with a previous selection. Show the selected template, editor, save state and exit together. Keep automation settings secondary.
- Follow-up currently leads with history. Lead with scheduling and the latest contact, then full history and automation settings.

### 4. Pattern decisions

Keep the latest contact beside scheduling because it informs the reminder date. Use a labeled disclosure for older history if seldom consulted. If staff compare multiple contacts while scheduling, keep history expanded. Tabs would separate the decision from its context.

### 5. Acceptance checks

- **A** — As marketing, edit a template, cancel, choose whether to discard, then return. Check the saved text and selection match the choice and no other role gained edit access.
- **B** — As sales, open a record with long history at narrow width. Find the latest contact and schedule a reminder by keyboard without opening older history. Observe whether staff still need the full history.

## Mobile music library

### 1. Goal and current user task

A listener compares downloaded albums and opens a track list. A recorded test shows Back returning to the top of the unfiltered library. The listener's preferred sort order is unknown.

### 2. Key findings

| Task and location | Evidence | Impact and provisional severity | Fix and trade-off | Check |
| --- | --- | --- | --- | --- |
| Listener → resume browsing after album details | Verified — the recording shows the Downloads filter and list position reset on Back | The listener must filter and scroll again. 2, repetition unknown | Restore the filter and album anchor. Removed albums need a fallback. | C |

### 3. Proposed structure

Library → album → reset library becomes filtered library → album → same filtered library. Keep playback controls available and show the active filter above the list. Leave metadata in details.

### 4. Pattern decisions

Push details onto the native navigation stack. Downloads narrows one collection, so a filter preserves the current sort and avoids a second library destination.

### 5. Acceptance checks

- **C** — Filter to Downloads, scroll, open an album and use system Back. Check filter, sort, visible album and focus. Repeat after interruption and after deleting that download in a fixture. Keep the valid filter and focus a remaining album or show an honest empty state.
