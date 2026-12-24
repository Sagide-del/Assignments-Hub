# 12. Workspace integration (Phase 3B)

The shared curriculum registry supplies the academic content; the workspaces stay as they were. Nothing here approves
an outcome, turns on AI, or publishes. The three flags stay off by default. With them off, prompts and existing
learner responses are what they were at `92c7a22`.

## How a resource reaches a workspace

1. A batch names its audience and, if wanted, the part of the workspace, the lab and the lab tool. Otherwise the usual
   place for that content type is used. The list of places is code: `backend/src/curriculum-registry/destinations.ts`.
2. The place is kept in the resource's provenance next to outcomes, curriculum version, AI model and cost.
3. After review, publishing creates one publication per place. One resource can have several.
4. The reader's profile, school, grade, subjects, subscription and dates are checked on every read. The place only decides
   where an allowed resource is shown. A learner sees lab activities only for the lab their grade and pathway give them.
5. A publication without a place (all made before this phase) stays in the document list.

A tool can be named only if it exists in that lab. Dance and aural practice in Music Studio are recorded as not built.

## Workspace matrix

"Published" means the reviewed publishing route above. AI columns apply only when the platform switches generation on.

| Workspace | Component | Existing functionality | Curriculum connection | AI connection | Repository | Publishing destination | Remaining gaps |
|---|---|---|---|---|---|---|---|
| Learner | Dashboard | Counts, next work, subjects | Recommends published resources: missed sub-strands first, then started work, then coach priorities | None | Publications, marked answers | None of its own | None known |
| Learner | My Assignments | Assignments, topic sets, module mastery | Purpose (homework, topic, practical, holiday, revision, extra support); questions keep their outcomes | Question bank, topic assignments | Question bank, assignments | `learner.assignments` | None known |
| Learner | KJSEA Mock Test | Mocks, marking, review by area | Marks by sub-strand; difficulty spread on new papers | Question bank | Question bank | `learner.mock-test` | No verified KNEC specification is held, so no official structure is claimed |
| Learner | Learning Coach | Report-card reading, lessons, recovery | Progress by outcome from released results | Lessons, recall cards; model, tokens and cost recorded | Lessons, recall cards | `learner.coach` | None known |
| Learner | STEM Labs (13) | All labs unchanged | Activities show outcomes, tool, steps, evidence, completion | Laboratory and practical activities | Documents, modules | `learner.labs` with lab and tool | Dance and aural tools are not built; a rubric appears only if written in the activity |
| Learner | Learn a Skill | Courses, projects | Optional grade and subject for a course | Course drafts | Skill courses | `learner.skills` | Existing courses are not mapped |
| Learner | My Pathway | Selection guide, Career Compass, rules | Shows practice, strengths, topics to build and competencies from marked work beside each option; rules unchanged | None | Documents | `learner.pathway` | Empty until outcomes are approved and work is marked |
| Learner | CSL Journey | Logs, evidence, approval | Tagging uses Community Service Learning outcomes | Reflection tagging | CSL logs | `learner.csl` | No separate project-suggestion or rubric tool |
| Learner | School Reports | Released report cards | Practice by outcome beside the official card | Comment drafts, always editable by the teacher | Report book | None | None known |
| Learner | My Study Hub | Library, timetable, notes | Diagrams and timetables use weak subjects' outcomes | Notes, diagrams, timetable | Documents, modules | `learner.study-hub` | A timetable covers many subjects, so its curriculum source is not stored |
| Teacher | Curriculum (new page) | None | Confirmed outcomes, own subjects first, then all others | None | Registry | `teacher.resources`, `teacher.assessment`, `teacher.practicals` | Empty until outcomes are approved |
| Teacher | Teaching workspace | Schemes, plans, records, notes, aids | Schemes, plans and notes use approved outcomes | Schemes, plans, notes | Teacher documents | `teacher.planner`, `teacher.resources` | Outcomes are chosen by hand for each lesson |
| Teacher | Assignments | Builder, CSV, marking | Assign a published activity; holiday work from the calendar | Draft questions in the builder (school teachers) | Assignments | None | None known |
| Teacher | Learner insights | Analytics | Progress by outcome for assigned classes only | None | Marked answers | None | Independent teachers have no learners, so none is shown |
| Teacher | CSL approvals | Review and comment | Resources beside approvals | None | CSL logs | `teacher.csl` | None known |
| Trainee | Study | Private documents | All 30 diploma areas can be chosen | Notes, self-assessments, mock examinations | Documents | `trainee.study`, `.assessment`, `.methodology`, `.research` | Learning coach added: private ratings, priorities and written help. Writing needs AI switched on |
| Trainee | Teaching practice | Private documents | Class curriculum (PP1 to Grade 6) with methods from one diploma area | Lesson plans, microteaching, observation | Documents | `trainee.microteaching`, `.teaching-practice`, `.resources`, `.portfolio` | Journals are ordinary private documents |
| Admin | Curriculum registry | Import, review, batches | Status of every subject; test mode for unconfirmed content | Batches, budgets, spending | All of the above | Any place above | None known |

## Rules worth knowing

- **Chosen learners**: an assignment can go to a class, a stream, or named learners the teacher is allowed to teach. Nobody else sees it.
- **Coverage** counts only outcomes a teacher records in the records of work. Plans and schemes count as planned. Learner results are shown beside coverage and never change it.
- **Calendar**: the platform's dates apply unless a school replaces one with its own. Schools can add terms, holidays and examinations.

- **Progress by outcome** counts released, marked answers to questions that name one sub-strand. Fewer than three answers
  gives no judgement. The bands (80% secure, 50% developing) are practice bands, not official achievement levels.
- **Budgets**: the highest possible cost of a request is held before it is sent, under a database lock, so requests running
  together cannot pass the budget. A failed request keeps its hold, because the provider may still charge for it. Prices
  come from configuration and are shown as unconfirmed until `AI_PRICES_CONFIRMED="true"`.
- **Curriculum status** is worked out from the review: Confirmed, Provisional or draft, Unverified, Withdrawn. Only
  Confirmed reaches customers or ordinary generation.
- **Testing unconfirmed curriculum** needs `CURRICULUM_PROVISIONAL_TESTING_ENABLED="true"` and never runs in production.
  The answer is shown once to a platform administrator and never stored, so it cannot be approved or published.
- **Term dates** are entered by an administrator. None are supplied.

## Tests

`backend/src/workspace/journeys.database.spec.ts` runs the five customer journeys over HTTP with a fake AI. `frontend/scripts/workspace-activation.browser.cjs` covers the screens added after Phase 3B.

`frontend/scripts/workspace-resources.browser.cjs` follows all five customer profiles on a real local API.
`backend/src/curriculum-registry/generation.database.spec.ts` covers the ledger, assignments, progress, trainee writing and test mode.
