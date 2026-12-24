# 14. Content pilot, quality checks and AI cost

## Pilot

Defined in `backend/src/question-bank/curriculum-pilot.ts` and shown in Curriculum registry, Generate content, First pilot. It only fills in the ordinary batch form; each batch still needs its own check and start.

**Now: 0 of 13 items can start**, because no outcome is approved. On a throwaway copy where the four batches were approved, all 13 could.

| Item | AI requests | Expected cost (US$) |
|---|---|---|
| Grade 6 Mathematics: 100 questions / 5 notes / 3 assignments / 2 lesson plans | 16 / 5 / 3 / 2 | 0.191 / 0.077 / 0.052 / 0.031 |
| Grade 8 Integrated Science: 100 questions / 5 notes / 5 practicals / 2 lesson plans | 8 / 5 / 5 / 2 | 0.166 / 0.077 / 0.077 / 0.030 |
| PP2: 10 activities / 5 observation assessments | 10 / 5 | 0.151 / 0.077 |
| DTE Microteaching: 10 guides / 5 practice activities / 5 assessments | 10 / 5 / 5 | 0.151 / 0.075 / 0.075 |
| **Total: 257 resources** | **81** | **1.23 expected, 2.84 at most** |

- The planner counts 284, because it counts the 3 assignments as their 30 questions.
- About $0.002 a question and $0.015 a document.
- **Recommended maximum budget: $5.** It covers the highest cost with room for some regeneration.
- **Duration is not known.** No paid request was made. Requests run one after another and each stops after 180 seconds, so 81 cannot take more than about 4 hours.

Grade 10 Core Mathematics, Biology, and Music and Dance were tried only as previews in the provisional test mode: the instructions were built, no AI was called, and nothing was stored.

## Prices

Model: `deepseek-v4-pro`. US$ per million tokens:

| | Off-peak | Peak | Configured |
|---|---|---|---|
| Input, not cached | 0.66 | 1.32 | 1.32 |
| Input, cached | 0.022 | 0.044 | Charged as not cached |
| Output | 1.98 | 3.96 | 3.96 |

From a search-index copy of the official page about 35 days old; the live page could not be opened from here. **Treat these as unconfirmed.** Open <https://api-docs.deepseek.com/quick_start/pricing/>, compare, then set `AI_PRICES_CONFIRMED="true"`. The configured prices match the peak rate, so estimates should be on the high side.

The provider reasons before answering by default, which is billed as output. Batches and document writing now switch that off. Other AI features still use the default.

## Quality checks

`backend/src/curriculum-registry/quality.ts`. No AI is used. "Must fix" keeps an item out of shared approval; "Check" asks the reviewer to look.

| Requirement | Check |
|---|---|
| Alignment, missing outcomes, competency | Names a current approved outcome and shares its vocabulary |
| Correct answer, accuracy | Answer is present, is one option, and matches a plain sum in the question |
| Mathematics | Every written sum is worked out |
| Marks, marking guide | Marks are present and add up |
| Duplicates, ambiguity, difficulty spread | Compared across the checked set |
| Grade, age, language, Kenyan context | Sentence length, wording, currency and spelling |

These find mechanical faults only. **They cannot tell whether a science explanation is true.** A person must read every item.

## Review tools

| Task | Where |
|---|---|
| Preview, edit, curriculum used, approve, reject | Generated documents, open one |
| Preview as the customer sees it, with audience and place | Same page |
| Ask for a new version | Same page, and beside each generated question |
| Approve several | Tick them in the list; faulty ones are kept back with the reason |
| Check answers and outcomes of questions | Question bank, Review questions, Check this page |
| Withdraw | **Remove** beside the publication on the document's page; readers lose it at once and their progress is kept |
