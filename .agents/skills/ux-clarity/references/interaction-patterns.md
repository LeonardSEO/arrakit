# Interaction checks by pattern

Use the rows relevant to the changed controls. Prefer the platform's established widgets. Check keyboard operation and the name, role and state exposed to assistive technology where tools allow. On native apps use the platform's equivalent focus and navigation conventions.

| Pattern | Acceptance check |
| --- | --- |
| Tabs | Tab into the selected tab. Move with the appropriate arrow keys. For manual activation, use Enter or Space. Verify the selected state, associated panel and next focus target. |
| Accordion | Toggle a heading button with Enter or Space. Its expanded state matches the panel. Collapsed content leaves the tab order. |
| Modal dialog | Check the accessible title and initial focus. Keep focus inside while modal. Test Escape and a visible dismissal action, including unsaved edits. Return focus to the opener or a logical successor. |
| Sortable table | Check row and column header associations. Activate sorting by keyboard and verify the current direction is announced and row actions still identify their record. |
| Form | Check persistent labels and required state. Submit invalid input in a fixture. Confirm errors identify and link to affected fields, corrections retain other values and focus helps recovery. |
| Dynamic results | Trigger loading, completion and failure. Verify important changes are announced once, routine refreshes leave focus alone and retry remains reachable. |

If only markup is available, record the control wiring inspected and leave keyboard and assistive-technology behavior unverified.
