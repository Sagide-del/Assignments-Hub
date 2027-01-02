# 8. AI generation integration

**Off by default. No paid call was made.** All tests use a fake AI.

| Switch | Turns on |
| --- | --- |
| `CURRICULUM_CONTEXT_ENABLED` | Approved curriculum information in the existing AI prompts |
| `CURRICULUM_GENERATION_ENABLED` | Batches started by a platform administrator. With the first switch, also on-demand documents |
| `CURRICULUM_PUBLISHING_ENABLED` | Publishing approved documents, and reading them |

With the first switch off, every prompt is exactly what it was. With it on, a pipeline whose subject or topic has no approved outcomes also works as before, without curriculum context. `AI_FEATURES_ENABLED`, `AI_ASSIGNMENT_DRAFTS_ENABLED`, `DEEPSEEK_API_KEY` and school quotas still apply.

## One service

`CurriculumGroundingService` (`backend/src/curriculum-registry/grounding.service.ts`) is built on `CurriculumAlignmentService`.

- `find` serves the existing pipelines. It returns nothing when there is nothing approved, and never stops a feature.
- `require` serves batches and guided writing. It refuses and says what is missing.
- `record` stores which outcomes, versions and source pages a saved resource came from, in `curriculum_resource_provenance`.
- `assertCurrent` refuses a resource whose outcomes were changed or withdrawn. `outdated` checks many at once.
- `carry` copies the record of a draft or bank question to the learner's assignment question.

The record also holds the model, tokens and cost. A question is asked to name the one outcome it assesses; without a usable answer it keeps every outcome it was written from. Withdrawn or changed outcomes block approving and publishing questions, modules, document-based assignments and early years activities. Existing assignments, answers and results are never changed.

It selects by grade, subject, strand, sub-strand or chosen outcomes. A free-text topic must match a sub-strand closely; otherwise nothing is used.

## Pipelines

| Pipeline | Connected | Saved provenance |
| --- | --- | --- |
| Question bank from a document, text or source | Yes | Each question |
| Module notes and questions; module enrichment | Yes | Module |
| Schemes of work | Yes, as a subject outline | Scheme |
| Lesson plans | Yes, by the week's sub-strand | Plan |
| Assignments from uploaded documents | Yes | Artifact |
| Form assignments (API only; no screen calls it) | Yes | Each question. Its reference is sent back when the assignment is saved |
| Learning Coach lessons | Yes | Lesson; model and cost are not kept |
| Early years activities | Yes, except the "values" area, which has no design | Activity |
| Verified-outcome questions and recall cards | No. They already use their own verified outcomes | Existing fields |
| Holiday assignments | No such feature. Teachers use assignments with dates | |
| Loop revision | It rotates published modules, which are connected. Revision exercises can also be written in a batch | Module or document |
| Career guidance | No. It uses rules and saved data, not AI | |
| Mapping of uploaded source documents | No. It sorts references | |
| Cheat sheet diagrams | No. They draw existing notes | |
| Skills courses, timetable, CSL tagging, report comments | No. They do not teach a curriculum subject | |

Labs, instruments and simulations do not use AI and were not changed.

## Readiness by resource type

If every record without a problem were approved. Today, with nothing approved, all are blocked. Tested on a throwaway database.

| Resource | Needs, beyond outcomes | Subjects ready |
| --- | --- | --- |
| Notes, worksheets, assignments, practice questions, revision, practical and laboratory activities | Nothing | 250 of 250 school subjects |
| Lesson plans, schemes of work | Learning experiences and inquiry questions | 250 of 250; 8 lack a few sub-strands |
| Examinations, marking guides | Assessment methods or rubric | 211 of 236, the other 25 in part; teacher education 19 of 30, the other 11 in part; not offered in pre-primary |
| Assessment rubrics | Assessment methods or rubric | 220 of 250, the other 30 in part; teacher education as above; in pre-primary these are observation rubrics |
| Teacher education guides, journals, case studies, templates and aids | Nothing | 30 of 30 |
| Teacher education sample lesson plans | Learning experiences and inquiry questions | 30 of 30; 3 lack a few sub-strands |
| Mock examinations | Assessment methods or rubric | 0 of 30 |

What is missing is listed in `6-missing-content.md`.

## Batches

Curriculum registry, Generate content. The administrator chooses level, subject, strand, sub-strand, content, difficulty, quantity and audience. "Check this request" uses no AI and shows the jobs, AI requests, skipped sub-strands, tokens and cost. What the repository already holds for the same outcomes, content, difficulty and audience is subtracted, unless `again` is sent. A budget is needed to start; a request estimated above it is refused, and jobs stop once it is spent. Jobs running at the same moment can pass it by one AI request each.

Costs use `AI_PRICE_INPUT_USD_PER_MILLION` and `AI_PRICE_OUTPUT_USD_PER_MILLION`. The defaults, 1.32 and 3.96, are the peak rates of DeepSeek V4 Pro, read from its own price page on 24 December 2026. Check them again before a large batch. Estimates use planned answer lengths, not measured ones.

 Jobs run in the existing content queue; a retry continues after what was saved, and repeated requests are reused.

- Questions go to the existing question bank as unapproved rows.
- Documents go to the existing document store as drafts, under Generated documents. A document with a missing section, a claim of KICD approval or text that already exists is not saved.

## Review and publishing

A person approves each document. Editing it removes approval and publication. A publication names an audience and can be limited to a school, subscribers, dates, or one week of a repeating cycle. Learners see only their own grade and subjects.

Approval proves that a person checked the text. The system cannot prove that generated text is faithful to the curriculum.

## On-demand writing

Teachers and trainees get "Write from the curriculum" under My documents when it is switched on. A teacher needs an active subscription and must teach the grade and subject. The document stays private.

## Teacher-trainee exams

On Trainee exams, an administrator asks for questions on a diploma subject. Each topic is written once from its approved outcomes, checked blind by a second request, and saved as a private draft. Trainees see questions only after an administrator publishes them, and taking an exam makes no AI request. `TRAINEE_EXAM_MONTHLY_USD` sets the monthly limit (default 5, 0 stops it).

## Trainee topics

A topic has five stages: Understand, See it, Apply, Prepare and Master. An administrator creates it once at **Trainee topics**; a second request checks the teaching decisions; it is saved as a draft and appears only when published. Studying, checking an answer and reviewing use no AI. Writing topics and writing trainee exam questions share one monthly limit (`TRAINEE_EXAM_MONTHLY_USD`, $5 by default). Topics prepared by hand are added with `scripts/operations/load-topic-drafts.cjs`. Topics on disability, braille or Kenyan Sign Language ask for a qualified educator's reading before publishing.
