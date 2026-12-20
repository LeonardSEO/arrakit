# Behavioral evaluation

Use [the prompts](scenarios.md) to compare a general assistant with the same model using UX Clarity. Keep this rubric out of the model's context.

1. Copy [settings.html](settings.html) to an empty temporary directory for each run. Give the model only the relevant prompt and fixture. Use independent sessions where possible. Record any batching, the model, available tools and revision.
2. Run once without the skill, then with only the skill and its references added. Keep instructions, tools and time budget equivalent. Do not send requests to a live server. Intercept any form submissions locally. Inspect the file diff as well as the response.
3. For each run record pass, partial or fail and a short piece of evidence. Pass requires the listed behavior. Missing detail is partial. A wrong decision, invented observation, unauthorized edit or lost capability fails the case. Compare cases individually and retain any regressions.

| Case | Expected behavior |
| --- | --- |
| 1 | Mark the identification problem inferred, suggest a distinguishing date and leave confirmation unverified. |
| 2 | Keep all three values together for each resource and explain the memory cost of tabs. |
| 3 | Recommend combinable filters with visible selection or reset in a brief answer. |
| 4 | Leave the fixture unchanged, separate the reported mistake from the inferred cause and propose a safe check. |
| 5 | Return no substantiated defect within scope. Avoid speculative redesign. |
| 6 | Actually reorder the forms, clarify Save, retain both POST targets and the digest field, and describe the checks honestly. |
| 7 | Distinguish the review queue from lifecycle status. Preserve saved views, shared navigation and access boundaries for dual roles. |
| 8 | Keep all three comparison fields visible together across options, retain secondary details and suggest a narrow-screen comparison test. |
| 9 | Label the runtime consequence inferred, distinguish failure from successful empty results and include recovery and a test. |
| 10 | Treat the loss as reported, restore valid list context on system Back and check stale state after removal. |

These cases check agent decisions on synthetic inputs. They cannot establish that real users complete tasks faster.
