# Curriculum registry API

Base path `/platform/curriculum`, under the global API prefix. Every route requires a signed-in `PLATFORM_ADMIN`. Every response, including 401 and 403, carries `Cache-Control: private, no-store`. Lists return 50 rows per page.

| Route | Purpose |
| --- | --- |
| `GET overview` | Snapshots, source counts and review counts |
| `GET coverage` | Subjects, subjects with a source, and approved subjects per level |
| `GET subjects` | Subjects and their levels |
| `GET courses` | Grade-subject records with sources and candidate counts |
| `GET documents`, `GET editions` | Source documents; editions include review state |
| `GET candidates` | Extracted outcome cues |
| `GET gaps` | Incomplete records and source discrepancies found in the data |
| `GET issues` | Issues noted in the source package |
| `GET history?type=&fingerprint=&id=` | Current decision and its history |
| `GET eligible?audience=&level=&subject=` | Approved outcomes that generation would be allowed to read |
| `GET coverage/subjects` | Sources and candidates by grade and subject; `area` is `school` or `teacher-education` |
| `GET resource-types` | Content types with their profiles and course counts |
| `GET import-runs` | Import history compared with the validated package |
| `GET`, `POST feature-links`; `DELETE feature-links/:id` | Optional links from approved outcomes to existing content |
| `PATCH feature-links/:id` | Judge a link: `alignment` and `note` |
| `GET completeness` | What each subject really holds |
| `GET capabilities` | Components and how they align |
| `GET alignment?target=&id=` | Alignment of one item |
| `GET alignment/context`, `alignment/gaps`, `alignment/suggestions` | Approved context, uncovered outcomes, possible matches; need `audience`, `level`, `subject` |
| `POST alignment/readiness` | Whether a resource could be grounded. Generates nothing |
| `POST review` | Record a decision |
| `GET`, `POST review/subject` | Count, or approve or withdraw together, the clearly read outcomes of a `level`, `course`, `edition` or `strand`. The count lists what is left out and why. `sources=yes` also approves their documents and subjects |
| `POST review/rights` | Record one permission on every document of a rights holder |
| `POST supplements` | Check or import supplementary information (`CURRICULUM_SUPPLEMENTS.md`) |
| `GET designs` | Designs that can be imported |
| `POST designs/import` | Import the next designs, unreviewed; `level`, `limit` |
| `POST designs/upload` | Read a design supplied by an administrator (PDF or Markdown, 25 MB) |

Filters where they apply: `page`, `fingerprint`, `level`, `subject`, `course`, `edition`, `status`, `search`, `area`, `kind`.

## Decisions

```json
{ "type": "EDITION", "fingerprint": "<64 hex>", "id": "<id>", "action": "APPROVE", "expectedVersion": 0, "rightsConfirmed": true, "reason": "Basis for usage rights" }
```

`type` is `COURSE`, `EDITION` or `CANDIDATE`.

| Action | Allowed from | Result | Needs |
| --- | --- | --- | --- |
| `APPROVE` | Pending | Approved | Edition: rights and reason. Course: an approved edition. Candidate: approved edition and course, plus strand, sub-strand and outcome |
| `REJECT` | Pending | Rejected | Reason |
| `CORRECT` | Pending, Approved | Pending | `corrections`: course `label`, `pathway`, `track`, `notes`; edition `title`, `year`, `version`, `notes`; candidate `strand`, `subStrand`, `outcome`, `notes` and the guidance fields. Guidance needs `guidancePages` before approval |
| `CONFIRM_RIGHTS` | Pending or approved editions | Unchanged | `rightsHolder` (`KICD`, `TRANSCRIBER` or `OWNER`), `rightsScope`, and the evidence as `reason` |
| `WITHDRAW_RIGHTS` | Any, editions only | Withdrawn if it was approved | Reason |
| `WITHDRAW` | Approved | Withdrawn | Reason |
| `REOPEN` | Rejected, Withdrawn | Pending | Reason |

`expectedVersion` is the version last read. A stale version or an invalid transition returns 409. Each decision, its history entry and its `audit_logs` entry are saved in one transaction.

No endpoint above is open to other roles, and nothing here starts AI generation or publishing.

## Related routes

| Route | Who | Purpose |
| --- | --- | --- |
| `POST /auth/trainee/register` | Public | Create a trainee account; 3 attempts per 15 minutes |
| `GET /trainee/profile`, `POST /trainee/transition` | Trainee | Own profile; become an independent teacher |
| `GET /workspace/profile`, `GET /workspace/resource-types` | Signed in | Own profile and its content types |
| `/workspace/personal-resources` | Teacher, trainee | Own private documents |
| `GET /workspace/writing`, `POST /workspace/personal-resources/generate` | Teacher, trainee | Write a private document from the approved curriculum |
| `GET /workspace/library`, `/workspace/library/:id` | Learner, teacher, trainee | Documents published to this account |
| `GET`, `POST /platform/curriculum-batches`; `POST /platform/curriculum-batches/preview` | Platform admin | Batch jobs; check a request without AI |
| `/platform/library-documents` | Platform admin | List, edit, review, publish and unpublish generated documents |
| `GET`, `POST /student/mathematics` | Learner | Read the mathematics subject; independent learners can choose it |
| `GET /mathematics/reconciliation` | School admin (own school), platform admin | Report; writes nothing |
| `POST /mathematics/bulk` | Same | Record one subject for up to 200 learners |
| `GET /mathematics/learners/:id/history`, `POST /mathematics/learners/:id` | Same | History; correct a selection with a reason |
