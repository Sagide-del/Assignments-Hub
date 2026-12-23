# 3. Alignment architecture

One service, `CurriculumAlignmentService` (`backend/src/curriculum-registry/alignment.service.ts`), answers every curriculum question from the registry. No workspace keeps its own copy.

| Need | Method |
| --- | --- |
| Curriculum context, approved outcomes, guidance, version | `context` |
| The same for a learner, within their enrolment | `forLearner` |
| Whether stored references still hold | `validateReferences` |
| How content aligns | `alignmentOf` |
| Outcomes nothing covers | `gaps` |
| Possible matches for a person to judge | `suggestions` |
| Grounding for a generated resource | `generationContext` |
| Final check before publishing | `assertPublishable` |

## Rules

1. **Approved means three approvals:** the outcome, its subject and its source document with usage rights confirmed. The rule is one SQL fragment in `eligibility.service.ts`.
2. **Missing information is an error, not a guess.** The service answers 422 with a code: `SUBJECT_NOT_IN_REGISTRY`, `NO_APPROVED_OUTCOMES`, `MATHEMATICS_NOT_SPECIFIED`, `VERSION_NOT_FOUND`, `VERSION_AMBIGUOUS`, `OUTCOME_NOT_AVAILABLE`, `MISSING_GUIDANCE` or `RESOURCE_TYPE_NOT_AVAILABLE`.
3. **Versions come from reviewers.** The newest dated version is used. If two cannot be ordered, the caller must name one.
4. **Every outcome carries its source:** package, document, edition, pages and review version.
5. **Alignment never decides access.** No learner, teacher or school route reads it. `isolation.spec.ts` fails if one starts to.

## Alignment labels

| Label | Meaning |
| --- | --- |
| `VERIFIED_ALIGNED` | A person confirmed that it fits this approved outcome |
| `PARTIALLY_ALIGNED` | It covers part of it |
| `ENRICHMENT` | Useful, but not evidence for the outcome |
| `REQUIRES_REVIEW` | Linked but not judged, or the outcome has changed since |
| `UNMAPPED` | No link; this is worked out, not stored |

- A judgement needs a written basis and applies to the exact outcome version read. If the outcome is corrected or withdrawn, the label becomes `REQUIRES_REVIEW` at once; the record stays.
- Verified and partly aligned are refused when the grade or subject differs, or when senior content says only "Mathematics".
- Only `VERIFIED_ALIGNED` may be described as officially verified.
- One outcome can link to many resources, and one resource to many outcomes.

## Data model

`CurriculumFeatureLink` (existing table) gained `capability`, `alignment`, `note`, `outcome_version`, `assessed_by`, `assessed_by_name` and `assessed_at` in migration `20261224050000_curriculum_alignment`. Nothing else changed and no existing row was altered.

Link targets: lab, module, assignment, question, skill course, CSL activity, music song, revision card, coach lesson, or a built-in tool from the component catalogue.

## Limits

- Teachers' schemes, lesson plans and private documents cannot be linked yet. They belong to their owner, so linking should be done by the owner.
- Resource types stay a data table used only for classification. No feature is switched on or off by it.
- The question bank still uses its own `CurriculumOutcome` records.
