# 5. Grade 10 Music and Dance pilot

**The path works end to end on test data. It cannot use official outcomes yet, because none is approved.** The pilot's outcome is labelled "TEST FIXTURE", is not KICD text and exists only in a disposable test database (`backend/src/curriculum-registry/alignment.database.spec.ts`).

<!-- OFFICIAL -->

## What the Music Studio does

Files are under `frontend/src/pages/student/labs/music/` and `frontend/src/features/student/music-production/`.

| Area | Found in the code | Limits |
| --- | --- | --- |
| Beat Maker ("Master Beat") | Step patterns, tempo, mixing, arrangement | Metres 4/4, 6/8 and 12/8; six tracks |
| Piano Roll | Notes, chords, velocity, playback | Scales: C major, A minor, pentatonic |
| Instruments | Guitar chords and strings, drum pads | Synthesised or sampled; Marimba, Kalimba and Nyatiti sounds are not field recordings |
| Play Along | Recorded ensemble with five parts, loops | Fixed pieces |
| Vocals | Recording, count-in, trim, mix | Kept on the learner's device; a teacher cannot hear it unless it is in an exported mix |
| Music Library | Practice songs, genre studies, listening references | Links out for most Kenyan music |
| Music Projects | Save, reflect, submit; teacher gives one score and a comment | No criteria-based rubric |
| MIDI | Keyboard input, MIDI export | No MIDI file import found |
| Notation | Staff notation of the learner's notes and parts | Shown, not edited; no MusicXML |
| Also | Loop projects, five-step journey, WAV and MP3 export | |

## Assessment of each capability

These describe what the code can do. They are not alignment decisions; those need approved outcomes.

| Group | Capabilities |
| --- | --- |
| Can satisfy a requirement alone | Composing rhythm and melody; layering parts; performing with a backing track; saving and reflecting on work |
| Can satisfy part | Notation (reading, not writing); instrument skill (virtual, not physical technique); singing (no feedback); Kenyan music (references, few recordings); assessment (score, no criteria) |
| Enrichment to keep | Sitar and Erhu sounds, mixing and mastering, extra genres, audio export |

## One outcome, eight uses

The test takes one fixture outcome through each use and stores it in the tables that exist today.

| Use | Stored in | Resource type | Shown by the test |
| --- | --- | --- | --- |
| Lesson plan | `Lesson_Plan` | `LESSON_PLANS` | Saved as a draft |
| Scheme of work | `Scheme_of_Work.weeks_json` | `SCHEMES_OF_WORK` | Saved as a draft |
| Practical activity | Published module | `PRACTICE_QUESTIONS` | Grounding only |
| Music Studio exercise | Link to `music.beat-maker` | `WORKSHEETS` | Link judged verified |
| Assignment | `assignments.rawJson` | `ASSIGNMENTS` | Saved unpublished, references checked again |
| Rubric | `Rubric`, attached to an assignment | `ASSESSMENT_RUBRICS` | Grounding only |
| Revision exercise | Published module | `REVISION_LOOPS` | Grounding only |
| Teaching practice | `PersonalResource` | `SAMPLE_LESSON_PLANS` | Saved as a private document |

"Grounding only" means that the test proves the outcome, guidance and source reach that type, but writes no resource.

It also proves that:

- a lesson plan is refused when the outcome has no learning experiences or inquiry questions;
- a learner cannot receive teacher-only types;
- withdrawing the source removes the verified label immediately and keeps the link;
- a dance outcome is reported as uncovered.

## To run it on real content

1. Import the package into the target database.
2. Confirm usage rights and approve the Grade 10 Music and Dance document.
3. Record pathway, track and version; approve the subject.
4. Enter and approve one full outcome with its guidance and pages.
5. Link it to a studio tool and judge the link.
6. Check readiness for each of the eight types.
