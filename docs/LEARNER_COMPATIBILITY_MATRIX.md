# Learner compatibility matrix

Compares this branch with `main` (`aeb6398`), using two builds, two copies of one synthetic database, an empty curriculum registry and no AI keys. No production data was used.

- **API:** 18 learner profiles × 101 checks = 1,818. Identical: 1,557. Different: 261.
- **Pages:** 301 learner pages opened on each build. Identical text, links and buttons: 237. Different: 64. Script errors: none on either.

| Profile | Lab, both versions | API checks changed (of 101) | Pages changed |
| --- | --- | --- | --- |
| Lower primary (school) | Play Lab | 1 | 0 of 17 |
| Upper primary (school) | Explorer Lab | 1 | 0 of 17 |
| Junior (school) | Junior Science Lab | 1 | 0 of 17 |
| Junior Grade 9 (school) | Junior Science Lab | 1 | 0 of 17 |
| Independent junior | Junior Science Lab | 1 | 0 of 17 |
| Independent trial | None, by trial rule | 1 | 0 of 17 |
| Independent senior STEM | Pure Sciences Lab | 22 | 6 of 17 |
| Senior STEM, Pure Sciences | Pure Sciences Lab | 22 | 6 of 17 |
| Senior STEM, Technical | Technical Lab | 22 | 6 of 17 |
| Senior STEM, Applied Sciences | Applied Sciences Lab | 22 | 6 of 17 |
| Senior Arts, Music | Music Studio | 20 | 5 of 27 |
| Senior Arts, Visual | Design Canvas | 22 | 6 of 17 |
| Senior Arts, Sports | Sports Lab | 20 | 5 of 19 |
| Senior Social, Humanities | Humanities Lab | 22 | 6 of 17 |
| Senior Social, Languages | Language Lab | 22 | 6 of 17 |
| Senior CTS, Culinary | Virtual Kitchen | 22 | 6 of 17 |
| Senior CTS, Trades | Skills Lab | 22 | 6 of 17 |
| Senior STEM without electives | Pure Sciences Lab | 17 | API only |

## Every intentional difference

1. **All 18 profiles, one check.** `/platform/curriculum/overview` exists now, so a learner gets "forbidden" where `main` said "not found".
2. **Senior learners with no recorded mathematics choice.** Every other difference is this one. `main` gave all seniors both Core and Essential Mathematics. They now keep Core and unlabelled "Mathematics"; unstarted Essential items are not listed until Essential is chosen or set by the school. It shows in My Assignments, mocks, coach, library, resources, skills and lab lists.
3. **Senior My Assignments.** Adds the mathematics choice.

Essential work a senior has already started or submitted, bought, enrolled in or saved stays available. Primary and junior mathematics is unchanged.

**What this means on release day:** every current senior starts without a recorded choice. Those taking Essential Mathematics will miss new Essential work until they or their school choose it.

## Areas checked

| Area | Result |
| --- | --- |
| Lab configuration, navigation, direct routes | Same |
| Music Studio (10 pages), Sports Lab (2 pages) | Load the same; no errors |
| Saved music projects, sports progress, lab sessions | Same |
| Submissions, mock attempts, enrolments, coach plans, timetable, reports | Same |
| Career Compass, CSL, messages, support needs | Same |
| Study Hub and Learning Coach | Same except Essential Mathematics |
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
