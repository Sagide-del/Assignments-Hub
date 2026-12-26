# Curriculum integration handover

The administrator steps, the simulated copy and the production settings are in `ADMIN_CONTENT_GUIDE.md`.

## Existing questions (2026-12-25)

Read-only investigation, backup and restore plan, tests and blockers: `QUESTION_PRESERVATION.md`. In short: the live bank is very small (about 4 questions, estimated), exact counts await an approved read-only job, and the old Render-era database is not accessible. Nothing was restored.

## Lighter edge routing (2026-12-26)

About 1 in 40 live requests got a 503 `FunctionThrottledError`: the CloudFront routing function did too much work per request. `edgeCode()` in `frontend/scripts/generate-routing.mjs` now writes a much lighter function. The build stops if it ever routes an address differently from `routeRequest()`.

## Study Hub practice tools (2026-12-26)

- **My mistakes:** `GET /learning-coach/mistakes` and `POST /learning-coach/mistakes/answers`. A Coach question returns until its latest answer is correct. Retries are saved as sessions with mode `MISTAKES` that are never completed, so scores and plans do not change.
- **Revision cards:** the published picture cards, now open to learners.
- **Worksheets:** eight music and dance sheets in `frontend/src/features/student/worksheets`. Learners in Grades 4–9 and senior music learners see them; teachers also print answers at `/teacher/worksheets`. A teacher should review the cultural facts.

## Guides (blog) design (2026-12-25)

All guide, lab preview and CSL planner pages share `frontend/public/blog/assets/blog.css`. `guideGroups` in `generate-public-blog.mjs` decides which topic a guide appears under; posts from the content editor are placed by their category and title.

## Home page and search pages (2026-12-25)

The home page leads with four audiences (learners, teachers, trainees, schools). `frontend/content/audience-pages.mjs` holds the public teacher and trainee pages; `generate-audience-pages.mjs` writes them and adds them to the sitemap on every build. Claims and prices there must match the product. Free revision now covers Grades 6 to 9 (`content/seo-practice.mjs`); a subject teacher should review those sets. The CloudFront routing file stores each page once because AWS allows 10 KB; it is now about 8.7 KB, so many more pages will need a shorter scheme. Checks: `scripts/audience-pages.test.mjs`, `homepage.browser.cjs`, `check-static-seo.mjs`.

## Trainee practice and career tools (2026-12-25)

In the trainee workspace: a practice journey (plan, gather, teach, reflect, improve) with a portfolio, a microteaching studio with a timer and scores, and Interview and career (CV, four letters, interview questions, checklist). All are saved as the trainee's own private documents under existing types; the title prefix says which tool opens them. No migration and no AI call. `?layout=plain` on the document download prints a CV or letter without the platform's name. Check: `frontend/scripts/trainee-career.browser.cjs`.

## Current state (2026-12-25)

Branch: `feature/master-curriculum-database`. Production runs this work up to `6c90c1c`; the question tools after it are not deployed. Pushing this branch deploys nothing; merging to `main` deploys both applications. The checklist is in `CURRICULUM_IMPLEMENTATION_STATUS.md`. The original Codex handover is kept at the end of this file; where it disagrees with this section, this section is current.

### Work by Codex

Package inventory, staging migration `20261224010000_curriculum_source_staging`, local-only importer, four read-only admin endpoints and their unit tests.

### Work by Claude Code

- Merged `main` into the branch.
- Prisma models for the 12 staging tables, and migration `20261224020000_curriculum_review`.
- Review API with audit trail (`CURRICULUM_API.md`) and `CurriculumEligibilityService`.
- Importer check that stored rows match the source, `--write-sql`, and a synthetic test package.
- Recorded Core or Essential Mathematics choice for senior learners.
- Teacher trainee accounts, resource types, optional content links, import history and the wider registry dashboard.
- Platform Admin page: Workspace tools → Curriculum registry.

### Design rules

- Staging rows are immutable. Decisions are stored separately, so a repeat import cannot overwrite them.
- No review row means "not approved". Order: edition (with usage rights) → subject → completed outcome.
- Outcomes are eligible only while the outcome, its subject and its edition are all approved. Withdrawing an edition removes them at once.
- Correcting an approved record returns it to "not approved".
- `curriculum_review_event` rejects update, delete and truncate through database triggers. A database owner can still disable triggers.
- Generation pipelines read approved records only through `CurriculumGroundingService`; `isolation.spec.ts` lists them and fails on any other use. The existing question-bank curriculum (`CurriculumScope`, `CurriculumOutcome`) is separate and unchanged.
- Practice links are suggestions. No learner feature reads a registry table.

### Mathematics

- A Grade 10–12 learner has one recorded selection: `CORE_MATHEMATICS`, `ESSENTIAL_MATHEMATICS` or `PENDING_SELECTION`. No record means pending. The pathway is never used to guess it.
- Pending learners receive both subjects. A recorded choice gives that subject and unlabelled "Mathematics".
- Work already started, bought or saved stays available after a change.
- A STEM learner recorded as Essential is allowed and listed for checking.
- Schools record it for their learners, one or many at a time; independent learners choose on My Assignments. See `MATHEMATICS_SELECTION.md`. Corrections need a reason and are kept in `senior_mathematics_event`.
- Primary and junior mathematics is unchanged. No stored label was altered.

### Accounts

- `TEACHER_TRAINEE` is a new role. `TraineeGuard` refuses every route except its own workspace and session, so new routes are closed to trainees by default.
- Moving to independent teacher changes the same account. It gives no subscription and no school access.
- `PersonalResource` holds a teacher's or trainee's private documents. Only the owner can read them.

### Migrations

All seven are additive. No table from `main` changes:

1. `20261224010000_curriculum_source_staging`: 12 staging tables.
2. `20261224020000_curriculum_review`: 2 review tables.
3. `20261224030000_teacher_trainee_role`: one new role value.
4. `20261224040000_curriculum_completion`: 8 tables for import runs, content links, resource types, trainee profiles, personal documents and mathematics selections.
5. `20261224050000_curriculum_alignment`: alignment columns on content links.
6. `20261225010000_curriculum_design_content`: sub-strands with their guidance; version and source notes on editions.
7. `20261225020000_curriculum_generated_resources`: provenance, review state on platform documents, publications and two document types.

Rehearsed on synthetic data only; see `CURRICULUM_RELEASE_READINESS.md`.

`prisma migrate diff` also reports older differences between the application schema and its migrations (index names, some defaults and foreign-key rules). They predate this work and were left alone.

### Environment

Node 22, PostgreSQL 16, Python 3.11 or later and `psql` for the importer. Three optional switches, all off by default: `CURRICULUM_CONTEXT_ENABLED`, `CURRICULUM_GENERATION_ENABLED`, `CURRICULUM_PUBLISHING_ENABLED`.

### Test results

See `CURRICULUM_RELEASE_READINESS.md`.

Commands, from `backend`:

```bash
npx prisma migrate deploy   # DATABASE_URL must be a disposable local database
CURRICULUM_REVIEW_TEST_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/curriculum_review_test npx jest src/curriculum-registry src/workspace
CURRICULUM_TEST_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/curriculum_isolated_test python3 -m unittest discover -s scripts -p 'test_curriculum_*.py'
```

Set `CURRICULUM_TEST_ARCHIVE` to the real package path to test real data.

### Deployment and rollback

See `CURRICULUM_RELEASE_READINESS.md`.

### Outstanding academic verification

The cues from `Curriculum.zip` are not outcomes. The imported designs hold full outcomes and need a reviewer to compare and approve them. Grade 9 Arabic is blocked and Grade 9 CRE has no separate listing.

---

# Original Codex handover (historical)

## Status and safety

Branch: `feature/master-curriculum-database`. Production has not received this work. Do not merge, push to the production branch, run production migrations or deploy until the gates below pass. The staging tables are not the application's curriculum source of truth and are not eligible for AI generation or publication.

The worktree also contains unrelated generated frontend changes and untracked Sanity files. Preserve them; stage only task-specific files. The source archive is `C:\Users\Frank\Downloads\Curriculum.zip` and is not checked into Git. Do not commit credentials, source documents or the local PostgreSQL data directory.

## Phase 1: inventory

Completed: `backend/scripts/curriculum-inventory.py` reads the ZIP in memory. Its snapshot contains 280 courses, 250 listings, 249 documents, 18,710 page records, 23,366 candidate cues and 1,151 suggested practice links. All rights flags are false, 248 editions pending, one blocked, and no reviewed outcomes exist. These are snapshot observations, not proof of current online availability or rights. See `CURRICULUM_DATABASE.md` and `CURRICULUM_IMPORT.md`.

## Phase 2: isolated staging

Partially completed: migration `20261224010000_curriculum_source_staging` and `backend/scripts/curriculum-import.py` stage source metadata with fingerprint-scoped keys, foreign keys and no candidate promotion. The importer defaults to dry-run and will only apply to localhost database `curriculum_isolated_test`. It does not import access segments or resource types. Source snapshots do not implement the requested complete normalized curriculum/review model, and no Prisma schema models map these SQL tables yet. Do not run this migration in production as-is.

Local PostgreSQL 15 test cluster: `C:\Users\Frank\.codex\curriculum-isolated-test\data`, port 55439, user `curriculum_test`, database `curriculum_isolated_test`. This is disposable test data and was stopped after testing. The migration was applied only to this fresh database; full application migration-history compatibility was not tested. Start with `pg_ctl -D <data-path> -l <log-path> -o '-p 55439 -h 127.0.0.1' start` and stop with `pg_ctl -D <data-path> stop -m fast`.

Set `CURRICULUM_TEST_DATABASE_URL=postgresql://curriculum_test@127.0.0.1:55439/curriculum_isolated_test` and `CURRICULUM_TEST_ARCHIVE` to the ZIP path, then run `python -m unittest discover -s backend/scripts -p 'test_curriculum_*.py' -v`. Six tests passed, including repeat import, count checks, invalid foreign-key rejection and the rights flag constraint. The test uses the existing migrated local database; it does not create or migrate one. Never point tests at production.

## Phase 3: admin review

Partial and unverified: `backend/src/curriculum-registry` exposes read-only platform-admin overview, coverage, document and issue endpoints, with `Cache-Control: private, no-store`. Tests are written but backend dependencies were unavailable. An earlier `npm ci --ignore-scripts` was interrupted; another dependency installation was attempted with Node 24.18.0 (`C:\Program Files\nodejs`), which is newer than the required Node 22 and not a substitute for the production runtime. Local backend node_modules may require a clean install. Install dependencies using Node 22, generate Prisma client, run the new Jest tests, test actual role guards with HTTP requests, and run the backend build before relying on the endpoints. No review approval, audit trail, public endpoints, trainee membership or AI retrieval is implemented.

## Remaining phases and deployment gates

1. Model the staged schema in Prisma and validate migrations against a disposable copy of the full application migration history. Preserve existing data and rights states; implement source/version reconciliation and rollback procedures.
2. Implement an idempotent production-ready import with controlled admin authorization, auditing, source validation, dry-run, transactional error handling, review of existing snapshots and no approved-content overwrite. Extend coverage to required source metadata and report gaps explicitly.
3. Implement reviewed canonical subject crosswalks. Existing `student-scope.policy.ts` merges Core and Essential Mathematics and `assignment-subjects.ts` assumes Core Mathematics for all senior students. Do not globally change them without a reviewed reconciliation plan, migration strategy and student/assignment regression tests.
4. Implement authenticated customer contexts, trainee permissions, school tenant isolation, approved-only retrieval, version withdrawal and review/publishing controls. Do not infer trainee school privileges or auto-approve candidate cues.
5. Complete API contracts, resource and generation data structures without scheduling jobs or paid AI. Test role separation, tenancy, rights, versioning, existing authentication, subscriptions, assignments and frontend builds.
6. Obtain a verified backup and rehearse recovery. Review KICD source use and rights for the intended reproduction or distribution. Verify migrations and import on staging with a representative data copy, then explicitly review the production rollout and rollback plan before deployment.

## Commits

`cd1b16d` inventory mapping; `0667fc4` source inventory; `3057039` inventory tests; `cf376fc` local-only staging; `d3caddb` admin endpoints. Later commits may extend this handover; inspect `git log` and `git status` before proceeding.
