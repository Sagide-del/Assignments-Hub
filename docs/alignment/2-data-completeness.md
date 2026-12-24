# 2. Curriculum data completeness

## Structured designs

**142 grade-subject designs were imported into a test database: 2,975 sub-strands and 11,429 learning outcomes, all unreviewed.** Production has none until the import is run there.

| Stage | Subjects | Sub-strands |
| --- | --- | --- |
| Senior school | 17 | 335 |
| Junior school | 48 | 981 |
| Upper primary | 45 | 1,001 |
| Lower primary | 18 | 424 |
| Pre-primary | 14 | 234 |
| Diploma in Teacher Education | 0 | 0 |

- 11,258 outcomes were read without a problem. 36 sub-strands are flagged because their text is cut off or unclear; they need an individual check.
- Each sub-strand keeps its own learning experiences, inquiry questions, competencies, values, issues, rubric, source document and pages. Empty fields were not in the source.
- Rubrics are missing from most language designs. Assessment methods, resources and lesson counts appear only where a design has them.
- 125 of the 142 subjects have the assessment information that examination papers need. All 142 support lesson plans and questions.

**Sources.** Most text comes from a volunteer's public transcription of the KICD designs. KICD holds the rights to it. Grades 1–3 English and the pre-primary designs come from PDFs on KICD's own website. The pre-primary volumes are from 2017 and marked as older curriculum. The repository holds only links and checksums, not the text.

As a check, all 192 outcomes for Grade 1 English in the transcription matched KICD's PDF; the PDF has 13 more. The other subjects have not been compared.

To import: Curriculum registry, Import designs. Or from `backend`, after a build:

```bash
DATABASE_URL=... node scripts/curriculum-designs.cjs --level=G10
```

Repeat it until nothing remains. Nothing is added twice.

## The earlier source index

This section describes `Curriculum.zip`, which is a source index. It knows which documents exist and where outcomes probably are. It holds no complete outcome, and none is approved.

Counts are from the package's own validation record (`CURRICULUM_IMPORT.md`). `Curriculum.zip` is not available in this workspace, so the real rows were not reopened. The report was tested on synthetic data of the same size.

## Field by field

| Information | In the imported data | Where it can be recorded |
| --- | --- | --- |
| Education level, grade | Complete: 15 levels | `CurriculumImportLevel` |
| Subject | Complete: 80 subjects, 280 courses | `CurriculumImportSubject`, `CurriculumImportCourse` |
| Source documents | 249 documents; 248 editions waiting for review, 1 blocked | `CurriculumImportDocument`, `CurriculumImportEdition` |
| Pages | 18,710 page numbers and hashes; no page text | `CurriculumImportPage` |
| Outcomes | **None.** 23,366 candidate hints: a page, a position and a short cue | Reviewer enters `outcome` |
| Strand, sub-strand | **None** | Reviewer enters |
| Pathway, track | **None** | Reviewer enters on the subject |
| Curriculum version | **None** | Reviewer enters on the edition |
| Learning experiences, inquiry questions | **None** | Reviewer enters |
| Competencies, values, pertinent issues | **None** | Reviewer enters |
| Assessment guidance, resources, lesson allocation | **None** | Reviewer enters |
| Page references for that guidance | **None** | Reviewer enters `guidancePages`; approval is refused without it |

Entered values live in `CurriculumReview.details`. Each change is versioned and kept in the review history. Before this phase there was nowhere to record the version, track or teaching guidance; now there is.

## How completeness is judged

Curriculum registry, Completeness gives each subject one state:

| State | Meaning |
| --- | --- |
| No source | No document covers it |
| Extraction hints only | Hints exist; nobody has entered an outcome |
| Entered, not approved | Outcomes entered, but the outcome, subject or source is not approved |
| Partly complete | Some outcomes are usable; others, guidance or context are missing |
| Complete | Every hint has a usable outcome with all guidance, and the version and senior pathway are recorded |

Hints and outcomes are counted separately everywhere. "Complete" is deliberately strict: it needs all eight guidance fields, and official designs may leave some out, such as lesson allocation. Use it to find gaps, not to block release.

The official Grade 10 Music and Dance design contains almost every field in the table above, so reviewers can fill them from the source. Lesson allocation is given per week, not for each outcome.

**Expected result after the real import:** no subject beyond "Extraction hints only".

## Run it on your database

It only reads, and prints counts, never source text. From `backend`, after a build:

```bash
DATABASE_URL=... node scripts/curriculum-completeness.cjs G10
```

Leave out `G10` for every level. On 280 subjects and 23,366 hints it took 0.2 seconds.
