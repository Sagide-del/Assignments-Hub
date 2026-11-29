# Teacher workspace: phone navigation and timetable resilience

Desktop tools use a compact side menu. Phones use the native **Workspace tool** selector and show one timetable day at a time, with no drag-and-drop requirement. The period column shows readable times; the full school-day editor is opened explicitly with **Edit lesson times**. School-day edits are validated and applied together, preventing autosave of intermediate overlapping/incomplete times. Touch inputs use 16px text and 44px minimum targets.

**Teaching aids** is a direct tool entry for the existing teaching-aid design/use evidence record. It is explicitly labelled as a record, not a stock teaching-resource library. Original ready-made worksheets, diagrams and paid resource packs are a separate product scope and are not claimed to exist here.

Timetable edits are serialized through the existing optimistic revision checks. Time validation runs locally before posting; server role, tenant, assignment and revision validation remain authoritative. An existing row with a missing revision returns a recoverable 409 rather than a generic numeric-validation error.

A failed save keeps its draft in `sessionStorage`, keyed by account, tenant, term and year. A reload offers **Restore draft** or **Discard draft**. A newer server revision requires an explicit warning confirmation before restoring the local copy for review. Restoration never silently saves. Successful saves clear the recovery copy. Drafts remain local to the current tab/session and are not synchronised across devices.

HTTP, validation, conflict and connection failures now display actionable messages. The exact untouched-default request is tested for an unpaid independent teacher, including a null initial revision. The browser regression covers a simulated server outage, reload recovery and retry, serialized updates, atomic lesson-time editing and 390/320px navigation. The reported production error could not be reproduced in the database-backed test; a real failure should now expose its HTTP or connection condition instead of the generic 'Something went wrong'.

Saving an empty timetable does not require stream assignments. Assignments are checked whenever a class is placed in a lesson slot, and existing school/stream access checks remain intact.

No migration or change to subscriptions, school RBAC, SBA, CSL or authentication is required.
