# Editable teacher workspace

## Entry point and design

`/teacher/productivity` is a teacher-only workspace, linked from the teacher sidebar. Seven compact tabs cover timetable, schemes, lesson plans, work records, lesson notes, learner conduct and TPAD portfolios. It uses the existing authenticated API and assigned class roster. Core documents are edited within the platform, not stored as photographs.

Desktop uses a five-day timetable and document list/editor layout. Phones show a selectable single day, touch-friendly class dropdowns and a stacked editor. Native drag-and-drop is an additional desktop option, not the only way to place a class. Timetable saves are debounced, serialized, and recoverable after a network error; revision conflicts require reloading. Manual edits warn before switching workspace tabs, navigating through the sidebar or closing the page. Editors are locked during saves so a response cannot overwrite new typing. PDF buttons are disabled while current document edits are unsaved.

`/teacher/subscribe` exposes the existing KES 199 / 30-day teacher subscription. No STK request occurs merely by opening a page. Pending payment status can be refreshed; a confirmed subscription unlocks exports. Subscription access does not bypass document ownership or class restrictions.

## Storage and migration

Additive migration `20261128203000_teacher_editable_workspace` creates Teacher_Timetable, Lesson_Plan, Records_Of_Work, Lesson_Note, Conduct_Record and Teacher_Evidence. It adds revision/updated_at to Scheme_of_Work. Teacher IDs match the existing integer User IDs.

New records are school-bound, indexed by owner/school and foreign-key protected. Timetables are unique per teacher/school/term/year; work logs also by week. School identity cannot silently cascade onto documents during a user transfer. All updates use an expected revision, returning 409 on conflict. No existing student, school administration, payment, SBA or CSL service behavior is changed.

## API additions (under /api/v1)

- GET/POST `/teacher/timetable?term=Term%201&year=2026`: fetch/save `{term,year,revision,timetable_json:{periods,slots}}`. A new record uses no revision; subsequent saves include its revision. Periods contain `{id,start_time,end_time,kind:LESSON|BREAK|LUNCH}`. Slots contain `{day,period_id,assignment_id}` where assignment_id is a TeacherAssignment ID, not a subject string. Free cells use null. Times must be ordered and non-overlapping; at most 24 periods / 120 cells.
- GET `/teacher/timetable/pdf`: same term/year query.
- PATCH `/teacher/sow/:id`: `{revision,weeks_json}`. AI generation remains exactly 13 weeks. Teacher edits can add/remove weeks (1–53), with consecutive numbering and all required fields. Edits remain drafts.
- GET `/teacher/sow/:id/word`: Word-compatible `.doc` HTML export, not DOCX. Requires the same paid entitlement as PDFs.
- GET `/teacher/lesson-plan?term&year`; POST `/teacher/lesson-plan/generate` with `{scheme_id,week}`; GET/PATCH `/teacher/lesson-plan/:id`; GET `/teacher/lesson-plan/:id/pdf`. AI uses an owned scheme week and current teaching assignment. Edits change outcomes/activities/assessment and require revision.
- GET/POST `/teacher/records/:week?term&year`: work entries `{id,date,assignment_id,topic,source}`. Dates must be in the selected year. Entry arrays are bounded at 100. Entries can be removed through normal editing.
- GET `/teacher/records/:week/suggestions?start=YYYY-MM-DD&end=YYYY-MM-DD`: optionally import the teacher's published assignment activity for a window up to one week. These are suggestions, not proof that teaching happened.
- PATCH `/teacher/records/:week/check` with `{term,year,revision,reported:boolean}` records the teacher's declaration of an HOD review. It is explicitly not an authenticated HOD signature. Any subsequent work-log edit clears that declaration.
- GET `/teacher/records/:week/pdf?term&year`.
- GET/POST `/teacher/lesson-note`; PATCH `/teacher/lesson-note/:id`; GET `/teacher/lesson-note/:id/pdf`. Save uses `{assignment_id,topic,content_html,revision?}`. The editor supports formatting and existing upload/link tools. Server-side sanitize-html strips scripts, event handlers, unsafe schemes and base64 images. Only HTTPS references are retained. PDFs do not fetch remote images.
- GET/POST `/teacher/conduct`; PATCH `/teacher/conduct/:id`; GET `/teacher/conduct/pdf`. Create/edit uses `{student_id,date,incident,action_taken,revision?}`. Both positive conduct and incidents are supported. Existing teacher scope functions enforce assigned stream and school access. Export includes only currently assigned learners.
- GET/POST `/teacher/productivity/evidence?term&year`; PATCH `/teacher/productivity/evidence/:id`: supporting references `{term,year,kind,title,notes,url?,applicable,revision?}`. HTTPS links are validated and stored; never fetched by the server.
- DELETE `/teacher/productivity/:kind/:id`, where kind is plans/notes/conduct/evidence; owner-only.
- GET `/teacher/productivity/capabilities`: public schema-backed readiness only, returns teacherProductivityVersion=2 and pdfPaywall=true; no teacher/student data.

Every PDF route and the Word route applies PaywallGuard, owner validation, no-store responses and export rate limits. AI generation is rate-limited and uses the existing school AI quota/router. No payment was initiated in development tests.

## Portfolio evidence and honest status

TPAD generation now snapshots editable documents and references, and its PDF includes them after the evidence summary/checklist. Each category is AVAILABLE_IN_WORKSPACE, EVIDENCE_RECORDED, TEACHER_MARKED_NOT_APPLICABLE or NOT_RECORDED. There is no invented completion percentage or automatic official approval.

The supplied 18-category list is a workspace planning checklist, not represented as a verified mandatory TSC checklist. Timetables, schemes, plans, work records and current lesson notes are included when actually present. Assessment/CSL evidence is derived from recorded activity. Meeting minutes, IEPs, CPD, appraisal records, observations, ICT evidence and teaching aids need the teacher's actual evidence. Student lab activity is not misrepresented as teacher ICT integration. Supporting files are referenced; remote PDFs/images are not downloaded or merged. The teacher can link a privately stored document, but should avoid public learner data.

Evidence snapshots include up to 100 schemes, plans, notes and supporting references, 53 work-log weeks and 200 current-scope conduct entries. Notes are labeled as the current collection because they do not have term/year fields. Draft schemes are not relabeled approved. The generated portfolio is a platform evidence file, not an official TSC submission.

## Deployment and testing

The frontend deployment workflow stops before publishing unless the new schema-backed API is ready. It creates a disposable teacher_subscription_test PostgreSQL database, applies migrations, and runs real teacher document/subscription integration tests. Chromium is installed before these PDF tests. Browser checks exercise all seven tabs at desktop and phone widths, automatic save/reload, storage-error retry, document editing, PDF download and absence of automatic STK calls.

The existing Grade10SelectionGuide contained an ES2021 replaceAll call despite an ES2020 target; the equivalent global-regex replacement removes the pre-existing deployment type-check failure without changing guide behavior.

Remaining roadmap items from the supplied discussion—student proxy mode, dual-mode school configuration, a pilot rollout and authenticated HOD/official TSC review workflows—are separate features. This update does not claim to implement them.

## Validation results

On 28 November 2026: the complete backend suite passed 635 tests (121 optional tests skipped); an additional malformed-input check was added and passed in the focused validation suite. TypeScript checks and both production builds passed. Production-build browser checks passed all seven tabs, desktop drag-and-drop, 320/390/1440px layouts, timetable persistence and storage-error retry, scheme/lesson/note editing, work/conduct entry, the evidence checklist, PDF downloads and zero automatic STK calls. Existing unified login browser checks also passed for all four roles. The additive migration was applied to isolated PostgreSQL. Production readiness must be confirmed separately by the deployment workflow.

Historical conduct evidence is also permission-checked: portfolio list responses omit document bodies, and detailed reads/PDFs recheck every snapshotted learner against the teacher's current assigned streams. A portfolio containing learners no longer assigned to that teacher is blocked until regenerated. The PostgreSQL integration checks verify revocation after a snapshot has been generated.

The full local reproduction with the CI database configuration passed 752 tests (5 optional tests skipped). Hosted CI now preserves a JSON integration report and exposes failed-test details as GitHub annotations; the integration runner uses the same 3 GB Node heap budget as the assessment stage. Test failures continue to block publishing.

## Node runtime and sanitizer compatibility

The backend and deployment workflow use Node 22 LTS (at least 22.12), selected by `backend/.node-version`, package engines and GitHub setup-node. Keep sanitize-html pinned at patched 2.18.2. Its maintained parser is ESM; Jest 29 converts only the parser dependency graph using the existing TypeScript compiler. Production uses native Node 22 module support. Application TypeScript diagnostics, sanitizer behavior and security tests remain enabled.

The earlier CI migration output was successful. The failure came from Jest loading the ESM parser after a clean dependency install; a cached local installation had used an older parser. Validation now uses a genuinely fresh npm ci and the supported Node runtime. Older Node-20-compatible sanitizer releases have published XSS advisories and were not shipped as the fix. The public teacher capability check includes runtime compatibility, and publishing waits for it. If Render has an explicit NODE_VERSION environment override, it must also select Node 22.

On 29 November 2026, a clean npm ci with Node 22.23.5 and the patched sanitizer passed 752 database-enabled tests (5 optional tests skipped), both production builds, real PDF checks, all seven workspace browser flows and the four-role unified login browser checks. The built backend also loaded the native sanitizer successfully outside Jest.
