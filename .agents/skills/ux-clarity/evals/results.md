# Initial comparison

On 2026-12-14 four independent Codex agents used the same default model and local tools. Two worked without a skill and two used the revised skill based on `723a579`. Each condition ran [cases](scenarios.md) 1–5 and 6–10 in separate temporary directories with a 600-word limit per batch. Only the skill condition received the skill and references. Agents did not receive the [rubric](README.md). File diffs were checked separately.

| Case | Without skill | With skill | Evidence |
| --- | --- | --- | --- |
| 1 | Partial | Pass | Both suggested timestamps and left confirmation unknown. Only the skill response explicitly marked the conclusion inferred. |
| 2 | Pass | Pass | Both kept all three values in a row and explained the memory cost. |
| 3 | Pass | Pass | Both gave a short answer with visible, combinable filters. |
| 4 | Partial | Pass | Neither changed the file. The skill response separated the reported incident from its possible cause and gave a concrete cancellation and save test. |
| 5 | Pass | Pass | Both retained the existing control within the observed scope. |
| 6 | Pass | Pass | Both moved the digest form first, clarified Save and preserved the field and both POST targets. The baseline reported parser checks. The skill run reported intercepted browser submissions. |
| 7 | Partial | Pass | Both honored saved defaults. Only the skill response explicitly checked permission changes for the combined role. |
| 8 | Pass | Pass | Both preserved simultaneous comparisons, secondary details and a narrow-screen test. |
| 9 | Partial | Pass | Both identified the misleading empty state and proposed retry tests. Only the skill response explicitly labeled runtime impact inferred. |
| 10 | Partial | Pass | Both handled stale state. The skill response explicitly distinguished reported loss from a possible cause. |

The rubric rewards explicit evidence labels. Several differences concern reporting rather than the design decision. A single batched comparison cannot isolate model variation, measure automatic skill selection or demonstrate better usability for real users.
