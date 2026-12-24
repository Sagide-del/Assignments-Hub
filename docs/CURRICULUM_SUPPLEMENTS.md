# Supplementary curriculum information

Adds competencies, values, rubrics and similar information to outcomes that are already staged, and corrects misread ones. Nothing is approved by it. Keep the files outside the repository.

From `backend`, after a build. The first command only checks; `--apply` saves. `ID` is an existing platform administrator.

```bash
DATABASE_URL=... node scripts/curriculum-designs.cjs --supplement=FILE.csv --as=ID
```

```bash
DATABASE_URL=... node scripts/curriculum-designs.cjs --supplement=FILE.csv --as=ID --apply
```

`POST /platform/curriculum/supplements` does the same for an uploaded file (5 MB); send `apply=yes` to save.

## Format

A UTF-8 CSV with one row for each piece of information.

| Column | Needed | Meaning |
| --- | --- | --- |
| `level`, `subject` | Yes | As in the registry: `PP1`–`PP2`, `G1`–`G12`, `DTE` |
| `version` | If several editions exist | Curriculum version |
| `number`, `sub_strand` | One of these or `record` | The printed number and title. If both are given, both must agree |
| `record` | | The registry's own id for the sub-strand |
| `field` | Yes | See below |
| `text` | Yes | The words as printed. For `outcomes`, one per line |
| `source`, `url`, `pages` | Source and pages | Where a reviewer can check it |
| `origin` | Yes | `KICD`, or `ORGANISATION` for the organisation's own material. Anyone else's work is refused until their permission is recorded |
| `replace` | | `yes` replaces text already held. Otherwise different text is reported and left alone |
| `settles` | | Ids of the issues this row settles, separated by a vertical bar |
| `note` | | Kept in the history |

| Field | Information |
| --- | --- |
| `core_competencies`, `values`, `pertinent_issues` | Core competencies; values; pertinent and contemporary issues |
| `learning_experiences`, `inquiry_questions` | Suggested learning experiences; key inquiry questions |
| `assessment_rubric`, `assessment_methods` | Rubric; assessment methods |
| `assessment_scope` | What the assessment text covers, when the design prints it once for a whole strand or subject |
| `learning_resources`, `cross_curricular`, `lesson_allocation` | Resources; links to other subjects; lessons |
| `practical_activities`, `community_service`, `support_activities` | Practical work; community service learning; non-formal activities |
| `inclusive_guidance`, `key_content` | Inclusive learning guidance; key content |
| `strand`, `sub_strand_title`, `outcomes` | Corrected headings; the full printed list of outcomes |

## Rules

- A row that matches no sub-strand, or more than one, is reported and not imported.
- With `outcomes`, matching outcomes stay, misread ones are corrected, missing ones are added, and text that is not in the printed list is set aside as rejected. A reviewer can reopen it.
- If the number is new and `strand`, `sub_strand_title` and `outcomes` are all given, the sub-strand is added.
- A complete entry whose `url` is KICD's own document goes to KICD's copy, even if a transcription already holds that sub-strand. Once both are approved, an outcome is used from KICD's copy only.
- If KICD prints one number twice, the outcomes and pages decide whether the row is the same sub-strand or a further one.
- Imported rows are never changed or deleted. Corrections are review entries with history.
- Anything a person has already decided is left alone. Withdraw an approval before correcting it.
- Importing the same file again changes nothing.

## Permission

Permission is recorded for each source document, separately from academic review:

```bash
DATABASE_URL=... node scripts/curriculum-designs.cjs --rights=KICD --as=ID --scope="What it covers" --evidence="What you hold"
```

| Copy | Permission must come from |
| --- | --- |
| KICD download or preview | KICD |
| Transcription | The person who typed it. KICD's permission does not cover it |
| Supplied file | This organisation |

Recording permission approves nothing. Withdrawing it ends the approval of that document. Both can also be done in Curriculum registry, Source documents.
