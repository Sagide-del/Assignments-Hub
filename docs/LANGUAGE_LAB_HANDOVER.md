# Language Lab handover

Branch: `feature/language-lab`, started from `main` at `e01d537`. **Not released.** The migration has not been applied to production. Ask the owner before any production migration or deployment.

The commits `72517b6` and `fcaedb3` and the branch `codex/language-lab` were not in this repository, on GitHub or on a reachable computer on 26 December 2026. This work was written fresh, with the same file names where possible. If that branch is pushed later, compare it before merging anything from it.

## Plan

1. **Server**: activities, marking, learner attempts, teacher review, administrator review, database tests.
2. **Learner pages**: a Language Lab beside the learner's existing lab, saving, results, unsaved-work warning.
3. **Worksheets** printed from the same reviewed activities; teacher page with answers and learners' writing.
4. **Administrator page**: coverage, writing, import as drafts, approval, withdrawal.
5. **Checks**: full regression, phone, keyboard and screen-reader checks; draft content for language teachers to review (kept out of this public repository).

## How it works

- **Who sees what.** The subjects come from the learner's stored grade and enrolment, never from a pathway. An activity is shown only when it is approved, its learning outcome is still approved and unchanged in the curriculum registry, the grade and subject match, and the school (or independent learner) has an active subscription. Grades 1 to 9 have no record of which optional language a learner takes, so those are listed as optional.
- **Missing content is stated.** Each subject is `READY`, `NO_ACTIVITIES` (outcomes approved, nothing written yet), `AWAITING_REVIEW` (in the curriculum, no approved outcome) or `NOT_LISTED`.
- **One engine.** `language-lab.engine.ts` holds all rules. Items are `CHOICE`, `GAP`, `ORDER`, `MATCH` (marked by fixed answers) and `WRITE`, `SPEAK`, `SIGN` (never scored). A new language needs data, not code.
- **Open work.** Writing goes to the learner's own subject teacher when their stream has one; otherwise the learner checks it against a list. Speaking and signing are always self-checked. Nothing is recorded, uploaded or sent to an AI service.
- **Listening** uses the device's own voice when it has one for the language. The words can always be read instead.
- **Answers** leave the server only after a learner finishes an attempt, or for a teacher of that grade and subject.
- **Attempts** keep a copy of the activity as it was. A finished attempt never changes. Saving uses a revision number, so a second tab cannot overwrite newer work.
- **Editing** an approved activity makes it a draft again.
- **Grades 1 to 3** have shorter activities and no typed writing.

| Part | Where |
| --- | --- |
| Rules | `backend/src/student/language-lab.engine.ts` |
| Learner | `backend/src/student/language-lab.service.ts` |
| Teacher and administrator | `backend/src/student/language-lab-staff.service.ts` |
| Routes | `backend/src/student/language-lab.controller.ts` |
| Tables | `language_activity`, `language_work` in `20270102010000_language_lab` (additive; it also lets the curriculum link accept `language_activity`) |
| Extra lab in the menu | `more` in `GET /student/lab-config`; the learner's own lab is unchanged |

## Status

- Phase 1, server: done. Tests: `npx jest src/student/language-lab`. The database test needs `CURRICULUM_REVIEW_TEST_DATABASE_URL` pointing to a disposable local `curriculum_*test` database with all migrations applied; without it, that file is skipped.
- Phases 2 to 4, pages: done. Learner `/student/labs/languages` (`features/student/LanguageLab.tsx`, `language-lab/`), teacher `/teacher/language-lab`, administrator `/platform/language-lab`. Tests: `npm run test:language-lab` and `scripts/language-lab.browser.cjs` (a stand-in server, all four roles). Menu, dashboard and lab router keep the learner's own lab first.
- Phase 5, checks: done on 26 December 2026. All 17 frontend groups, 709 backend tests and 35 database tests passed; 13 existing lab, dashboard, teacher and administrator browser checks passed. A run against the real server and a throwaway database with the full curriculum also passed: import, approval, learner work, teacher review, withdrawal. 280 backend tests were skipped without their own databases; the release workflow runs most of them.

## Coverage (local copy of the curriculum package, approved with the app's own rule)

The production log shows no Grade 1 to 12 outcome waiting for approval. That approval was the owner's automatic rule, not a subject teacher's check.

- Usable outcomes: English and Kiswahili in every grade; French in 4, 5, 6, 8 and 10 to 12; German in 4 and 10 to 12; Mandarin in 5 and 10 to 12; Arabic in 10 (three outcomes) and 12; Indigenous Languages in 1 to 4 and 10 to 12; Literature in English and Fasihi ya Kiswahili in 10 to 12.
- In the curriculum with no usable outcome (24 combinations): Arabic 4 to 9 and 11; French 7 and 9; German 5 to 9; Mandarin 4 and 6 to 9; Indigenous Languages 5 to 9. These need their outcomes read from the designs and reviewed.
- Kenyan Sign Language has no school-level design in the registry. The signing activity type exists but has no content.

## Before release

1. A tested production backup, then the owner's approval of the migration and the release.
2. Language teachers check the 17 drafts. The file is private and must not be committed here.
3. Listen on real phones: which languages have a voice depends on the device. Screen-reader names, keyboard use and contrast were checked by script, not with a real screen reader.

Not built: voice or video recording, pronunciation or signing marks, reports for parents or school administrators.
