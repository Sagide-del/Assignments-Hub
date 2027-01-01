# Grade 10 selection guide

Grade 9 learners open it from My Pathway (`/student/my-pathway`, alias
`/student/career/navigator`). Five steps: interests, results, careers,
combinations, plan. The report is a fixed two-page PDF.

## Evidence

| Part | Basis |
| --- | --- |
| Interest questions | O*NET Interest Profiler Short Form, 60 items, word for word, CC BY-ND 4.0. Do not translate or reword them without moving to the O*NET Tools Developer License, which requires validation. https://www.onetcenter.org/license_tools.html |
| Career profiles | O*NET 31.1 Database, `career_interest_types` (OI scale), CC BY 4.0 |
| Match | Pearson correlation of six scores; best fit .729, great fit .608. https://www.onetcenter.org/reports/Mini-IP_Linking.html |
| Interests matter for performance and persistence | Nye, Su, Rounds and Drasgow 2012, https://journals.sagepub.com/doi/10.1177/1745691612449021 |
| Interests are fairly stable but not fixed at 12 to 18 | Low, Yoon, Roberts and Rounds 2005, https://pubmed.ncbi.nlm.nih.gov/16187855/ |
| Written plan, personal feedback, work information, role models, support | Whiston and others 2017 |

## Our own judgement (not from a source)

- Which Kenyan subjects link to each career (`guide-careers.json`).
- A combination's match is the mean of its three closest careers.
- A profile with a range below 6 points is treated as unclear: no interest match is shown.
- Sorting: interests, results and chosen careers count equally, plus a small lift for more matching careers.
- Religious subjects are not suggested unless a chosen career links to them.
- Which junior learning area each senior subject builds on.

## Limits

The questions have not been validated with Kenyan learners. Say so wherever the
result is shown. The guide never states eligibility, placement or availability.

## Combinations

`senior-combinations-2026.json` has 511 records. Its provenance file records that
it came from a school website copy of a document naming the KEMIS portal as its
source. The 60 records the owner copied from the Ministry portal all match.
Rows added from it have `is_verified = true` (published) and `verified_at = NULL`
(not read directly from the Ministry). The administrator import sets
`verified_at` when an official list is loaded.

## Rules to recheck each year

Eight schools (3 C1, 2 C2, 2 C3, 1 C4), placement weights 60/20/20, the codes and
the portal address. They are in `backend/src/career/guide.content.ts`, `PlanStep.tsx`
and `AboutGuide.tsx`.
