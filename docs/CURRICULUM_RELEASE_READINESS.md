# Curriculum release readiness

Branch `feature/master-curriculum-database`, 2026-12-24. Not merged and not deployed.

**Recommendation: not ready for production yet.** The code is complete and tested on synthetic data. Release is blocked until the two items below are done.

## Blockers

1. **Rehearse on a real backup.** No production backup was available, so no production rehearsal has been done.
2. **Get written evidence of KICD's permission** before anything written from its designs is published.

The curriculum import is reproducible: loading the private package into an empty database gave every expected count, and the same review batches byte for byte.

These do not block release, because nothing unapproved reaches learners:

- No outcome or document has been reviewed.
- KICD's permission is recorded in the test database on 251 KICD documents, on the owner's statement. No written evidence is held yet. The 117 transcribed copies need their transcribers' permission.
- All independent accounts share one school record, so on `main` as well as here they share one monthly limit of 20 AI generations. Once it is used, every independent learner and trainee is refused until the next month. It is a plan limit, so it was left unchanged; decide it before promoting AI features to them. Platform batches, including the pilot, are not affected.
- Grade 9 Arabic is blocked and Grade 9 CRE has no separate listing.
- Official Mathematics policy is stated only in a draft KICD design, so no pathway rule is enforced. Learners without a recorded subject keep both; see `MATHEMATICS_SELECTION.md`.

## Test results

| Check | Result |
| --- | --- |
| Backend | 130 suites, 941 tests: all passed. AI is faked. Two PDF tests need `LIBRARY_CHROMIUM_EXECUTABLE`; the previous phase counted them as passed although they were skipped |
| Importer and inventory (Python) | 10 passed; mathematics engine 4 passed |
| Frontend | 16 of 16 groups, 214 tests passed |
| Browser suites | 30 of 30 passed; the learner page comparison was not repeated |
| Type-check and builds | Passed |
| Lint | 0 errors; 29 backend and 49 frontend warnings |
| Learner compatibility | See `LEARNER_COMPATIBILITY_MATRIX.md` |

The two earlier lint errors are fixed. One could crash a page when its data loaded late.

Another existing fault, also on `main`: two simultaneous first requests to `/resources/payment-options` on a database with no payment settings can return an error once.

## Approval readiness

In the test database, with KICD's permission recorded. **Nothing is approved.** Reviewers use Curriculum registry, Review together.

| Step | State |
| --- | --- |
| Permission | 251 KICD documents recorded; 117 transcriptions not |
| Academic review | 0 done. 24,659 outcomes, in all 280 subjects, have no problem that stops approval once a person has checked them and their source |
| Left out of shared approval | The exceptions in `alignment/6-missing-content.md`, incomplete records, and sources without permission |

## Migration rehearsal

Run on native PostgreSQL 16.16 with `psql`, using **synthetic** records. All 11 checks passed.

| Step | Result |
| --- | --- |
| Back up and restore | 132 tables and 2,193 rows identical |
| Apply this release's migrations | Every existing record unchanged |
| Prisma alignment | 32 new tables match. Older differences remain and predate this work |
| Kept | 21 users, 3 schools, subscriptions, payments and learning records |
| Import twice | Second run added nothing; both runs recorded |
| Review decision | Survived the second import. Nothing approved |
| Mathematics report | Read 12 seniors and wrote nothing |
| Roll back by restoring | Original database returned exactly |
| Old application on the new database | 1,818 of 1,818 learner checks unchanged. Run before the latest migrations, which do not change a table that `main` uses |

One of 16 payment tables (`independent_jenga_payments`) held no synthetic row.

### Rehearse on a real backup

Do this on a private computer, never on the production server. Production credentials are only needed to take the backup. The report holds counts and hashes, not personal data. From `backend`, after `npm ci`, `npx prisma generate` and `npm run build`:

```bash
ADMIN_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/postgres node scripts/testing/migration-rehearsal.cjs --backup production.dump --archive Curriculum.zip --report rehearsal.json
```

It accepts only a local server, replaces only databases named `rehearsal_*`, and refuses any file other than the validated `Curriculum.zip`. The backup must be a custom-format `pg_dump -Fc` file. Afterwards, drop the `rehearsal_*` databases: they hold real records.

Still needed for that rehearsal:

- Written approval from whoever is responsible for the learner data, naming the person and the computer.
- A `pg_dump -Fc` backup taken with read-only credentials, stored encrypted, and deleted afterwards.
- PostgreSQL client and server at least as new as production, and twice the database size in free disk.
- After it passes, the private curriculum package imported into `rehearsal_target`, then the learner checks run again.

## Release steps

Merging to `main` starts the deployment, which also migrates the live database. So steps 1 and 2 must be finished before the merge.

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

- **Work set for chosen learners needs no step.** The database keeps it stored as unpublished, for a class nobody is in, whatever version of the application is running. After a rollback it is hidden from everyone, even if a teacher publishes it again, and no parent is texted. Answers are kept, and it opens again for the chosen learners when the new version returns. Tested against the real `main` build with `backend/scripts/testing/rollback-privacy.cjs`. Do not drop the triggers of migration `20261230010000_chosen_work_stays_closed` while rolled back.

- **Data damaged:** restore the backup. Anything saved since the backup is lost.

## Watch

The CloudFront routing file is 9,441 of 10,000 bytes. A few more routes will need it split; the build stops with an error before the limit is passed.
