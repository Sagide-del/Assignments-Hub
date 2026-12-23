# Curriculum integration handover

## Current state (2026-12-23)

Branch: `feature/master-curriculum-database`. Production has not received this work. Pushing this branch deploys nothing; merging to `main` deploys both applications. The checklist is in `CURRICULUM_IMPLEMENTATION_STATUS.md`. The original Codex handover is kept at the end of this file; where it disagrees with this section, this section is current.

### Work by Codex

Package inventory, staging migration `20261224010000_curriculum_source_staging`, local-only importer, four read-only admin endpoints and their unit tests.

### Work by Claude Code

- Merged `main` into the branch.
- Prisma models for the 12 staging tables, and migration `20261224020000_curriculum_review`.
- Review API with audit trail (`CURRICULUM_API.md`) and `CurriculumEligibilityService`.
- Importer check that stored rows match the source, `--write-sql`, and a synthetic test package.
- Core and Essential Mathematics separated for senior learners.
- Platform Admin page: Workspace tools → Curriculum registry.

### Design rules

- Staging rows are immutable. Decisions are stored separately, so a repeat import cannot overwrite them.
- No review row means "not approved". Order: edition (with usage rights) → subject → completed outcome.
- Outcomes are eligible only while the outcome, its subject and its edition are all approved. Withdrawing an edition removes them at once.
- Correcting an approved record returns it to "not approved".
- `curriculum_review_event` rejects update, delete and truncate through database triggers. A database owner can still disable triggers.
- No other module reads the registry; `isolation.spec.ts` fails if one starts to. The existing question-bank curriculum (`CurriculumScope`, `CurriculumOutcome`) is separate and unchanged.
- Practice links are suggestions. No registry table is related to schools, users or learner records.

### Mathematics

- `Mathematics`, `Math` and `Core Mathematics` remain one subject. `Essential Mathematics` is now separate.
- STEM learners, and learners with no pathway, no longer see content labelled Essential Mathematics. Learners on other pathways may open either, because their choice is not recorded.
- No stored record is changed. Report-book mark entry still pairs both labels, so existing teacher assignments and marks keep working.
- Before deployment, run this read-only query to see what the change affects:

```sql
SELECT grade, subject, count(*) FROM "MasterModule"
WHERE lower(subject) LIKE '%essential%math%' GROUP BY 1, 2;
```

### Migrations

Both are additive and alter no existing table's columns or rows. The second creates two enums, two tables, check constraints, triggers and seven staging indexes. Tested on an empty database with the full history, not on a copy of production data.

`prisma migrate diff` also reports older differences between the application schema and its migrations (index names, some defaults and foreign-key rules). They predate this work and were left alone.

### Environment

Node 22, PostgreSQL 16, Python 3.11 or later and `psql` for the importer. No new runtime environment variables.

### Test results

Backend, against disposable local databases: 118 suites, 836 tests. 831 passed, 2 skipped. Three tests in `tuma-flow.database.spec.ts` fail as written because the payment provider now requires `TUMA_ENABLED=true` and the test does not set it. The payment code is identical to `main`, and all three pass with that variable set.

Python importer and inventory: 8 passed, using the synthetic package. Frontend: 16 of 16 test groups passed; type-check and production build passed; the registry and platform-operations browser checks passed. `npm run lint` cannot run because the repository has no ESLint 9 configuration file.

Commands, from `backend`:

```bash
npx prisma migrate deploy   # DATABASE_URL must be a disposable local database
CURRICULUM_REVIEW_TEST_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/curriculum_review_test npx jest src/curriculum-registry
CURRICULUM_TEST_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/curriculum_isolated_test python3 -m unittest discover -s scripts -p 'test_curriculum_*.py'
```

Set `CURRICULUM_TEST_ARCHIVE` to the real package path to test real data.

### Deployment (needs separate authorisation)

1. Run the importer tests against the real package.
2. Take a database backup and restore it somewhere else to prove it works.
3. Run `prisma migrate deploy` on that restored copy, then smoke-test sign-in, assignments, report books and payments.
4. Merge to `main`. The deployment runs `prisma migrate deploy`.
5. Import with `--write-sql` as described in `CURRICULUM_IMPORT.md`.
6. Open the registry and compare coverage with the package.

### Rollback

Redeploy the previous application version. The new tables can stay: older code never reads them. Dropping them would destroy review history, so do that only after exporting it. Use the backup only if existing data is damaged.

### Outstanding academic verification

All outcomes are extracted cues and need a reviewer to write and approve the actual outcome. All editions need a rights decision. Grade 9 Arabic is blocked and Grade 9 CRE has no separate listing.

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
