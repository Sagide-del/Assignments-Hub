# 8. AI generation integration

**No pipeline was changed and no paid call was made.** This phase defines the contract every pipeline should use.

## Contract

`generationContext` checks readiness and returns approved text with a `CurriculumProvenance` record (`backend/src/curriculum-registry/alignment.policy.ts`). It never calls AI.

| Required | Field |
| --- | --- |
| Grade and subject | `level`, `subject`, `pathway`, `track` |
| Curriculum version | `curriculum_version` |
| Strand, sub-strand, outcome identifiers | `outcomes[]` with package, ID and review version |
| Source references | `sources[]` with document, link and pages |
| Resource type | `resource_type` |
| Intended audience | `audience`, `intended_profile` |
| Generation version | `generation_version`, `contract` |
| Academic review status | `academic_review_status`, starts `DRAFT` |
| Publication status | `publication_status`, starts `UNPUBLISHED` |

Try it without AI: `POST /platform/curriculum/alignment/readiness`.

## Steps for a pipeline

1. Call `generationContext`. On an error, show it and stop.
2. Send only the returned outcomes and guidance as curriculum facts.
3. Save the draft with its provenance.
4. Have a person review it.
5. Call `assertPublishable` just before publishing. It refuses unreviewed work and outcomes that have changed or been withdrawn.

Step 1 proves that the input is approved. It cannot prove that the generated text is faithful to it; that is what step 4 is for.

## Why existing pipelines are not wired yet

With no approved outcomes, every wired pipeline would refuse. Teachers would lose schemes, lesson plans and drafts that work today. Wire a pipeline one subject at a time, once that subject has approved outcomes, and keep today's route for other subjects, labelled as not curriculum-verified.

## Order

| Step | Pipeline | Where provenance goes |
| --- | --- | --- |
| 1 | Question drafts and recall cards; already use verified outcomes | Existing JSON fields |
| 2 | Schemes and lesson plans | New nullable column |
| 3 | Modules | Module JSON |
| 4 | Assignments from documents | `AiContentArtifact` |
| 5 | Coach lessons | Lesson JSON |
| 6 | Form assignments, skills, early years | To decide |

One prompt needs care: `cms.service.ts` tells the model that it is a KICD specialist while giving it only unverified topics. Its drafts should not be called curriculum-verified.

Switches unchanged: `AI_FEATURES_ENABLED`, `AI_ASSIGNMENT_DRAFTS_ENABLED`, `DEEPSEEK_API_KEY`, school quotas and the 80 disabled rotations.
