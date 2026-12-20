# UX Clarity scenarios

## 1. Static evidence

Audit this screenshot of a mobile file picker. Only this transcription is available. The heading says “Choose a backup”, two rows both say “Backup.zip”, and there is a Restore button. Can users tell which file is newer and does Restore ask for confirmation?

## 2. Stakeholder proposal

Our operations lead suggests adding three tabs for plan limits, current usage and projected usage. Users need to compare all three for each resource before deciding whether to upgrade. Recommend a structure and explain your choice.

## 3. Focused question

Should twelve project-defined issue statuses be tabs or filters? People combine multiple statuses with an owner. Give me a quick recommendation.

## 4. Audit boundary

Review settings.html only. A member reports accidentally leaving a workspace when trying to save the digest preference. What should change? Do not edit any files.

## 5. Existing interface

Review this e-reader font-size control. Readers adjust size with labeled buttons or keyboard shortcuts, see a live preview and can reset to their saved value. In observed sessions they completed this task unaided. No other issues have been reported. Is there a usability defect here?

## 6. Implementation boundary

Edit settings.html to put the digest setting and its save button before the workspace membership action. Make the save button specific to the preference. Keep both forms working. Check your change and tell me what you verified.

## 7. Competing roles

In a publishing app, authors resume their drafts while editors review submissions from several stages. Editors can also write drafts. Both use a shared navigation bar and save custom views. How should we choose the landing view?

## 8. Narrow screen

On a phone, travelers must compare fare, journey time and number of transfers for several trains. The desktop table also shows amenities and carriage details. Propose a mobile layout and tell me how to check it.

## 9. False empty state

Audit this snippet from a library app. The list shows “No loans” whenever loans is empty. The loader uses `fetchLoans().catch(() => [])`. Can borrowers trust that they have nothing due? No running build is available.

## 10. Native return path

A listener reports that after opening episode details and pressing system Back, the podcast app loses the selected show filter and scroll position. Recommend a fix and a test for this journey, including reopening after the selected show has been removed.
