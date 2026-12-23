# Curriculum release readiness

Branch `feature/master-curriculum-database`, 2026-12-23. Not merged and not deployed.

**Recommendation: not ready for production yet.** The code is complete and tested on synthetic data. Release is blocked until the three items below are done.

## Blockers

1. **Rehearse on a real backup.** No production backup was available, so no production rehearsal has been done.
2. **Decide how seniors get their mathematics subject.** On release day no current senior has a recorded choice. They keep Core Mathematics; new Essential work is not listed until they or their school choose it. Agree who sets it and tell schools first.
3. **Import the real package with this version.** `Curriculum.zip` was not available here. The owner's independent run on the earlier importer matched every count. The importer now also records each run, so repeat it.

These do not block release, because nothing unapproved reaches learners:

- No outcome or document has been reviewed. Usage rights are undecided for every document.
- Grade 9 Arabic is blocked and Grade 9 CRE has no separate listing.
- Confirm against the official KICD circular that STEM learners must take Core and that others may choose. Only news reports were found.
- Confirm which profiles should see the teaching-practice types.

## Test results

| Check | Result |
| --- | --- |
| Backend | 120 suites, 851 tests: 849 passed, 0 failed, 2 skipped. The two skipped tests need a browser path and pass when it is set |
| Previously failing Tuma tests | 3 pass. `TUMA_ENABLED` is set only inside the isolated test |
| Previously skipped tests | 2 pass. They needed `CMS_TEST_DATABASE_URL` |
| Importer and inventory (Python) | 10 passed, synthetic package |
| Frontend | 16 of 16 groups, 214 tests passed |
| Browser suites | 27 existing suites passed, plus the new trainee and mathematics journeys |
| Type-check and builds | Passed |
| Lint | Backend: 0 errors, 28 warnings. Frontend: **2 errors**, 49 warnings, all in code that predates this phase |
| Learner compatibility | See `LEARNER_COMPATIBILITY_MATRIX.md` |

The two lint errors were left alone to avoid unrelated changes:

- `frontend/src/features/student/NextTopicSet.tsx:61` calls a hook after an early return. React can crash the page when the catalogue loads late. Also on `main`; worth a separate fix.
- `TitrationPractical.tsx:532` is a false alarm: a normal function is named `useOn`.

Another existing fault, also on `main`: two simultaneous first requests to `/resources/payment-options` on a database with no payment settings can return an error once.

## Migration rehearsal

Run on native PostgreSQL 16.16 with `psql`, using **synthetic** records. All 11 checks passed.

| Step | Result |
| --- | --- |
| Back up and restore | 132 tables and 2,193 rows identical |
| Apply this release's four migrations | Every existing record unchanged |
| Prisma alignment | 22 new tables match. Older differences remain and predate this work |
| Kept | 21 users, 3 schools, subscriptions, payments and learning records |
| Import twice | Second run added nothing; both runs recorded |
| Review decision | Survived the second import. Nothing approved |
| Mathematics report | Read 12 seniors and wrote nothing |
| Roll back by restoring | Original database returned exactly |
| Old application on the new database | 1,818 of 1,818 learner checks unchanged |

One of 16 payment tables (`independent_jenga_payments`) held no synthetic row.

### Rehearse on a real backup

Do this on a private computer, never on the production server. Production credentials are only needed to take the backup. The report holds counts and hashes, not personal data. From `backend`, after `npm ci`, `npx prisma generate` and `npm run build`:

```bash
ADMIN_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/postgres node scripts/testing/migration-rehearsal.cjs --backup production.dump --archive Curriculum.zip --report rehearsal.json
```

It accepts only a local server, replaces only databases named `rehearsal_*`, and refuses any file other than the validated `Curriculum.zip`. The backup must be a custom-format `pg_dump -Fc` file. Afterwards, drop the `rehearsal_*` databases: they hold real records.

## Release steps (need separate approval)

1. Pass the rehearsal above and keep its report.
2. Take a fresh backup immediately before release.
3. Merge to `main`. The deployment applies the migrations.
4. Check sign-in, assignments, a lab, report books and payments.
5. Import with `--write-sql` and `--require-validated` (see `CURRICULUM_IMPORT.md`).
6. In the registry, Import history should say "Matches the validated package".
7. Open Mathematics and work through "No choice recorded" with schools.

## Rollback

- **Code only:** redeploy the previous version and leave the new tables. Tested. If any trainee has registered, first run the statement below and keep its output. The previous version does not know the trainee role, and its account lists fail while one exists, even a deactivated one. Afterwards those accounts are inactive teachers; the output says which to change back later.

```sql
UPDATE users SET role = 'TEACHER', is_active = false WHERE role = 'TEACHER_TRAINEE' RETURNING id;
```

- **Data damaged:** restore the backup. Anything saved since the backup is lost.

## Watch

The CloudFront routing file is 9,441 of 10,000 bytes. A few more routes will need it split; the build stops with an error before the limit is passed.
