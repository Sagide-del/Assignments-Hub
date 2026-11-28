# Teacher planning and evidence exports

## API

All routes are under `/api/v1`, require a current authenticated `TEACHER` account, and derive teacher/school IDs from the authenticated user and database. Request-supplied IDs cannot select another teacher or school.

- `POST /teacher/sow/generate` accepts `{ "subject": "Biology", "grade_level": 10, "term": "Term 1", "year": 2026 }`. The teacher must currently be assigned that subject and grade. Returns a persisted `DRAFT` with 13 validated weeks.
- `GET /teacher/sow` lists the latest 100 owned schemes in the current school.
- `GET /teacher/sow/:id` reads an owned scheme.
- `GET /teacher/sow/:id/pdf` downloads the owned, branded landscape A4 planning document. Active teacher subscription required.
- `POST /teacher/tpad/generate` accepts `{ "term": "Term 1", "year": 2026, "reporting_start": "2026-01-06", "reporting_end": "2026-04-10" }`. Use the school's actual term dates, not this illustrative window.
- `GET /teacher/tpad` lists the latest 100 owned portfolios from the current school.
- `GET /teacher/tpad/:id` reads an owned portfolio.
- `GET /teacher/tpad/:id/pdf` downloads the owned, branded portrait A4 evidence document. Active teacher subscription required.

Generation and JSON previews remain available without a subscription; PDF routes enforce Phase 2's PaywallGuard (403 with `/teacher/subscribe` when inactive). Ownership still applies to paying teachers. Generation is limited to three requests/minute per route; PDF downloads to five/minute. Responses are not cached.

## Scheme generation

Uses the existing AI provider router, DeepSeek configuration, school usage quota and usage logging. No new provider credentials. The provider requires a JSON object, so the prompt returns `{ "weeks": [...] }`; the service saves the validated 13-week array to `weeks_json`.

Every week must be numbered consecutively 1–13 and include bounded, nonempty strand, sub-strand, learning outcomes, inquiry questions, learning experiences, resources and assessment methods. Invalid output returns 422 without saving. Missing curriculum topics return 422 without an AI request. No fabricated fallback scheme is saved. The teacher's school and assignment are rechecked after generation.

CurriculumTaxonomy contains supplied topics, not necessarily verified official learning outcomes. The PDF labels the output as an AI-assisted teacher-review draft and asks teachers to verify it against their current curriculum design. Generation does not certify KICD compliance or officially approve a scheme.

## Evidence semantics

The TPAD portfolio is a stored snapshot, created in a repeatable-read database transaction. It includes its school ID so a later school transfer cannot expose the former school's portfolio.

- Schemes of Work: selected teacher, school, term and year; includes drafts.
- Published assignments: actual `Assignment.createdById`, current school, published and not future-released, **created** within the supplied reporting dates. MasterModule has no teacher-author field; it cannot honestly supply this metric.
- SBA records: actual `SBA_Record`, scoped by teacher, school, term and academic year.
- Report Book marks: separately counted `Assessment_Record`, through its assessment's term/year period.
- CSL: sums approved `hours_logged`; also reports the separate number of approved activities. Only approvals by the teacher within the reporting window and school are counted.

Dates are inclusive UTC calendar dates within the selected year. Explicit dates are required because assignment/CSL records do not contain an official school-term calendar. Historical publication transitions and unrecorded/off-platform activity cannot be reconstructed. Counts are not a quality assessment, formal TSC TPAD submission or appraisal score. The document explains these limitations.

## PDFs and deployment

Handlebars templates escape user/AI text. Puppeteer uses bundled Chromium (as existing PDF modules do), with JavaScript disabled and network requests blocked except inline data assets. The actual Assignment Hub logo is embedded from the existing local brand asset. No arbitrary school-logo URL or external asset is fetched. A per-process render lock and 30-second browser/PDF timeouts bound resource usage. Browsers close on success/failure.

`TEACHER_PDF_CHROMIUM_EXECUTABLE` can select an installed executable. By default the existing `@sparticuz/chromium` runtime is used. Nest copies both `.hbs` templates into `dist/src/pdf/templates` during the build. Existing brand assets are already copied by the build. No schema migration is needed in this phase; Phase 1 teacher tables must already exist.

## Validation

Unit checks cover JSON structure and date boundaries. Optional isolated PostgreSQL HTTP tests use `TEACHER_SUBSCRIPTION_TEST_DATABASE_URL` pointing only to localhost `/teacher_subscription_test`. AI and payment providers are mocked, while actual Puppeteer/Chromium renders the PDFs. They cover persisted schemes/portfolios, current subject assignment, malformed AI output, caller-ID forgery, unauthenticated/student access, unpaid denial, paid PDF download, cross-owner/cross-school denial, expired access, old-school records and accurate CSL hours/reporting periods. Set `TEACHER_PDF_TEST_CHROMIUM` if local Chromium is not `/usr/bin/chromium`.

Validation on 28 November 2026: all 18 new focused checks passed. Full backend suite: 100 suites / 621 tests passed; 10 optional suites / 121 tests skipped. TypeScript checking and production build passed. Real PDFs were opened for visual review; the sample Scheme of Work uses two landscape A4 pages and the sample TPAD portfolio one portrait A4 page. Mocked AI fixture content is demonstration data, not a curriculum recommendation. No production database writes, payment requests or deployment were performed in this phase.
