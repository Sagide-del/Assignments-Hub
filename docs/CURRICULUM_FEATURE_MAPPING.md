# Curriculum and feature mapping

Seven things are kept apart. None of them switches another on or off.

| Concept | Stored in |
| --- | --- |
| Application features | Code and existing guards |
| Curriculum content types | `curriculum_resource_type` |
| Curriculum outcomes | `curriculum_import_candidate`, `curriculum_review` |
| Subscription entitlements | Existing subscription and payment tables |
| Grade and pathway eligibility | Existing user, profile and pathway records, plus `senior_mathematics_selection` |
| Institutional permissions | Existing roles and school membership |
| Published resources | Existing content tables |

An empty registry, a missing outcome, a pending review or disabled AI has no effect on learners. This was tested; see `LEARNER_COMPATIBILITY_MATRIX.md`.

## Content types

The 22 types classify curriculum content. They are not a list of permitted features.

| Types | Profiles |
| --- | --- |
| Learner notes, practice questions, revision loops, assignments | School learner (LS), independent learner (LI), school teacher (TS), independent teacher (TI) |
| Schemes of work, lesson plans, teaching notes, examinations, marking guides, worksheets, assessment rubrics | TS, TI |
| Study guides, mock examinations, pedagogy case studies, self-assessments, microteaching, reflection journals, research guides | Trainee (DT) |
| Sample lesson plans, teaching aids, observation templates, portfolio templates | DT |

- The database refuses to give a teacher-only type (schemes, lesson plans, teaching notes, examinations, marking guides) to a learner profile.
- The four teaching-practice types are for trainees by default. Profiles are rows in `curriculum_resource_type_profile`, so this can change later without new code.
- 21 further types, such as laboratory activity, music composition challenge and CSL project, are recorded as `PLANNED`. They have no profiles and grant nothing.
- A database rule keeps `generation_enabled` false for every type.

A type applies to a course by scope: school types to school courses, teacher-education types to the diploma, and teaching-practice types to diploma courses linked to school courses.

## Optional links to existing content

An administrator can note that an approved outcome is covered by something that already exists. Links live in `curriculum_feature_link`.

| Brief | Model used |
| --- | --- |
| Lab | `Lab` |
| LabActivity, RevisionActivity | `MasterModule`, `MnemonicCard` |
| Assignment | `Assignment` |
| Question | `QuestionBank` |
| SkillCourse | `SkillCourse` |
| MusicProject | `Music_Song`. A learner's own saved project is private and is not mapped |
| CSLActivity | `CslActivity` |
| LearningCoachResource | `LessonContent` |
| Built-in tools and labs | Component catalogue, `capabilities.ts` |

- Adding a link needs an approved outcome. Links are never created automatically.
- Adding or removing one does not alter the content, its labels, learner progress or any learner response.
- Each link can carry a judged alignment; see `alignment/3-architecture.md`.
- If approval is withdrawn, the link stays but is shown as inactive.
