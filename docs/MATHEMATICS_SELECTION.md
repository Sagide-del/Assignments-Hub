# Senior Mathematics selection

Applies to Grades 10 to 12. Primary and junior Mathematics is unchanged.

| Who | What they do |
| --- | --- |
| School learner | Sees what the school recorded; cannot change it |
| School administrator | Records it for one learner or up to 200 at once, with a reason |
| Independent learner | Chooses Core or Essential on My Assignments |
| Teacher | Picks from the subjects the school assigned to them |
| Platform administrator | Can correct any record |

- **Nothing is assigned automatically,** not even from the pathway.
- **No recorded choice:** the learner keeps both Core and Essential, as before.
- **Recorded choice:** content for the other subject closes. Work already started, marks and progress stay.
- STEM learners recorded as Essential are allowed and listed as "please check".
- Every change is kept with the person, time and reason.

## For schools

Open Senior mathematics, search or filter, tick learners and choose "Set mathematics for N selected". If another person changed a record meanwhile, that learner is skipped and named.

Assign teachers "Core Mathematics" or "Essential Mathematics". A teacher assigned only "Mathematics" produces work that every senior learner sees.

## Policy still to confirm

Press reports have linked Mathematics subjects to pathways. No official document was verified, so no such rule is enforced. Confirm with KICD or the Ministry of Education:

1. whether STEM learners must take Core Mathematics;
2. whether any other pathway, track or subject combination limits the choice;
3. whether and until when a learner may change;
4. what evidence a school should keep.

Rules: `backend/src/student/student-scope.policy.ts` and `mathematics.service.ts`. Tests: `workspace.database.spec.ts`.
