# 1. Component inventory

Read from the code on this branch, not from earlier documents. The tables come from `backend/src/curriculum-registry/capabilities.ts`; `alignment.spec.ts` fails if a listed file disappears. Administrators see the same list under Curriculum registry, Components.

- **Working**: usable now.
- **Needs published content**: the screen exists and shows only what staff publish.
- **Not built**: there is no code for it.

Seven of the 13 labs are content shells: Play, Explorer, Design Canvas, Humanities, Language, Virtual Kitchen and Skills Lab. They say "No activities published yet" until modules are published. The other six are interactive.

### Labs

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Play Lab (`lab.play`) | Needs published content | Uses | Lists published modules for this lab; it has no tool of its own. | `frontend/src/features/student/StudentLabRouter.tsx`, `backend/src/student/labs.service.ts` |
| Explorer Lab (`lab.explorer`) | Needs published content | Uses | Lists published modules for this lab; it has no tool of its own. | `frontend/src/features/student/StudentLabRouter.tsx`, `backend/src/student/labs.service.ts` |
| Junior Science Lab (`lab.junior-science`) | Working | Uses | Science investigations, simulations and practicals with predictions and reflections. | `frontend/src/features/student/StemLabs.tsx`, `frontend/src/features/student/stem-workspace/ExperimentBench.tsx`, `backend/src/labs/labs.service.ts` |
| Pure Sciences Lab (`lab.pure`) | Working | Uses | Virtual practicals: titration, starch test, molecules, pendulum and breathing. | `frontend/src/features/student/StemLabs.tsx`, `frontend/src/features/student/stem-workspace/three-d/TitrationPractical.tsx`, `frontend/src/features/student/stem-workspace/studios/StarchStudio.tsx` |
| Technical Lab (`lab.technical`) | Working | Uses | The shared investigations with a digital-systems studio. | `frontend/src/features/student/StemLabs.tsx`, `frontend/src/features/student/stem-workspace/studios/CyberStudio.tsx` |
| Applied Sciences Lab (`lab.applied`) | Working | Uses | The shared investigations and workshop practicals. | `frontend/src/features/student/StemLabs.tsx`, `frontend/src/features/student/stem-workspace/three-d/PracticalWorkshop.tsx` |
| Music Studio (`lab.music`) | Working | Both | Music making, listed tool by tool under Music Studio. | `frontend/src/pages/student/labs/music/studio.tsx`, `backend/src/student/music-production/production.service.ts` |
| Design Canvas (`lab.visual`) | Needs published content | Uses | Lists published modules for this lab; it has no tool of its own. | `frontend/src/features/student/StudentLabRouter.tsx`, `backend/src/student/labs.service.ts` |
| Sports Lab (`lab.sports`) | Working | Uses | Skeleton, muscle, energy, breathing and reflex simulations with checked answers. | `frontend/src/pages/student/labs/sports.tsx`, `backend/src/student/sports/sports-engine.ts` |
| Humanities Lab (`lab.humanities`) | Needs published content | Uses | Lists published modules for this lab; it has no tool of its own. | `frontend/src/features/student/StudentLabRouter.tsx`, `backend/src/student/labs.service.ts` |
| Language Lab (`lab.languages`) | Needs published content | Uses | Lists published modules for this lab; it has no tool of its own. | `frontend/src/features/student/StudentLabRouter.tsx`, `backend/src/student/labs.service.ts` |
| Virtual Kitchen (`lab.culinary`) | Needs published content | Uses | Lists published modules for this lab; it has no tool of its own. | `frontend/src/features/student/StudentLabRouter.tsx`, `backend/src/student/labs.service.ts` |
| Skills Lab (`lab.trades`) | Needs published content | Uses | Lists published modules for this lab; it has no tool of its own. | `frontend/src/features/student/StudentLabRouter.tsx`, `backend/src/student/labs.service.ts` |

### Music Studio

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Master Beat (`music.beat-maker`) | Working | Both | Rhythm patterns, tempo, metre, mixing and arrangement of tracks. | `frontend/src/pages/student/labs/music/BeatMaker.tsx`, `frontend/src/features/student/music-production/master-model.ts` |
| Piano roll (`music.piano-roll`) | Working | Both | Melody, scale and chord writing on a note grid with playback. | `frontend/src/pages/student/labs/music/PianoRoll.tsx`, `frontend/src/features/student/music-production/PianoRollEditor.tsx` |
| Guitar and drums (`music.instruments`) | Working | Both | Instrument practice for guitar chords and drum patterns. | `frontend/src/pages/student/labs/music/InstrumentWorkspace.tsx`, `frontend/src/features/student/music-production/instrument-model.ts` |
| Play Along (`music.play-along`) | Working | Both | Practice with a recorded ensemble, mixing its parts and looping bars. | `frontend/src/pages/student/labs/music/PlayAlong.tsx`, `frontend/src/features/student/music-production/stem-engine.ts` |
| Vocals (`music.vocals`) | Working | Both | Recording a singing or spoken take on this device and mixing it. | `frontend/src/features/student/music-production/VocalsPanel.tsx`, `frontend/src/features/student/music-production/vocal-store.ts` |
| Music Library (`music.library`) | Working | Uses | Practice songs, genre studies and Kenyan and regional listening references. | `frontend/src/pages/student/labs/music/Library.tsx`, `frontend/src/features/student/music-production/genre-studies.ts` |
| Music Projects (`music.projects`) | Working | Both | Saved compositions with a written reflection, submitted for a teacher's score and comment. | `frontend/src/pages/student/labs/music/Projects.tsx`, `frontend/src/pages/teacher/MusicAssessment.tsx`, `backend/src/student/music-production/production.service.ts` |
| MIDI (`music.midi`) | Working | Both | Playing from a MIDI keyboard and exporting MIDI files. | `frontend/src/features/student/music-production/useMidiKeyboard.ts`, `frontend/src/features/student/music-production/piano-roll-model.ts` |
| Notation (`music.notation`) | Working | Uses | Staff notation of a melody and parts, shown from the learner's notes. | `frontend/src/components/MusicNotation.tsx`, `frontend/src/features/student/music-production/score.ts` |
| Loop projects (`music.loops`) | Working | Both | The earlier loop-based studio and its saved projects. | `frontend/src/pages/student/labs/music.tsx`, `backend/src/student/music/music-studio.controller.ts` |
| Studio journey (`music.journey`) | Working | Uses | Five guided steps from rhythm to a finished mix. | `frontend/src/features/student/music-production/MusicJourney.tsx` |
| Dance activities (`music.dance`) | Not built | Uses | Dance technique, choreography and performance. | None in the code |
| Aural and sight-reading practice (`music.aural`) | Not built | Uses | Marked listening and sight-reading exercises. | None in the code |

### Study Hub

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Study Hub library (`study.library`) | Needs published content | Uses | Published notes, summaries and practice modules. | `frontend/src/pages/study-hub/library.tsx`, `backend/src/student/library.service.ts` |
| Study timetable and recall (`study.timetable`) | Working | Both | A weekly plan with recall quizzes; it has a built-in plan when AI is off. | `frontend/src/pages/study-hub/timetable.tsx`, `backend/src/study-hub/timetable.service.ts` |

### Learning Coach

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Coach practice (`coach.practice`) | Needs published content | Uses | Diagnostic and review sessions drawn from approved questions. | `frontend/src/features/student/LearningCoach.tsx`, `backend/src/learning-coach/learning-coach.service.ts` |
| Guided lessons (`coach.lessons`) | Working | Both | Short lessons, written offline or by AI when a key is set. | `frontend/src/features/student/learning/GuidedLesson.tsx`, `backend/src/learning-coach/lesson.service.ts` |
| Learning recovery (`coach.recovery`) | Working | Uses | Ranks weak topics from marks and practice. | `frontend/src/features/student/LearningRecovery.tsx`, `backend/src/learning-coach/recovery.service.ts` |

### Revision

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Loop revision (`revision.loops`) | Needs published content | Uses | Moves a learner through numbered module batches until a topic is mastered. | `frontend/src/features/student/NextModuleBatch.tsx`, `backend/src/student/rotation.service.ts` |
| Memory cards (`revision.memory-cards`) | Needs published content | Uses | Illustrated recall cards by subject and topic. | `frontend/src/features/student/RecallDeck.tsx`, `backend/src/mnemonic-cards/mnemonic-cards.service.ts` |
| Holiday assignments (`revision.holiday`) | Not built | Uses | Not a separate feature: teachers use ordinary assignments with dates. | None in the code |

### Assessment

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Assignments (`assignments`) | Working | Both | Teacher-written work with automatic and manual marking. | `frontend/src/features/teacher/CreateAssignmentRich.tsx`, `backend/src/assignments/assignments.service.ts` |
| KJSEA and senior practice papers (`exams.practice`) | Working | Uses | Timed papers built from the reviewed question pool. | `frontend/src/features/student/kjsea/KjseaMockTest.tsx`, `backend/src/kjsea/exam-paper.ts` |
| School-based assessment (`exams.sba`) | Working | Uses | Records of school-based assessment and evidence. | `frontend/src/pages/teacher/sba.tsx`, `backend/src/sba/calculations.ts` |
| Report book (`exams.report-book`) | Working | Uses | Term marks, remarks and report cards. | `backend/src/report-book/report-book.service.ts` |

### Content

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Question bank and content library (`question-bank`) | Working | Produces | Imports sources, maps outcomes, and drafts questions and cards for approval. | `backend/src/question-bank/question-bank.service.ts`, `backend/src/question-bank/collection.service.ts` |
| Module studio (`cms`) | Working | Produces | Drafts, reviews and distributes grade modules. | `backend/src/cms/cms.service.ts`, `frontend/src/pages/admin/cms/index.tsx` |
| Early years activities (`early-years`) | Needs published content | Both | Short activities for Grades 1 to 3, published by staff. | `backend/src/early-years/early-years.service.ts`, `frontend/src/features/student/early-years/EarlyYearsPlayground.tsx` |
| Skills courses (`skills`) | Working | Both | Practical courses with lessons and a workbook. | `backend/src/skills/skills.service.ts`, `frontend/src/features/student/skill-workspace/content/programs.ts` |
| Community service learning (`csl`) | Working | Both | Projects, logbooks and teacher review. | `backend/src/csl/csl.service.ts`, `frontend/src/pages/student/csl.tsx` |

### Teacher tools

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Schemes of work (`teacher.schemes`) | Working | Produces | Editable 13-week schemes drafted from taxonomy topics. | `backend/src/teacher/sow.service.ts`, `frontend/src/pages/teacher/productivity.tsx` |
| Lesson plans (`teacher.lesson-plans`) | Working | Produces | Editable plans drafted from a scheme week. | `backend/src/teacher/editable.service.ts`, `frontend/src/pages/teacher/productivity.tsx` |
| Resource studio (`teacher.resources`) | Working | Produces | Teacher files shared or listed for sale. | `frontend/src/features/teacher/ResourceStudio.tsx`, `backend/src/resources/resources.service.ts` |
| Assignment drafts from documents (`teacher.ai-assignments`) | Working | Produces | Drafts from an uploaded document, reviewed before publishing. | `backend/src/ai-content/ai-topic-assignment.service.ts`, `backend/src/ai-content/ai-publish.service.ts` |

### Career

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Career and pathway guidance (`career`) | Working | Uses | Subject combinations, results matching and career information. | `backend/src/career/matcher.engine.ts`, `frontend/src/features/student/my-pathway/MyPathwayPage.tsx` |

### Teacher trainees

| Component | State | Content | What it does | Evidence |
| --- | --- | --- | --- | --- |
| Trainee documents (`trainee.documents`) | Working | Produces | Private study and teaching-practice documents, typed by the trainee. | `frontend/src/features/trainee`, `backend/src/workspace/workspace.service.ts` |

## Inside the labs

- Routing and access: `backend/src/student/lab-config.policy.ts`, `frontend/src/features/student/StudentLabRouter.tsx`.
- The four science labs share one workspace, `frontend/src/features/student/stem-workspace/`, with server engines in `backend/src/labs/*-engine.ts` for practicals, molecules, breathing, starch, the pendulum and cyber studios, and 3D titration.
- Two investigations are seeded in the `labs` table: titration and starch, for Grades 10 to 12.
- Tools beside the labs: graph plotter, matrix calculator, periodic table.
- Sports Lab answers are checked on the server; progress is in `Sports_Lab_Progress`.

## AI pipelines

All go through `backend/src/ai/ai-provider-router.service.ts` and need `DEEPSEEK_API_KEY`. No paid call was made in this work.

| Pipeline | File | Grounded in approved outcomes? |
| --- | --- | --- |
| Assignment from a form | `ai/ai.service.ts` | No |
| Scheme of work | `teacher/sow.service.ts` | No; taxonomy topics, and the prompt calls outcomes proposed |
| Lesson plan | `teacher/editable.service.ts` | No; from the scheme week |
| Modules | `cms/cms.service.ts` | No; taxonomy only, with `taxonomy_verified` stored |
| Cheat-sheet diagrams | `cms/cheatsheet-diagram.service.ts` | No |
| Question drafts | `question-bank/question-bank.service.ts` | Optional, from verified `CurriculumOutcome` |
| Document mapping, recall cards | `question-bank/collection.service.ts` | Yes, from verified `CurriculumOutcome` |
| Document extraction and drafts | `ai-content/ai-extraction.service.ts`, `ai-topic-assignment.service.ts` | No; from the uploaded document, reviewed before publishing |
| Coach lesson | `learning-coach/lesson.service.ts` | No; taxonomy topics, with an offline version |
| Study timetable | `study-hub/timetable.service.ts` | No; built-in plan when AI is off |
| Skills course draft | `skills/skills.service.ts` | No |
| Early years activity | `early-years/early-years.service.ts` | No; published by staff |
| CSL competency tags | `csl/csl-tagging.service.ts` | No |
| Report remarks | `report-book/report-book.service.ts` | Not needed |

Paths are under `backend/src/`.

## Findings that differ from what the names suggest

- **Holiday assignments** are not a feature. Teachers use ordinary assignments with dates; the code only mentions holidays in comments.
- **KCSE papers** (`/student/kcse-papers`) opens the KJSEA and senior practice page.
- `frontend/src/features/platform-admin/QuestionBankLegacy.tsx` has one "Coming soon" panel. No other placeholder text was found.
- **Dance** appears in subject names only. There is no dance tool.

## Three curriculum structures exist

| Structure | Models | State |
| --- | --- | --- |
| Master registry | `CurriculumImport*`, `CurriculumReview`, `CurriculumFeatureLink` | Source index with no approved outcomes |
| Topic taxonomy | `CurriculumTaxonomy` | 127 entries, 551 topics, marked unverified |
| Question-bank outcomes | `CurriculumScope`, `CurriculumOutcome` | From a public mirror of KICD designs, not KICD originals; no Grade 10 Music |

They are not merged. Joining them needs a reviewed crosswalk ([sequence](10-sequence.md)).
