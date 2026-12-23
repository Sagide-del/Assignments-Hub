# Learner compatibility matrix

Compares this branch with `main` (`aeb6398`), using two builds, two copies of one synthetic database, an empty curriculum registry and no AI keys. No production data was used.

- **API:** 18 learner profiles × 101 checks = 1,818. Identical: 1,792. Different: 26.
- **Pages:** 301 learner pages opened on each build. Identical text, links and buttons: 290. Different: 11. Script errors: none on either.

Every profile keeps the lab it had on `main`. The profiles cover school and independent learners from lower primary to Grade 12, all senior pathways, and a trial learner.

## Every difference

1. **All 18 profiles, one check.** `/platform/curriculum/overview` exists now, so a learner gets "forbidden" where `main` said "not found".
2. **8 senior profiles, one check.** The content scope lists the same subjects in another order. That query has no sort order on either version.
3. **11 senior My Assignments pages.** School learners read that their school has not recorded their Mathematics subject. Independent learners can choose it.

Until a subject is recorded, seniors keep both Core and Essential Mathematics, as on `main`. Afterwards, new content for the other subject closes.

Essential work a senior has already started or submitted, bought, enrolled in or saved stays available. Primary and junior mathematics is unchanged.

## Areas checked

| Area | Result |
| --- | --- |
| Lab configuration, navigation, direct routes | Same |
| Music Studio (10 pages), Sports Lab (2 pages) | Load the same; no errors |
| Saved music projects, sports progress, lab sessions | Same |
| Submissions, mock attempts, enrolments, coach plans, timetable, reports | Same |
| Career Compass, CSL, messages, support needs | Same |
| Study Hub and Learning Coach | Same |
| Trial restrictions, subscription and purchase checks | Same |
| School isolation | Same; another school's records are still refused |
| Registry empty | The setting used for all results above |
| Registry holding 23,366 unverified outcomes | 1,818 of 1,818 checks identical to an empty registry |
| AI disabled | The setting used for all results above |
| Old version on the migrated database | 1,818 of 1,818 identical to `main` |

Browser suites passing on both versions: lab router, Music Studio, Beat Maker, Sports Lab, guided coach, learning hub, Grade 10 guide, sign-in. The remaining 19 existing suites pass on the branch.

## Problems found and corrected

- Phase 1 changed how junior and primary learners saw items labelled Essential. Restored to match `main`.
- Phase 1 decided senior mathematics from the pathway. Replaced with a recorded choice.
- My Assignments hid Essential work a learner had already submitted. It now stays listed.

## Remaining risks

- The records were synthetic. Unusual production labels or grades may behave differently.
- The page comparison covers page text, links and buttons, not appearance or sound.

## Run it again

From `backend`, with two disposable local databases named `compat_*`:

```bash
node scripts/testing/learner-compatibility.cjs seed
node scripts/testing/learner-compatibility.cjs capture http://127.0.0.1:PORT/api/v1 before.json
node scripts/testing/learner-compatibility.cjs compare before.json after.json
```

`frontend/scripts/learner-pages.browser.cjs` compares the pages; its settings are listed at the top of the file.
