# Curriculum implementation status

Branch `feature/master-curriculum-database`. Not deployed; not merged to `main`. Updated 2026-12-24. Release decision: `CURRICULUM_RELEASE_READINESS.md`.

| Area | Status | Notes |
| --- | --- | --- |
| Staging, importer, review and audit | Done | Every import run is now recorded and compared with the validated package |
| Customer profiles (LS, LI, TS, TI, DT) | Done | Derived from the signed-in account; never sent by the browser |
| Teacher trainee account | Done | Own workspace only. Can become an independent teacher and keeps its documents |
| Resource types | Done | 24 in use, 20 planned |
| Structured curriculum designs | Done in a test database | All 280 subjects; none reviewed. Gaps: `alignment/6-missing-content.md` |
| Supplements and corrections | Done | `CURRICULUM_SUPPLEMENTS.md` |
| Permission and shared review | Done | By grade, subject, strand and edition. Exceptions are left out |
| Curriculum context in AI pipelines | Done, switched off | `alignment/8-ai-generation.md` |
| Batch generation, document review, publishing | Done, switched off | Tested with a fake AI only |
| Mathematics enrolment | Done | Schools record it, singly or in bulk; independent learners choose |
| Admin dashboard | Done | Coverage, teacher education, gaps, resource types, mathematics, linked content, import history |
| Links to existing learner content | Done | Optional, with a judged alignment; none created |
| Alignment service | Done | See `alignment/README.md` |
| Grade 10 Music and Dance pilot | **Test data only** | Needs approved outcomes |
| Learner features | Preserved | See `LEARNER_COMPATIBILITY_MATRIX.md` |
| Lint | Restored | Error-finding rules only |
| Migration rehearsal | **Synthetic data only** | Needs an authorised production backup |

## Still to do

- [ ] Rehearse on a real backup with the real `Curriculum.zip`.
- [ ] Ask schools to record senior mathematics. Confirm official policy (`MATHEMATICS_SELECTION.md`).
- [ ] Review academic content. Nothing has been approved.
- [ ] Resolve Grade 9 Arabic (blocked) and Grade 9 CRE (no separate listing) with KICD.
- [ ] Import the designs into production, then review and approve them.
- [x] Read the printed rubrics and assessment methods from KICD’s previews (Phase 2E). They are in a supplement file kept outside the repository.
- [x] Rebuild a clean database from the private package. Same KICD records with or without the transcriptions; nothing approved.
- [x] Prepare review batches: 12,981 outcomes in 150 subjects are ready for a person to check.
- [ ] Import that file into production, and work through its exceptions list.
- [ ] File the written evidence of KICD's permission; ask the transcribers for theirs.
- [ ] Authorise paid AI and check real output before switching generation on.
