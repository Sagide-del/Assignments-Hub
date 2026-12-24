# 14. Content pilot, quality checks and AI cost

## First live pilot

41 Grade 8 Integrated Science resources, defined in `backend/src/question-bank/curriculum-pilot.ts` and shown in Curriculum registry, Generate content, First pilot. Each item only fills in the ordinary batch form and needs its own check, budget and start.

**Now: 0 of 41 can start**, because no outcome is approved. On a throwaway copy with the 37 outcomes approved, all 41 could. Dry run, no AI called:

| Resource | Goes to, after review | AI requests | Expected US$ | Smallest budget US$ |
|---|---|---|---|---|
| 20 multiple-choice questions | Question bank, then My Assignments | 8 | 0.055 | 0.09 |
| 10 structured questions | Question bank, then My Assignments | 8 | 0.041 | 0.08 |
| 3 study notes | My Study Hub | 3 | 0.045 | 0.08 |
| 2 revision guides | Learning Coach | 2 | 0.030 | 0.07 |
| 2 assignments of 10 questions | Question bank, then My Assignments | 2 | 0.034 | 0.07 |
| 2 laboratory practicals | Junior Science Lab | 2 | 0.030 | 0.07 |
| 1 lesson plan | Teaching planner | 1 | 0.015 | 0.05 |
| 1 assessment rubric | Teacher Assessment Hub | 1 | 0.015 | 0.05 |
| **Total** | | **27** | **0.27** | **0.56** |

- These use peak prices. Off-peak costs half: about $0.13.
- If every answer ran to its longest allowed length, the total would be $0.95. The budgets stop it earlier: a request that could pass its budget is not sent.
- **Suggested limit: $1.00**, which leaves room for some regeneration.
- Duration is not known until a real request is made. Each stops after 180 seconds, so 27 cannot take more than 81 minutes.
- Every resource stores its outcomes, source document, pages and destination. The Learning Coach also offers a revision guide to learners weak in its sub-strand.

`journeys.database.spec.ts`, journey 6, sends all 41 through the real worker with a fake AI. Each reached its own place, and none was visible before review and publication.

The larger pilot planned earlier, with Grade 6 Mathematics, PP2 and Microteaching, can be prepared in the ordinary form once those batches are approved.

### Starting it, once the spending is authorised

1. Approve the Grade 8 outcomes in the staging copy (document 13).
2. Stop the staging copy. Set `DEEPSEEK_API_KEY` for that terminal only, never in a file or a chat, and `AI_PRICES_CONFIRMED` to `true` once you have compared the prices below.
3. Start it with `node scripts/staging-review.cjs --paid-pilot`.
4. In Generate content, First pilot, press **Prepare** on an item, enter its budget, **Check this request**, then **Start generation**. Only this last button spends money. Begin with the lesson plan, the cheapest item, and read it before starting the rest.
5. Review as usual. Publishing stays off.

### Evaluating it

`node scripts/pilot-evaluation.cjs --out=FILE.csv`, run in `backend` with `DATABASE_URL` set, writes one row for each resource: its outcomes, source pages, destination, status, automatic findings, cost and seconds. Empty columns wait for a person's score, 1 to 4, on academic accuracy, curriculum alignment, grade appropriateness, answer correctness, difficulty, Kenyan context, assessment quality, duplication, practical feasibility and formatting.

## Prices

Model `deepseek-v4-pro`, read from DeepSeek's own [price page](https://api-docs.deepseek.com/quick_start/pricing/) on 24 December 2026. US$ per million tokens:

| | Off-peak | Peak | Configured |
|---|---|---|---|
| Input, not cached | 0.66 | 1.32 | 1.32 |
| Input, cached | 0.022 | 0.044 | Charged as not cached |
| Output | 1.98 | 3.96 | 3.96 |

- Peak is 04:00 to 07:00 and 09:00 to 13:00 Kenyan time, Monday to Friday, except Chinese public holidays. All other hours are off-peak.
- The configured prices are the peak ones, so estimates err on the high side. The screens call them unconfirmed until `AI_PRICES_CONFIRMED="true"`. Prices can change: look at the page again before a large batch.
- The address, `https://api.deepseek.com`, and the model name match the code. No request was made, so the account, key and balance are untested.
- Reasoning before the answer is on by default and billed as output. Batches and document writing switch it off. Other AI features still use the default.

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
