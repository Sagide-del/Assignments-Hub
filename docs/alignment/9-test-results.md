# 9. Regression test results

**Latest run, after the generation audit:** backend 907 passed and the 2 that need a browser passed separately; Python 10; frontend groups 16 of 16; browser suites 29 of 29; learner compatibility 1,792 responses identical and the same 26 known differences; migration rehearsal 11 of 11 on synthetic records. Older results are below.

All runs used synthetic records in local databases. **No production data, and no production backup, was used.**

| Check | Result |
| --- | --- |
| Backend tests | 906 passed, 0 failed (126 suites) |
| Frontend tests | 214 passed, 0 failed (16 groups) |
| Importer tests | 10 passed |
| Browser suites | Curriculum registry passed after the latest change. The other 26, and the trainee and mathematics journeys, last passed before it; no other screen has changed since |
| Type checks and production builds | Pass |
| Lint | 2 frontend errors, 77 warnings; all present before this phase |
| Migration rehearsal | 11 of 11 checks, synthetic data |

## Compared with `main` and Phase 1B

18 learner profiles, 1,818 API responses for each version.

| Comparison | Identical | Different |
| --- | --- | --- |
| `main` and this branch | 1,792 | 26 |
| This branch before and after the generation work, switches off | 1,818 | 0 |
| Phase 1B and this branch | 1,575 | 243 |
| Empty registry and full unverified registry, with supplements | 1,818 | 0 |
| `main` code on the old and the new database | 1,818 | 0 |
| Phase 1B code on the old and the new database | 1,818 | 0 |

- The 26 against `main`: 18 are a new administrator route answering 403 instead of 404. The other 8 list the same subjects in another order; that query has no sort order on either version.
- The 243 against Phase 1B come from giving learners with no recorded choice both Mathematics subjects again, as on `main`.
- Of 301 learner pages compared with `main`, 290 are the same. The other 11 are My Assignments for seniors, which gains the Mathematics notice. No script errors.

## Where each requirement is tested

| Requirement | Test |
| --- | --- |
| Learners by level, pathway, school or independent; all labs; subscriptions; progress | `backend/scripts/testing/learner-compatibility.cjs`, `frontend/scripts/learner-pages.browser.cjs` |
| School and independent teachers, trainees, access control | `workspace.database.spec.ts`, `independent-teacher.spec.ts`, `rbac.spec.ts` |
| Music Studio projects | `music-production.spec.ts`, `music-studio.spec.ts`, four music browser suites |
| Assignments and grades | `assignments.spec.ts`, `report-book.database.spec.ts` |
| Empty, unverified and approved registry; withdrawn outcomes | `alignment.database.spec.ts`, `registry.database.spec.ts` |
| Design reading, import, subject approval, AI context, batches, review, publishing | `design.spec.ts`, `generation.database.spec.ts` |
| Supplements, permission, shared approval, pre-primary assessment | `supplement.spec.ts`, `curriculum-registry.browser.cjs` |
| Mathematics transition | `workspace.database.spec.ts`, `workspace-journeys.browser.cjs` |

Spec files are under `backend/src/`.

## Failures met while testing

- One new browser check expected marked Essential work to disappear after a school recorded Core. The application correctly kept it, so the check was corrected.
- Two importer tests first ran on a database without its tables. They passed once it was set up.

## Not tested

- Real AI output. No paid call was made, so the quality of generated resources is unknown.
- The real curriculum package and a copy of production.
- Real payments, SMS and AI providers.
