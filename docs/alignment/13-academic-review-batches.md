# 13. First four review batches

Counts from the full registry in a test database, which also holds copies typed by volunteers. The import package leaves those out, so a staging copy shows 5 fewer Grade 8 and 10 fewer Grade 6 outcomes as ready for one shared approval. They are the same outcomes: a small reading difference has to be settled on them one by one, and the list marks them **check first**. **Nothing is approved.** The same summary, live, is in Curriculum registry, Review together.

| | Grade 6 Mathematics | Grade 8 Integrated Science | PP2 Mathematical Activities | DTE Microteaching |
|---|---|---|---|---|
| Source | Grade 6 Mathematics - Revised | Integrated Science Grade 8 - July 2024 | Pre-Primary 2 Designs Revised - FINAL EDITION | DTE MICROTEACHING |
| Edition year | 2024 | 2024 | Not printed | 2024 |
| Final or draft | Not stated by KICD | Not stated by KICD | "Final edition" in its title | Not stated by KICD |
| Outcomes, sub-strands | 196, 32 | 74, 16 | 165, 39 | 171, 43 |
| **Ready for a person to check** | **97** | **37** | **68** | **159** |
| With assessment information | 196 | 74 | 165 | 164 |
| Missing fields | None | None | Values for 98 | Competencies 18, values 18, pertinent issues 171 |
| Left out | 97 from a second copy without recorded permission; 2 more in the permitted copy | 37 from a second copy without recorded permission | 97 from the replaced 2017 edition | 7 without assessment, 5 read from one copy only |
| Permission | Recorded for the KICD copy, on the owner's statement; no written evidence held | Same | Same | Same |

After approval these can be prepared for every approved sub-strand:

- **Grades 6 and 8**: notes, questions, revision, assignments, schemes, lesson plans, teaching notes, examinations and marking guides, worksheets, rubrics, practical activities.
- **PP2**: the same without examinations and marking guides.
- **DTE Microteaching**: study guides, mock examinations, case studies, self-assessments, microteaching tasks.

Some Microteaching titles were read with stray spaces, such as "Reinforcem ent". Correct them during review, because trainees will see them.

## How to review

Sign in as a platform administrator.

1. Open **Curriculum registry**, then **Review together**. Choose the level and subject.
2. Read the summary: source, edition, permission, what is left out and why.
3. Under **Outcomes to read**, open each outcome and compare it with the KICD document it links to. It shows the strand, sub-strand, learning experiences, assessment, source, page, edition and warnings. Press **Approve, reject or correct** to reject or correct what is wrong. Do that first.
4. Back in **Review together**, choose one strand if you checked only one.
5. If you also checked the source document and subject, tick the box that says so.
6. Say how you checked them, for example the document, pages and date. Then press **Approve**. The number on the button is exactly what will be approved.
7. Approve those marked **check first** one by one. This works once the source and subject are approved in step 5.
8. To undo, open the outcome and withdraw it. Content written from it can then no longer be published.

Start with Grade 8 Integrated Science: it is the smallest batch and has nothing missing. Approval makes outcomes available; it does not start AI and publishes nothing.

## A staging copy on your own computer

You need the branch, Node 22, PostgreSQL 16 with `psql` on the path, and the private import package, unzipped outside the repository.

1. In `backend`, then in `frontend`: `npm ci`. In `backend`: `npm run build`.
2. Create an empty database whose name contains `staging`.
3. Set `DATABASE_URL` to it and `ADMIN_PASSWORD` to a password of at least 10 characters. In `backend` run `node scripts/staging-review.cjs --package=FOLDER`.
4. Open <http://localhost:5173/login> and sign in as `reviewer@staging.local`.

The first run takes a few minutes. Later runs keep every decision and need no package. The script accepts only a local database with `staging` in its name, ignores every value in `backend/.env`, holds no AI key and keeps generation and publishing off. It approves nothing.

Decisions stay in that copy. They are not sent to production: after a release, approve the same outcomes there.
