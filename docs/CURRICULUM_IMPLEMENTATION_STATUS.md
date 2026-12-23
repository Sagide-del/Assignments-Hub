# Curriculum implementation status

Branch `feature/master-curriculum-database`. Not deployed; not merged to `main`. Updated 2026-12-23. Release decision: `CURRICULUM_RELEASE_READINESS.md`.

| Area | Status | Notes |
| --- | --- | --- |
| Staging, importer, review and audit | Done | Every import run is now recorded and compared with the validated package |
| Customer profiles (LS, LI, TS, TI, DT) | Done | Derived from the signed-in account; never sent by the browser |
| Teacher trainee account | Done | Own workspace only. Can become an independent teacher and keeps its documents |
| Resource types | Done | 22 in use, 21 planned. No generation |
| Mathematics enrolment | Done | Schools record it, singly or in bulk; independent learners choose |
| Admin dashboard | Done | Coverage, teacher education, gaps, resource types, mathematics, linked content, import history |
| Links to existing learner content | Done | Optional, with a judged alignment; none created |
| Alignment service | Done | See `alignment/README.md`. No pipeline uses it yet |
| Grade 10 Music and Dance pilot | **Test data only** | Needs approved outcomes |
| Learner features | Preserved | See `LEARNER_COMPATIBILITY_MATRIX.md` |
| Lint | Restored | Error-finding rules only |
| Migration rehearsal | **Synthetic data only** | Needs an authorised production backup |

## Still to do

- [ ] Rehearse on a real backup with the real `Curriculum.zip`.
- [ ] Ask schools to record senior mathematics. Confirm official policy (`MATHEMATICS_SELECTION.md`).
- [ ] Review academic content and usage rights. Nothing has been approved.
- [ ] Resolve Grade 9 Arabic (blocked) and Grade 9 CRE (no separate listing) with KICD.
- [ ] Connect AI generation to `CurriculumAlignmentService` when generation is authorised.
