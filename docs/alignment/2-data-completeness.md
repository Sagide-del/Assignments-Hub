# 2. Curriculum data completeness

## Structured designs

**All 280 subjects on the KICD checklist have structured outcomes in a test database: 24,097 different outcomes in 2,905 strands and 5,946 sub-strands of their current editions.** All are unreviewed. Production has none until the import is run there.

| Stage | Subjects | Sub-strands | Different outcomes | Still flagged |
| --- | --- | --- | --- | --- |
| Pre-primary | 14 | 252 | 896 | 3 |
| Lower primary | 27 | 643 | 2,134 | 0 |
| Upper primary | 45 | 1,137 | 3,934 | 3 |
| Junior school | 48 | 1,188 | 4,383 | 1 |
| Senior school | 117 | 1,971 | 8,917 | 0 |
| Diploma in Teacher Education | 30 | 755 | 3,833 | 0 |

Before the corrections there were 23,984 outcomes, 2,902 strands and 5,930 sub-strands, with 210 sub-strands flagged and 53 in conflict. Each was read again in KICD's online preview:

- 203 flagged sub-strands and all 53 conflicts are settled. What is left is in `6-missing-content.md`.
- 65 outcomes were corrected and 129 added. 160 misread fragments and duplicates were set aside; a reviewer can reopen them.
- 16 sub-strands that KICD prints were missing and are now added, 11 of them in the four thin subjects below.
- 39 sub-strands in the thin subjects gained competencies, values, issues, rubrics, assessment methods and resources.

Counts are of what is waiting for review. Every row from the earlier imports is still stored.

Junior school includes Grade 9 CRE, which is not on the checklist. Two sources were joined:

1. **Open copies of 142 designs**, with competencies, values, issues and rubrics where printed. Described below.
2. **Tables from KICD's online previews**, supplied by the platform owner, for 279 subjects. They hold outcomes, experiences and inquiry questions only. Where both exist, 9,759 of 9,788 matching outcomes have the same text.

So lesson plans can use every subject once approved, but examinations need assessment information that most senior, all teacher education and all pre-primary subjects lack.

### The open copies

- Each sub-strand keeps its own learning experiences, inquiry questions, competencies, values, issues, rubric, source document and pages. Empty fields were not in the source.
- Rubrics are missing from most language designs. Assessment methods, resources and lesson counts appear only where a design has them.
- 125 of the 142 subjects have the assessment information that examination papers need. All 142 support lesson plans and questions.

**Sources.** Most text comes from a volunteer's public transcription of the KICD designs. KICD holds the rights to it. Grades 1–3 English and the pre-primary designs come from PDFs on KICD's own website. The pre-primary volumes are from 2017 and marked as older curriculum. The repository holds only links and checksums, not the text.

The open copies agree with KICD's previews wherever both exist, apart from the conflicts listed under Gaps and issues.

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
