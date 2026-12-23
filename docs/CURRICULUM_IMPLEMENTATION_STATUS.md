# Curriculum implementation status

Branch `feature/master-curriculum-database`. Not deployed; not merged to `main`. Updated 2026-12-23.

| Phase | Status | Evidence or gap |
| --- | --- | --- |
| 1. Environment | Done | Node 22, `npm ci` from lockfiles, Prisma validate and generate |
| 2. Database and Prisma | Done | 12 staging models match the staging migration; `20261224020000_curriculum_review` adds 2 tables and 7 staging indexes. Full migration history applied to an empty PostgreSQL 16 database |
| 3. Data validation | **Needs the real package** | Importer verified with a synthetic package that has the same row counts. `Curriculum.zip` was not available, so real counts were not rechecked after the earlier inventory |
| 4. Review API | Done | Browse, gaps, approve, reject, correct, withdraw, reopen, history |
| 5. Integrity | Done, one product gap | Core/Essential separated; a non-STEM learner's own mathematics choice is not recorded anywhere yet |
| 6. Tests | Done | See `CURRICULUM_HANDOVER.md` |
| 7. Admin interface | Done | Workspace tools → Curriculum registry |
| 8. Documentation | Done | Handover, API and import guides updated |

## Still to do

- [ ] Run the importer tests against the real `Curriculum.zip`.
- [ ] Review academic content and usage rights. Nothing has been approved.
- [ ] Resolve Grade 9 Arabic (blocked) and Grade 9 CRE (no separate listing) with KICD.
- [ ] Record each non-STEM learner's mathematics choice (Core or Essential).
- [ ] Connect AI generation to `CurriculumEligibilityService` when generation is authorised.
- [ ] Add a teacher-trainee account type if one is wanted; none exists today.
- [ ] Import access profiles and resource types if a feature needs them; they are only counted now.
- [ ] Rehearse backup, migration and rollback on a copy of production.
