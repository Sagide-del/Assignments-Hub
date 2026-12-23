# 5. Grade 10 Music and Dance pilot

**The path works end to end on test data. It cannot use official outcomes yet, because none is approved.** The pilot's outcome is labelled "TEST FIXTURE", is not KICD text and exists only in a disposable test database (`backend/src/curriculum-registry/alignment.database.spec.ts`).

## The official design

Source: KICD, *Senior School Curriculum Design, Music and Dance, Grade 10*, file dated July 2025, opened from the [KICD senior school page](https://kicd.ac.ke/cbc-materials/curriculum-designs/senior-school-designs/) on 23 December 2026.

- **Every page is watermarked DRAFT.** Ask KICD whether a final edition exists before approving outcomes from it.
- **KICD has turned off downloading.** It was read in KICD's viewer. The document is not stored in this repository, and only its headings and a short summary appear here.
- The earlier June 2024 file has been removed from KICD's site. Check that the edition in `Curriculum.zip` is this one.
- It has 3 strands and 15 sub-strands, with outcomes, experiences, questions, competencies, values, issues, rubrics and an appendix of assessment methods and resources. An elective gets five 40-minute lessons a week.

**This table is a reading by the developer, not an approved alignment.** Nothing was entered or approved in the registry.

| Sub-strand | Page | Studio today | Main gap |
| --- | --- | --- | --- |
| 1.1 Rhythm | 1 | Partly | The design uses simple time (2/4, 3/4, 4/4, 3/8), semiquavers and triplets. The studio has 4/4 and semiquavers; no triplets or other simple metres were found |
| 1.2 Melody in Major Keys | 4 | Partly | The design covers major keys with several sharps and flats. The studio names only C major; other notes can be entered by hand |
| 1.3 Transposition | 6 | Partly | Sound can be shifted by up to five semitones; there is no exercise on staves, clefs or named keys |
| 1.4 Setting Text to Music | 8 | No | No lyrics under notes |
| 1.5 Two-Part Harmony | 11 | Partly | Two parts can be written; intervals are not checked |
| 1.6 Music Notation Software | 13 | Partly | Notation is shown and MIDI and audio export; it cannot be edited on the staff |
| 1.7 Dance Production | 15 | No | No dance tool |
| 2.1 Kenyan Folk Songs | 19 | Partly | Vocals can be recorded; no taught songs or performance feedback |
| 2.2 Western Style Solo Songs | 21 | Partly | As above |
| 2.3 Kenyan Indigenous Musical Instruments | 23 | Partly | Nyatiti is synthesised; real playing and tuning need a teacher |
| 2.4 Western Musical Instruments | 25 | Partly | Virtual piano, guitar and drums; not physical technique |
| 2.5 Contemporary Dances, Kenyan | 27 | No | No dance tool or video evidence |
| 3.1 Kenyan Folk Songs, appreciation | 32 | Partly | Listening references, no marked analysis |
| 3.2 Classical Music, Medieval and Renaissance | 34 | No | No such content found |
| 3.3 Music and Dance in Socio-Cultural Context | 36 | Partly | Short cultural notes only |

**None of the 15 is fully covered.** Eleven are partly covered and four are not. Dance is central to 1.7 and 2.5 and part of 3.3.

**Best first outcome:** composing four-bar rhythms with semiquavers in simple time (1.1, page 1). Beat Maker supports it now in 4/4, and it suits all eight uses.

## What the Music Studio does

Files are under `frontend/src/pages/student/labs/music/` and `frontend/src/features/student/music-production/`.

| Area | Found in the code | Limits |
| --- | --- | --- |
| Beat Maker ("Master Beat") | Step patterns, tempo, mixing, arrangement | Metres 4/4, 6/8 and 12/8; no triplets; six tracks |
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
| Can meet single outcomes, within its metres and keys | Composing rhythm and melody; layering parts; performing with a backing track; saving and reflecting on work |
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
3. Record pathway, track and version (July 2025, draft); approve the subject.
4. Enter and approve one full outcome with its guidance and pages.
5. Link it to a studio tool and judge the link.
6. Check readiness for each of the eight types.
